"""100% Unattended Daily 8:00 AM IST AI-Model Auto-Drop (`frontend/automation/auto_drop.py`).

HARD PERMANENT RULES:
  - `curated_lookbook` product-grid collages are PERMANENTLY BANNED!
  - Every outfit published to `/` or `Today's Drop` MUST be a true `render_type: "ai_model"` 3:4 portrait.
  - Never leak secrets, tokens, or internal paths into stdout logs or `public/data/`.

Daily 8:00 AM IST Generation Priority Order (`<TODAY_IST>` in `Asia/Kolkata`):
  1. PRE-RENDERED QUEUE FIRST: `frontend/automation/queue/<TODAY_IST>.json` + all 5 portraits
     in `frontend/public/drops/queue/<TODAY_IST>/` (re-verifies live INR links/prices).
  2. OPTIONAL PAID UPGRADE (`GEMINI_API_KEY`): Calls `gemini-3.1-flash-lite-image` (NOT legacy
     `gemini-2.5-flash-image`) with `aspectRatio: "3:4"`, `imageSize: "1K"`, and up to 14
     product reference images. Falls through cleanly on HTTP 400/403/429/quota/timeout.
  3. DEFAULT ₹0 CLOUD GENERATOR — Cloudflare Workers AI (`@cf/black-forest-labs/flux-2-klein-4b`):
     Uses `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN`, strict `multipart/form-data`
     (NO `steps` param!), `width=768`, `height=1024`, up to 4 resized `<512x512` JPEG
     `input_image_0..3` references, validates JSON `result.image` (JPEG/PNG, >25 KB, ~3:4),
     retries ONCE on error code `3030` (moderation flag) with softer phrasing + fresh `seed`.
  4. SAFE NO-OP FALLBACK: If ALL generators fail or secrets are missing, keep the latest valid
     `ai_model` drop live and emit a clear `::warning::` annotation in GitHub Actions!
"""
from __future__ import annotations

import argparse
import base64
import concurrent.futures
import io
import json
import os
import random
import re
import shutil
import ssl
import struct
import time
import urllib.error
import urllib.request
import uuid
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

try:
    from zoneinfo import ZoneInfo
    IST = ZoneInfo("Asia/Kolkata")
except Exception:
    IST = timezone(timedelta(hours=5, minutes=30))

try:
    from PIL import Image
    HAS_PIL = True
except ImportError:
    Image = None  # type: ignore[assignment]
    HAS_PIL = False

HERE = Path(__file__).resolve().parent
DATA_DIR = HERE.parent / "public" / "data"
CAT_DIR = DATA_DIR / "catalog"
QUEUE_META_DIR = HERE / "queue"
QUEUE_IMG_DIR = HERE.parent / "public" / "drops" / "queue"
SOURCES_FILE = HERE / "sources.json"
BLOCKED_FILE = HERE / "blocked_ids.json"
TREND_COOLDOWN_FILE = HERE / "trend_cooldown_ids.json"
ACTIVE_TRENDS_FILE = HERE / "active_trends_30d.json"
INDEX_FILE = DATA_DIR / "index.json"
LITE_FILE = DATA_DIR / "all_lite.json"
DROPS_FILE = DATA_DIR / "daily_drops.json"
DROPS_DIR = HERE.parent / "public" / "drops"

DAILY_DROP_COUNT = 5
ROTATING_VERIFY_COUNT = 50
DAILY_MAX_ADD = 12
TARGET_PER_SUB = 1600
MAX_PRICE = 10000
HTTP_TIMEOUT = 6
GEN_TIMEOUT = 55
MAX_WORKERS = 6

CF_MODEL = "@cf/black-forest-labs/flux-2-klein-4b"
CF_OUT_W = 768
CF_OUT_H = 1024
CF_MAX_REFS = 4
CF_REF_MAX_DIM = 500  # strictly < 512px required by Cloudflare flux-2-klein-4b!
MIN_IMG_BYTES = 25 * 1024

GEMINI_MODEL = "gemini-3.1-flash-lite-image"
GEMINI_MAX_REFS = 14

CTX = ssl.create_default_context()
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; LookbookCuratorBot/9.0)", "Accept": "application/json"}
IMG_HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; LookbookCuratorBot/9.0)", "Accept": "image/*,*/*;q=0.8"}

WAF_SKIP_DOMAINS = {
    "ajio.com", "nykaafashion.com", "meesho.com", "shopsy.in", "myntra.com",
    "amazon.in", "flipkart.com", "tatacliq.com", "savana.com", "newme.asia", "urbanic.com",
}

BLOCK_RE = re.compile(
    r"\b(makeup|lipstick|lip\s+gloss|lip\s+tint|lip\s+balm|blush\b|foundation|concealer|kajal|mascara|eyeliner|eyeshadow|"
    r"skincare|serum|moisturizer|moisturiser|sunscreen|face\s+wash|cleanser|toner|body\s+lotion|body\s+wash|perfume|fragrance|"
    r"eau\s+de|body\s+mist|attar|nail\s+polish|loungewear|nightsuit|night\s+suit|nightwear|pyjama|pajama|sleepwear|nightdress|"
    r"nighty|robe\b|bra\b|bralette|briefs?\b|panty|panties|thong|shapewear|petticoat|camisole|thermal|innerwear|babydoll|lingerie|"
    r"unstitched|dress\s+material|salwar\b|churidar|patiala|reading\s+glass|reading\s+frame|optical\s+frame|temple\s+jewell|"
    r"utility\s+belt|oral\s+care|toothbrush|lunch\s+bag|table\s+runner|floor\s+runner|bottle\s+sling|"
    r"blouse\s+piece|saree\s+blouse|readymade\s+blouse|choli\s+blouse|maggam|secretary\s+blouse|bow[\s-]tie\s+blouse|frilly\s+blouse|cold[\s-]shoulder|batwing|bell[\s-]sleeve|"
    r"backpack|rucksack|trolley|luggage|suitcase|sunglass|eyewear|smartwatch|fitness\s+tracker|headphone|earbud|speaker|"
    r"men|men's|mens|male|man|him|his|guy|boy|boys|groom|dulha|kurta\s+pajama|nehru|sherwani|bandhgala|pathani|dhoti|"
    r"boxers?|trunks?|menswear|father|brother|husband|boyfriend|dad|bhai|for\s+him|unisex|"
    r"kids|kid's|child|children|toddler|infant|baby\b|junior|girls'?|spidey|santa\b|christmas|gift\s*card|backless|plunging|"
    r"costume|cosplay|halloween|superhero|spider[\s-]?man|batman|avengers|marvel|naruto|anime|cartoon)\b",
    re.I,
)
SKINNY_DATED_RE = re.compile(
    r"\b(skinny(?:\s*[- ]\s*fit)?|super\s*skinny|ultra\s*skinny|spray[\s-]?on(?:\s+jeans?)?|"
    r"slim[\s-]?fit\s+jeans?|jeggings?|treggings?|capris?|3/4\s+jeans?|pedal\s+pushers?|"
    r"cold[\s-]?shoulder|high[\s-]?low\s+hem|mullet\s+dress|sharkbite\s+hem|batwing|peplum|"
    r"waterfall\s+cardigan|infinity\s+scarf|chevron\s+print|aztec\s+print|owl\s+print|"
    r"mustache\s+print|tattoo\s+choker|hidden\s+wedge\s+sneaker|gladiator\s+knee\s+sandal|"
    r"skater\s+dress|saree\s+blouse|blouse\s+piece|petticoat)\b",
    re.I,
)
INDIAN_ETHNIC_RE = re.compile(
    r"\b(kurta\s+sets?|kurta\s+dress(?:es)?|kurtas?|kurtis?|anarkali|alia\s+cut|angrakha|"
    r"nyra\s+cut|sharara|gharara|palazzo|sarees?|saris?|lehengas?|dupattas?|chikankari|"
    r"bandhani|banarasi|chanderi|gota\s+patti|sanganeri|ajrakh|kalamkari|indo[\s-]western)\b",
    re.I,
)
YOUTH_RE = re.compile(r"\b(\d{1,2}\s*-\s*\d{1,2}\s*y|\d{1,2}\s*yrs?|\d{1,2}\s*years?)\b", re.I)
AMBIG_RE = re.compile(
    r"\b(kurta|jeans|denim|shirt|tee|t[\s-]?shirt|hoodie|sweatshirt|jacket|trouser|cargo|sweater|knit|blazer|"
    r"shorts|co[\s-]?ord|sneaker|loafer|boot|slide|sandal|watch|cap|wallet|belt|chain|ring|bracelet)\b",
    re.I,
)
WOMEN_PROOF_RE = re.compile(
    r"\b(women|women's|womens|woman|ladies|female|for\s+her|kurti|anarkali|sharara|gharara|lehenga|saree|sari|palazzo|"
    r"dress|midi|maxi|gown|skirt|skort|crop\s+top|corset|bustier|mary\s+jane|ballerina|stiletto|wedge|"
    r"jhumka|chandbali|potli|clutch|dupatta|scrunchie|claw\s+clip|barrette|payal|anklet|jutti|heels|mule|"
    r"handbag|hobo|baguette|sling\s+bag|shoulder\s+bag|tote\s+bag)\b",
    re.I,
)
BAD_COL_RE = re.compile(r"\b(men|mens|men-s|male|boys|boy|kids|kid|unisex|groom|dulha)\b", re.I)

# Deliberate 2-3 color palettes for cohesive Pinterest-editorial outfit matching
PALETTES: list[tuple[str, re.Pattern[str]]] = [
    ("Espresso & Cream", re.compile(r"\b(brown|espresso|chocolate|mocha|cocoa|beige|cream|ivory|ecru|off[\s-]?white|tan|camel|taupe|nude)\b", re.I)),
    ("Berry & Noir", re.compile(r"\b(burgundy|wine|maroon|berry|plum|cherry|oxblood|crimson|black|charcoal|ivory|silver|pearl)\b", re.I)),
    ("Denim & Pastel", re.compile(r"\b(blue|indigo|denim|pastel|baby|lavender|lilac|pink|blush|butter|yellow|white|mint|aqua|sage)\b", re.I)),
    ("Blush & Gold", re.compile(r"\b(pink|blush|rose|peach|coral|champagne|gold|cream|ivory|white|beige)\b", re.I)),
    ("Sage & Earth", re.compile(r"\b(sage|olive|green|pistachio|emerald|moss|cream|ivory|tan|brown|gold|white)\b", re.I)),
]

OCCASION_SCENES: dict[str, list[tuple[str, str]]] = {
    "College / Campus": [
        ("Sunlit Campus Quad", "sunlit brick university campus courtyard with leafy trees and warm golden-morning light"),
        ("Heritage Bookshop Steps", "charming stone steps outside an indie bookshop cafe in crisp natural daylight"),
    ],
    "Cafe / Brunch": [
        ("Marble Conservatory Cafe", "airy sunlit marble conservatory cafe with potted olive trees and wicker bistro chairs"),
        ("Garden Espresso Patio", "sun-dappled Parisian-style garden espresso patio with cream stucco walls and soft greenery"),
    ],
    "Coquette / Soft Girl": [
        ("Pastry Bakery Terrace", "dreamy pastel stone bakery terrace with wrought-iron chairs and soft morning bloom light"),
        ("Botanical Courtyard", "romantic sunlit botanical veranda with cream arches, climbing roses, and soft linen tones"),
    ],
    "Y2K Streetwear": [
        ("Art-District Steps", "cool urban art-district concrete steps beside warm brick walls and muted mural bokeh"),
        ("Metro Promenade Walk", "bright modern city boardwalk promenade with sleek concrete planters and overcast editorial light"),
    ],
    "Evening / Date Night": [
        ("Starlit Rooftop Lounge", "romantic twilight rooftop lounge terrace with warm glowing fairy lights and distant city bokeh"),
        ("Candlelit Archway", "warm candlelit heritage stone archway at blue-hour dusk with soft amber wall sconces"),
    ],
    "Modern Indo-Western": [
        ("Bougainvillea Courtyard", "sun-drenched heritage Indian sandstone courtyard draped with cascading magenta bougainvillea"),
        ("Lantern Palace Terrace", "warm lantern-lit Indian carved sandstone veranda at golden twilight dusk"),
    ],
}

T0 = time.monotonic()


def log(msg: str) -> None:
    ts = datetime.now(IST).strftime("%H:%M:%S IST")
    print(f"[{ts} +{time.monotonic()-T0:5.1f}s] {msg}", flush=True)


def cdn_width(url: str, w: int) -> str:
    if not url or not url.startswith("https://cdn.shopify.com/"):
        return url
    sep = "&" if "?" in url else "?"
    return re.sub(r"width=\d+", f"width={w}", url) if "width=" in url else f"{url}{sep}width={w}"


def base_url(u: str) -> str:
    return (u or "").split("?")[0].rstrip("/").lower()


def dom_of(u: str) -> str:
    h = urlparse(u).netloc.lower()
    return h[4:] if h.startswith("www.") else h


def http_json(url: str, timeout: int = HTTP_TIMEOUT) -> tuple[int, dict | None]:
    d = dom_of(url)
    if d in WAF_SKIP_DOMAINS:
        return 403, None
    for attempt in (0, 1):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout, context=CTX) as r:
                raw = r.read(300_000).decode("utf-8", errors="replace")
                if raw.lstrip().startswith("{"):
                    return r.status, json.loads(raw)
                return r.status, None
        except urllib.error.HTTPError as e:
            if e.code in (403, 404, 410):
                return e.code, None
            if e.code in (429, 500, 502, 503, 504) and attempt == 0:
                time.sleep(0.8)
                continue
            return e.code, None
        except Exception:
            if attempt == 0:
                time.sleep(0.4)
                continue
            return 0, None
    return 0, None


def verify_store_inr(base: str, cache: dict[str, bool]) -> bool:
    if base in cache:
        return cache[base]
    st, data = http_json(f"{base.rstrip('/')}/meta.json", timeout=5)
    ok = (st == 200 and isinstance(data, dict) and str(data.get("currency") or "").strip().upper() == "INR")
    cache[base] = ok
    return ok


def check_live_variant(url: str) -> tuple[bool, int | None, str | None, str]:
    if not url or "/products/" not in url or not url.startswith("https://"):
        return True, None, None, "skip_non_shopify"
    if dom_of(url) in WAF_SKIP_DOMAINS:
        return True, None, None, "skip_waf"
    st, vjs = http_json(f"{base_url(url)}.js", timeout=HTTP_TIMEOUT)
    if st in (404, 410):
        return False, None, None, f"dead_{st}"
    if st != 200 or not isinstance(vjs, dict):
        return True, None, None, f"skip_{st}"
    lv = next(
        (v for v in (vjs.get("variants") or []) if v.get("available") and v.get("price") and not YOUTH_RE.search(str(v.get("title") or ""))),
        None,
    )
    if not lv:
        return False, None, None, "sold_out"
    lp = int(round(float(lv["price"]) / 100.0))
    if lp <= 0 or lp > MAX_PRICE:
        return False, lp, None, "price_oob"
    return True, lp, str(lv.get("id") or ""), "ok"


def download_image_bytes(url: str, timeout: int = 8) -> bytes | None:
    if not url or not url.startswith("https://"):
        return None
    for attempt in (0, 1):
        try:
            req = urllib.request.Request(cdn_width(url, 600), headers=IMG_HEADERS)
            with urllib.request.urlopen(req, timeout=timeout, context=CTX) as r:
                raw = r.read(4_000_000)
                if raw and len(raw) >= 1024:
                    return raw
                return None
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and attempt == 0:
                time.sleep(0.6)
                continue
            return None
        except Exception:
            if attempt == 0:
                time.sleep(0.4)
                continue
            return None
    return None


def resize_ref_jpeg(raw: bytes, max_dim: int = CF_REF_MAX_DIM) -> bytes | None:
    """Resize reference image to strictly <= max_dim x max_dim JPEG for Cloudflare flux-2-klein-4b."""
    if not HAS_PIL:
        return raw if len(raw) <= 350_000 else None
    try:
        im = Image.open(io.BytesIO(raw)).convert("RGB")
        im.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        # Safety guarantee: strictly smaller than 512 on both axes
        if im.width >= 512 or im.height >= 512:
            im.thumbnail((500, 500), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, format="JPEG", quality=82, optimize=True)
        return buf.getvalue()
    except Exception:
        return None


def _image_dims_stdlib(raw: bytes) -> tuple[int, int] | None:
    """Minimal JPEG/PNG dimension reader without external dependencies."""
    if raw.startswith(b"\x89PNG\r\n\x1a\n") and len(raw) >= 24:
        w, h = struct.unpack(">II", raw[16:24])
        return int(w), int(h)
    if raw.startswith(b"\xff\xd8"):
        i = 2
        while i + 9 < len(raw):
            if raw[i] != 0xFF:
                i += 1
                continue
            marker = raw[i + 1]
            if marker in (0xC0, 0xC1, 0xC2):
                h, w = struct.unpack(">HH", raw[i + 5 : i + 9])
                return int(w), int(h)
            if marker in (0xD8, 0xD9):
                i += 2
                continue
            seg_len = struct.unpack(">H", raw[i + 2 : i + 4])[0]
            i += 2 + seg_len
    return None


def validate_portrait_bytes(raw: bytes) -> tuple[bool, str]:
    """Validate returned image is a real JPEG/PNG, > 25 KB, and roughly 3:4 portrait aspect ratio."""
    if not raw or len(raw) <= MIN_IMG_BYTES:
        return False, f"too_small_{len(raw) if raw else 0}"
    is_jpeg = raw.startswith(b"\xff\xd8")
    is_png = raw.startswith(b"\x89PNG\r\n\x1a\n")
    if not (is_jpeg or is_png):
        return False, "invalid_magic_bytes"
    dims = None
    if HAS_PIL:
        try:
            with Image.open(io.BytesIO(raw)) as im:
                dims = im.size
        except Exception:
            return False, "corrupt_image"
    else:
        dims = _image_dims_stdlib(raw)
    if not dims or dims[1] <= 0:
        return False, "unknown_dimensions"
    ratio = dims[0] / dims[1]
    if not (0.68 <= ratio <= 0.82):
        return False, f"bad_ratio_{dims[0]}x{dims[1]}"
    return True, f"ok_{dims[0]}x{dims[1]}"


def save_portrait_jpeg(raw: bytes, dst: Path) -> float:
    """Save validated 3:4 portrait as compressed 720x960 progressive JPEG (<= 215 KB)."""
    dst.parent.mkdir(parents=True, exist_ok=True)
    if not HAS_PIL:
        dst.write_bytes(raw)
        return dst.stat().st_size / 1024.0
    im = Image.open(io.BytesIO(raw)).convert("RGB")
    w, h = im.size
    target_ratio = 3 / 4
    cur_ratio = w / h
    if cur_ratio > target_ratio:
        new_w = int(h * target_ratio)
        left = (w - new_w) // 2
        im = im.crop((left, 0, left + new_w, h))
    elif cur_ratio < target_ratio:
        new_h = int(w / target_ratio)
        im = im.crop((0, 0, w, new_h))
    im = im.resize((720, 960), Image.Resampling.LANCZOS)
    for q in (84, 78, 72, 66, 60):
        im.save(dst, "JPEG", quality=q, optimize=True, progressive=True)
        if dst.stat().st_size <= 215 * 1024:
            break
    return dst.stat().st_size / 1024.0


def build_multipart_formdata(
    fields: list[tuple[str, str]],
    files: list[tuple[str, str, str, bytes]],
) -> tuple[bytes, str]:
    """Build RFC 7578 multipart/form-data payload using pure stdlib (zero external deps)."""
    boundary = f"----StarlitVelvet{uuid.uuid4().hex}"
    chunks: list[bytes] = []
    for name, value in fields:
        chunks.append(f"--{boundary}\r\n".encode("utf-8"))
        chunks.append(f'Content-Disposition: form-data; name="{name}"\r\n\r\n'.encode("utf-8"))
        chunks.append(f"{value}\r\n".encode("utf-8"))
    for field_name, filename, content_type, data in files:
        chunks.append(f"--{boundary}\r\n".encode("utf-8"))
        chunks.append(
            f'Content-Disposition: form-data; name="{field_name}"; filename="{filename}"\r\n'.encode("utf-8")
        )
        chunks.append(f"Content-Type: {content_type}\r\n\r\n".encode("utf-8"))
        chunks.append(data)
        chunks.append(b"\r\n")
    chunks.append(f"--{boundary}--\r\n".encode("utf-8"))
    return b"".join(chunks), f"multipart/form-data; boundary={boundary}"


def build_editorial_prompt(outfit: dict[str, Any], ref_slots: list[tuple[str, dict[str, Any]]], *, soft_retry: bool = False) -> str:
    """Build rich reference-indexed fashion editorial prompt for Cloudflare flux-2-klein-4b / Gemini."""
    scene_desc = outfit.get("scene_desc") or "sunlit heritage cafe terrace with soft natural morning light"
    ref_lines = []
    ref_piece_ids = set()
    for idx, (slot, p) in enumerate(ref_slots):
        ref_piece_ids.add(id(p))
        label = {
            "top": "main top",
            "dress": "full dress",
            "co-ord": "matching co-ord set",
            "kurta-set": "kurta set",
            "saree": "draped saree",
            "bottom": "bottoms",
            "footwear": "footwear",
            "handbag": "handbag",
        }.get(slot, slot)
        if soft_retry:
            # Avoid explicit brand names/logos on 3030 moderation retry
            ref_lines.append(f"image {idx} is the {label}")
        else:
            ref_lines.append(f"image {idx} is the exact {label} ({p.get('short_title') or p.get('title')})")

    extra_acc = [
        f"{p.get('slot', 'accessory')}" if soft_retry else f"{p.get('slot', 'accessory')}: {p.get('short_title') or p.get('title')}"
        for p in outfit.get("pieces", [])
        if id(p) not in ref_piece_ids
    ]
    ref_text = "; ".join(ref_lines) if ref_lines else "tasteful curated women's pieces"
    acc_text = f" Styled with {', '.join(extra_acc)}." if extra_acc else ""
    if soft_retry:
        return (
            f"Editorial full-length vertical fashion catalog photograph of an adult Indian woman standing calmly "
            f"at a {scene_desc}. She wears a classy, modest, fully covered everyday outfit matching the reference "
            f"items: {ref_text}.{acc_text} Head to shoes completely inside frame with generous headroom, "
            f"natural daylight, realistic fabric texture, clean single unbranded photograph, no text, no logos, no watermark, no collage."
        )
    return (
        f"One realistic full-body vertical 3:4 editorial fashion portrait of an early-20s Indian Gen Z woman "
        f"with warm olive-brown skin and soft dark wavy hair, smiling naturally at a {scene_desc}. "
        f"She wears the exact coordinated head-to-toe outfit shown in the reference photos: {ref_text}.{acc_text} "
        f"Classy modest styling with zero bare midriff and zero cropping from top of head to both complete shoes on the ground. "
        f"35mm candid magazine lookbook feel, crisp editorial lighting, natural skin and fabric texture, subtle film grain, "
        f"single unified scene, zero text overlays, zero watermarks, zero logos, zero split-screen or collage grids."
    )


def select_ref_pieces(outfit: dict[str, Any], max_refs: int = CF_MAX_REFS) -> list[tuple[str, dict[str, Any]]]:
    """Select up to max_refs priority pieces in deterministic order: top/dress -> bottom -> footwear -> handbag."""
    priority = ("top", "dress", "co-ord", "kurta-set", "saree", "bottom", "footwear", "handbag", "jewellery", "watch", "scarf", "belt", "hair", "charm")
    pieces = outfit.get("pieces") or []
    ordered = sorted(pieces, key=lambda p: priority.index(p.get("slot", "top")) if p.get("slot", "top") in priority else 99)
    chosen = []
    for p in ordered:
        if p.get("image", "").startswith("https://"):
            chosen.append((p.get("slot", "item"), p))
        if len(chosen) >= max_refs:
            break
    return chosen


def prepare_cf_multipart(
    outfit: dict[str, Any],
    ref_images: list[tuple[str, dict[str, Any], bytes]],
    *,
    seed: int | None = None,
    soft_retry: bool = False,
) -> tuple[bytes, str, list[tuple[str, str]], list[str]]:
    """Build exact Cloudflare Workers AI flux-2-klein-4b multipart request (NO `steps` param!)."""
    prompt = build_editorial_prompt(outfit, [(s, p) for s, p, _ in ref_images], soft_retry=soft_retry)
    fields: list[tuple[str, str]] = [
        ("prompt", prompt),
        ("width", str(CF_OUT_W)),
        ("height", str(CF_OUT_H)),
    ]
    if seed is not None:
        fields.append(("seed", str(seed)))
    files: list[tuple[str, str, str, bytes]] = []
    for idx, (_, _, jpeg_bytes) in enumerate(ref_images[:CF_MAX_REFS]):
        files.append((f"input_image_{idx}", f"ref_{idx}.jpg", "image/jpeg", jpeg_bytes))
    body, content_type = build_multipart_formdata(fields, files)
    return body, content_type, fields, [f[0] for f in files]


def generate_via_cloudflare(
    outfit: dict[str, Any],
    ref_images: list[tuple[str, dict[str, Any], bytes]],
    account_id: str,
    api_token: str,
) -> tuple[bytes | None, str]:
    """Call Cloudflare Workers AI @cf/black-forest-labs/flux-2-klein-4b via multipart/form-data."""
    url = f"https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/run/{CF_MODEL}"
    cf_refs = []
    for slot, p, raw in ref_images[:CF_MAX_REFS]:
        resized = resize_ref_jpeg(raw, CF_REF_MAX_DIM)
        if resized:
            cf_refs.append((slot, p, resized))

    for attempt in (0, 1):
        seed = None if attempt == 0 else random.randint(1000, 999999)
        body, content_type, _, _ = prepare_cf_multipart(outfit, cf_refs, seed=seed, soft_retry=(attempt == 1))
        req = urllib.request.Request(
            url,
            data=body,
            headers={
                "Authorization": f"Bearer {api_token}",
                "Content-Type": content_type,
                "Accept": "application/json",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=GEN_TIMEOUT, context=CTX) as r:
                payload = json.loads(r.read().decode("utf-8", errors="replace"))
        except urllib.error.HTTPError as e:
            err_body = ""
            try:
                err_body = e.read(4096).decode("utf-8", errors="replace")
            except Exception:
                pass
            has_3030 = ("3030" in err_body) or ("result_flagged" in err_body.lower())
            if has_3030 and attempt == 0:
                log(f"  [CF] Moderation flag 3030 on {outfit.get('id')} — retrying once with softer phrasing + fresh seed.")
                continue
            return None, f"cf_http_{e.code}" + ("_3030" if has_3030 else "")
        except Exception as e:
            return None, f"cf_err_{type(e).__name__}"

        # Handle error 3030 returned inside JSON body
        errs = payload.get("errors") or []
        err_codes = [str(x.get("code")) for x in errs if isinstance(x, dict)]
        if "3030" in err_codes and attempt == 0:
            log(f"  [CF] Moderation flag 3030 in JSON on {outfit.get('id')} — retrying once with softer phrasing + fresh seed.")
            continue
        if not payload.get("success", True):
            return None, f"cf_api_fail_{','.join(err_codes) or 'unknown'}"
        img_b64 = (payload.get("result") or {}).get("image") or ""
        if not img_b64:
            return None, "cf_empty_image"
        try:
            raw_out = base64.b64decode(img_b64)
        except Exception:
            return None, "cf_bad_base64"
        ok, status = validate_portrait_bytes(raw_out)
        if not ok:
            return None, f"cf_invalid_{status}"
        return raw_out, f"cf_ok_{status}"
    return None, "cf_exhausted"


def generate_via_gemini(
    outfit: dict[str, Any],
    ref_images: list[tuple[str, dict[str, Any], bytes]],
    api_key: str,
) -> tuple[bytes | None, str]:
    """Optional paid upgrade: Gemini `gemini-3.1-flash-lite-image` (up to 14 product refs, 3:4, 1K)."""
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={api_key}"
    parts: list[dict[str, Any]] = [
        {"text": build_editorial_prompt(outfit, [(s, p) for s, p, _ in ref_images[:GEMINI_MAX_REFS]])}
    ]
    for _, _, raw in ref_images[:GEMINI_MAX_REFS]:
        b64 = base64.b64encode(raw).decode("ascii")
        mime = "image/png" if raw.startswith(b"\x89PNG") else "image/jpeg"
        parts.append({"inline_data": {"mime_type": mime, "data": b64}})
    body = json.dumps({
        "contents": [{"parts": parts}],
        "generationConfig": {
            "responseModalities": ["IMAGE"],
            "imageConfig": {"aspectRatio": "3:4", "imageSize": "1K"},
        },
    }).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=GEN_TIMEOUT, context=CTX) as r:
            payload = json.loads(r.read().decode("utf-8", errors="replace"))
    except urllib.error.HTTPError as e:
        return None, f"gemini_http_{e.code}"
    except Exception as e:
        return None, f"gemini_err_{type(e).__name__}"

    cands = payload.get("candidates") or []
    for cand in cands:
        for part in (cand.get("content") or {}).get("parts") or []:
            inl = part.get("inlineData") or part.get("inline_data") or {}
            b64 = inl.get("data") or ""
            if b64:
                try:
                    raw_out = base64.b64decode(b64)
                except Exception:
                    continue
                ok, status = validate_portrait_bytes(raw_out)
                if ok:
                    return raw_out, f"gemini_ok_{status}"
    return None, "gemini_empty_or_invalid"


def default_hotspots_for_pieces(pieces: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Calibrated invisible full-body bounding boxes (zero visible numbers, z-ordered for accurate tapping)."""
    hs: list[dict[str, Any]] = []
    for idx, p in enumerate(pieces):
        slot = p.get("slot", "top")
        if slot in ("dress", "co-ord", "kurta-set", "saree"):
            box = (31, 22, 38, 63, 12)
        elif slot == "top":
            box = (33, 22, 34, 24, 12)
        elif slot == "bottom":
            box = (34, 44, 32, 44, 12)
        elif slot == "footwear":
            box = (34, 86, 32, 12, 14)
        elif slot == "handbag":
            box = (24, 32, 14, 28, 18)
        elif slot == "jewellery":
            box = (43, 14, 14, 10, 19)
        elif slot == "hair":
            box = (44, 7, 14, 9, 19)
        elif slot == "watch":
            box = (60, 47, 9, 8, 20)
        elif slot == "belt":
            box = (36, 41, 28, 6, 19)
        elif slot == "scarf":
            box = (42, 20, 16, 12, 20)
        elif slot == "charm":
            box = (27, 46, 8, 9, 21)
        else:
            box = (38, 30, 24, 20, 16)
        x, y, w, h, z = box
        hs.append({"slot": slot, "piece_index": idx, "x_pct": x, "y_pct": y, "w_pct": w, "h_pct": h, "z": z})
    return hs


def classify_7(title: str, ptype: str) -> tuple[str, str] | None:
    t = f" {title} {ptype} ".lower()
    if re.search(r"\b(waist\s*chain|belly\s*chain|kamarbandh|belt\b)\b", t) and not re.search(r"\b(trench|coat|dress|pant|trouser|skirt|blazer|jacket|saree|sari|shirt|top|jeans|shorts|jumpsuit|kurta|set)\b", t):
        return "belts-scarves-more", "waist-chains-statement-belts"
    if re.search(r"\b(silk\s+scarf|satin\s+scarf|bandana|scarf\b|scarves)\b", t) and not re.search(r"\b(scarf\s+skirt|scarf\s+top|scarf\s+neck|with\s+scarf|dress|top\b|shirt|blouse)\b", t):
        return "belts-scarves-more", "silk-scarves-bandanas"
    if re.search(r"\b(claw\s+clip|hair\s+clip|scrunchie|headband|hair\s+bow|barrette|cap\b|bucket\s+hat|beret|beanie)\b", t) and not re.search(r"\b(cap\s+sleeve|dress|top\b|shirt|blouse)\b", t):
        return "belts-scarves-more", "claw-clips-hair-bows-caps"
    if re.search(r"\b(watch|timepiece|analog)\b", t) and not re.search(r"\b(strap|smartwatch|tracker)\b", t):
        return "watches-wearables", "minimalist-bracelet-watches" if re.search(r"\b(bracelet|minimal|sleek|metal|clover|link)\b", t) else "vintage-dainty-watches"
    if re.search(r"\b(925\s*silver|sterling|anti[\s-]tarnish)\b", t) and re.search(r"\b(ring|earring|necklace|pendant|bracelet|bangle|hoop|cuff)\b", t):
        return "jewellery", "anti-tarnish-925-silver"
    if re.search(r"\b(bridal\s+set|kundan\s+set|choker\s+set|jewellery\s+set|jewelry\s+set)\b", t):
        return "jewellery", "modern-bridal-festive-sets"
    if re.search(r"\b(jhumka|earring|hoop|chandbali|dangler)\b", t):
        return "jewellery", "sculptural-earrings-jhumkas"
    if re.search(r"\b(necklace|choker|pendant|layered\s+chain)\b", t):
        return "jewellery", "layered-chains-chokers"
    if re.search(r"\b(ring\b|rings\b|cuff\b|bracelet|bangle|kada|anklet|payal)\b", t) and not re.search(r"\b(dress|top|shirt|jeans|watch|sleeve)\b", t):
        return "jewellery", "stackable-rings-cuffs"
    if re.search(r"\b(sling|crossbody|cross[\s-]body|messenger)\b", t) and not re.search(r"\b(wallet|pouch|bottle)\b", t):
        return "handbags", "crossbody-sling-bags"
    if re.search(r"\b(micro\s+bag|mini\s+bag|clutch|potli|baguette|wristlet)\b", t):
        return "handbags", "mini-bags-evening-clutches"
    if re.search(r"\b(tote|handbag|satchel|shoulder\s+bag|slouchy|hobo)\b", t) and not re.search(r"\b(wallet|pouch|lunch|organizer)\b", t):
        return "handbags", "shoulder-slouchy-totes"
    is_garment = bool(re.search(r"\b(saree|sari|kurta|suit|dress|midi|maxi|gown|jeans|jean|pant|trouser|palazzo|skirt|top\b|shirt|jacket|stole|shawl)\b", t))
    if not is_garment:
        if re.search(r"\b(boot|boots|chelsea)\b", t): return "footwear", "ankle-knee-boots"
        if re.search(r"\b(heel|heels|wedge|stiletto|kitten|pump)\b", t): return "footwear", "kitten-block-strappy-heels"
        if re.search(r"\b(sneaker|sneakers|runner|chunky|retro\s+shoe)\b", t): return "footwear", "retro-chunky-sneakers"
        if re.search(r"\b(ballet|ballerina|mary\s+jane|loafer|flat\b|flats\b|jutti)\b", t): return "footwear", "ballet-flats-mary-janes"
        if re.search(r"\b(platform|sandal|sandals|mule|mules|slide|slides)\b", t): return "footwear", "platform-sandals-mules"
    if re.search(r"\b(pre[\s-]draped|concept\s+saree|saree|sari)\b", t): return "indian-wear", "pre-draped-concept-sarees"
    if re.search(r"\b(lehenga|corset\s+lehenga)\b", t): return "indian-wear", "modern-lehengas-corset-sets"
    if re.search(r"\b(indo[\s-]western|cape\s+set|dhoti\s+set|kaftan\s+set)\b", t): return "indian-wear", "indo-western-cape-sets"
    if re.search(r"\b(sharara|festive\s+co[\s-]ord)\b", t): return "indian-wear", "festive-co-ords-shararas"
    if re.search(r"\b(dupatta|ethnic\s+jacket)\b", t): return "indian-wear", "statement-dupattas-ethnic-jackets"
    if re.search(r"\b(kurta\s+set|suit\s+set|anarkali|kurta|kurti)\b", t): return "indian-wear", "contemporary-kurta-sets"
    if re.search(r"\b(blazer|waistcoat|vest)\b", t): return "western-wear", "blazers-tailored-vests"
    if re.search(r"\b(bomber|trench|coat|jacket|shrug)\b", t): return "western-wear", "bombers-trenches-shrugs"
    if re.search(r"\b(co[\s-]ord|coord)\b", t): return "western-wear", "matching-co-ord-sets"
    if re.search(r"\b(jeans|denim)\b", t): return "western-wear", "wide-leg-baggy-denim"
    if re.search(r"\b(trouser|cargo|pant|palazzo)\b", t): return "western-wear", "tailored-trousers-cargos"
    if re.search(r"\b(skirt|skort|shorts)\b", t): return "western-wear", "mini-midi-scarf-skirts"
    if re.search(r"\b(baby\s+tee|tee|t[\s-]?shirt)\b", t): return "western-wear", "baby-tees-sculpted-basics"
    if re.search(r"\b(corset|top|shirt)\b", t): return "western-wear", "statement-tops-corsets"
    if re.search(r"\b(dress|midi|maxi|gown)\b", t): return "western-wear", "trending-dresses"
    return None


def _to_piece_dict(it: dict[str, Any], slot: str, today_str: str) -> dict[str, Any]:
    si = (it.get("items") or [{}])[0]
    url = str(si.get("url") or "")
    title = str(it.get("t") or si.get("name") or "")
    brand = (it.get("b") or [si.get("brand") or ""])[0]
    return {
        "slot": slot,
        "brand": brand,
        "domain": dom_of(url),
        "title": title,
        "short_title": " ".join(title.split()[:6]),
        "price": int(it.get("p") or si.get("price") or 0),
        "url": url,
        "image": str(si.get("image") or it.get("img") or ""),
        "category": it.get("c", ""),
        "subcategory": it.get("sc", ""),
        "drop_date": today_str,
    }


def _slot_pool(
    shards: dict[str, list[dict[str, Any]]],
    cat: str,
    subcats: set[str],
    exclude_urls: set[str],
    *,
    keyword_re: re.Pattern[str] | None = None,
    palette_re: re.Pattern[str] | None = None,
) -> list[dict[str, Any]]:
    out = []
    for it in shards.get(cat, []):
        if subcats and it.get("sc") not in subcats:
            continue
        si = (it.get("items") or [{}])[0]
        u = str(si.get("url") or "")
        im = str(si.get("image") or it.get("img") or "")
        if not u.startswith("https://") or not im.startswith("https://"):
            continue
        if base_url(u) in exclude_urls:
            continue
        t = str(it.get("t") or "")
        if BLOCK_RE.search(t) or SKINNY_DATED_RE.search(t):
            continue
        if keyword_re and not keyword_re.search(t):
            continue
        if palette_re and not palette_re.search(t):
            continue
        out.append(it)
    return out


def build_trending_genz_outfits(
    shards: dict[str, list[dict[str, Any]]],
    recent_groups: list[dict[str, Any]],
    today_str: str,
    rng: random.Random,
) -> list[dict[str, Any]]:
    """Curate 5 cohesive, color-matched Gen Z outfits across 5 distinct daily occasions from verified INR catalog."""
    exclude_urls = {
        base_url(p.get("url", ""))
        for g in recent_groups[:7]
        for o in g.get("outfits", [])
        for p in o.get("pieces", [])
        if p.get("url")
    }
    weekly_sarees = sum(1 for g in recent_groups[:6] for o in g.get("outfits", []) if o.get("has_saree"))
    dt = datetime.strptime(today_str, "%Y-%m-%d")
    include_indo = dt.weekday() in (2, 6)  # Wed & Sun swap Evening/Date slot for Modern Indo-Western

    occasions = [
        "College / Campus",
        "Cafe / Brunch",
        "Coquette / Soft Girl",
        "Y2K Streetwear",
        "Modern Indo-Western" if include_indo else "Evening / Date Night",
    ]
    used_today_urls: set[str] = set()
    dead_today_urls: set[str] = set()
    outfits: list[dict[str, Any]] = []

    for idx, occ in enumerate(occasions, start=1):
        pal_name, pal_re = PALETTES[(dt.toordinal() + idx) % len(PALETTES)]
        scene_label, scene_desc = OCCASION_SCENES[occ][(dt.toordinal() + idx) % len(OCCASION_SCENES[occ])]
        verified_pieces: list[dict[str, Any]] = []
        title = occ
        has_saree = False

        for attempt in range(3):
            blocked = exclude_urls | used_today_urls | dead_today_urls
            used_doms: set[str] = set()
            pieces: list[dict[str, Any]] = []
            try_saree = False

            def pick_one(cat: str, subcats: set[str], slot: str, kw: re.Pattern[str] | None = None) -> dict[str, Any] | None:
                for p_filter in (pal_re, None):
                    cands = _slot_pool(shards, cat, subcats, blocked, keyword_re=kw, palette_re=p_filter)
                    cands = [c for c in cands if dom_of((c.get("items") or [{}])[0].get("url", "")) not in used_doms]
                    if not cands:
                        continue
                    budget = [c for c in cands if 350 <= int(c.get("p") or 0) <= 1200]
                    pool = budget if len(budget) >= 3 else cands
                    chosen = rng.choice(pool)
                    pd = _to_piece_dict(chosen, slot, today_str)
                    used_doms.add(pd["domain"])
                    blocked.add(base_url(pd["url"]))
                    return pd
                return None

            if occ == "College / Campus":
                p_top = pick_one("western-wear", {"baby-tees-sculpted-basics", "blazers-tailored-vests", "statement-tops-corsets"}, "top")
                p_bot = pick_one("western-wear", {"wide-leg-baggy-denim", "tailored-trousers-cargos"}, "bottom")
                p_shoe = pick_one("footwear", {"retro-chunky-sneakers", "ballet-flats-mary-janes"}, "footwear")
                p_bag = pick_one("handbags", {"crossbody-sling-bags", "shoulder-slouchy-totes"}, "handbag")
                p_acc = pick_one("belts-scarves-more", {"waist-chains-statement-belts", "claw-clips-hair-bows-caps"}, "belt") or pick_one("watches-wearables", {"minimalist-bracelet-watches", "vintage-dainty-watches"}, "watch")
                pieces = [p for p in (p_top, p_bot, p_shoe, p_bag, p_acc) if p]
                title = f"{pal_name} Campus Edit"
            elif occ == "Cafe / Brunch":
                p_main = pick_one("western-wear", {"matching-co-ord-sets", "trending-dresses"}, "dress")
                p_shoe = pick_one("footwear", {"ballet-flats-mary-janes", "platform-sandals-mules"}, "footwear")
                p_bag = pick_one("handbags", {"shoulder-slouchy-totes", "mini-bags-evening-clutches"}, "handbag")
                p_jwl = pick_one("jewellery", {"anti-tarnish-925-silver", "layered-chains-chokers", "sculptural-earrings-jhumkas"}, "jewellery")
                p_acc = pick_one("belts-scarves-more", {"silk-scarves-bandanas"}, "scarf")
                pieces = [p for p in (p_main, p_shoe, p_bag, p_jwl, p_acc) if p]
                title = f"{pal_name} Brunch Edit"
            elif occ == "Coquette / Soft Girl":
                kw_coq = re.compile(r"\b(bow|ribbon|lace|floral|ruched|pastel|pearl|ruffle|puff|heart)\b", re.I)
                p_top = pick_one("western-wear", {"statement-tops-corsets", "baby-tees-sculpted-basics"}, "top", kw_coq) or pick_one("western-wear", {"statement-tops-corsets"}, "top")
                p_bot = pick_one("western-wear", {"mini-midi-scarf-skirts", "wide-leg-baggy-denim"}, "bottom")
                p_shoe = pick_one("footwear", {"ballet-flats-mary-janes", "platform-sandals-mules"}, "footwear")
                p_bag = pick_one("handbags", {"mini-bags-evening-clutches", "shoulder-slouchy-totes"}, "handbag")
                p_jwl = pick_one("jewellery", {"layered-chains-chokers", "stackable-rings-cuffs", "sculptural-earrings-jhumkas"}, "jewellery")
                pieces = [p for p in (p_top, p_bot, p_shoe, p_bag, p_jwl) if p]
                title = f"Soft-Girl {pal_name} Edit"
            elif occ == "Y2K Streetwear":
                kw_y2k = re.compile(r"\b(cargo|wide|baggy|barrel|graphic|baby|cropped|parachute|metal|silver)\b", re.I)
                p_top = pick_one("western-wear", {"baby-tees-sculpted-basics", "statement-tops-corsets"}, "top", kw_y2k) or pick_one("western-wear", {"baby-tees-sculpted-basics"}, "top")
                p_bot = pick_one("western-wear", {"wide-leg-baggy-denim", "tailored-trousers-cargos"}, "bottom", kw_y2k) or pick_one("western-wear", {"wide-leg-baggy-denim"}, "bottom")
                p_shoe = pick_one("footwear", {"retro-chunky-sneakers"}, "footwear")
                p_bag = pick_one("handbags", {"crossbody-sling-bags", "mini-bags-evening-clutches"}, "handbag")
                p_acc = pick_one("watches-wearables", {"minimalist-bracelet-watches", "vintage-dainty-watches"}, "watch")
                pieces = [p for p in (p_top, p_bot, p_shoe, p_bag, p_acc) if p]
                title = f"Y2K {pal_name} Street Edit"
            elif occ == "Modern Indo-Western":
                allow_saree = weekly_sarees < 1
                if allow_saree and rng.random() < 0.35:
                    p_main = pick_one("indian-wear", {"pre-draped-concept-sarees"}, "saree")
                    if p_main:
                        try_saree = True
                else:
                    p_main = None
                if not p_main:
                    p_main = pick_one("indian-wear", {"contemporary-kurta-sets", "indo-western-cape-sets", "festive-co-ords-shararas"}, "kurta-set")
                p_shoe = pick_one("footwear", {"platform-sandals-mules", "ballet-flats-mary-janes"}, "footwear")
                p_bag = pick_one("handbags", {"mini-bags-evening-clutches"}, "handbag")
                p_jwl = pick_one("jewellery", {"sculptural-earrings-jhumkas", "modern-bridal-festive-sets"}, "jewellery")
                p_acc = pick_one("watches-wearables", {"minimalist-bracelet-watches"}, "watch")
                pieces = [p for p in (p_main, p_shoe, p_bag, p_jwl, p_acc) if p]
                title = f"Modern Fusion {pal_name}"
            else:  # Evening / Date Night
                p_main = pick_one("western-wear", {"trending-dresses"}, "dress")
                p_shoe = pick_one("footwear", {"kitten-block-strappy-heels", "platform-sandals-mules"}, "footwear")
                p_bag = pick_one("handbags", {"mini-bags-evening-clutches"}, "handbag")
                p_jwl = pick_one("jewellery", {"anti-tarnish-925-silver", "layered-chains-chokers", "sculptural-earrings-jhumkas"}, "jewellery")
                p_acc = pick_one("watches-wearables", {"minimalist-bracelet-watches"}, "watch")
                pieces = [p for p in (p_main, p_shoe, p_bag, p_jwl, p_acc) if p]
                title = f"{pal_name} Date Night"

            if len(pieces) < 4:
                continue

            with concurrent.futures.ThreadPoolExecutor(max_workers=MAX_WORKERS) as ex:
                res_list = list(ex.map(lambda p: check_live_variant(p["url"]), pieces))
            cand_ok = []
            for p, (ok, lp, vid, _) in zip(pieces, res_list):
                if not ok:
                    dead_today_urls.add(base_url(p["url"]))
                    continue
                if lp:
                    p["price"] = lp
                    if vid:
                        p["url"] = f"{base_url(p['url'])}?variant={vid}"
                cand_ok.append(p)
            if len(cand_ok) >= 4 and (attempt == 2 or sum(int(p["price"]) for p in cand_ok) <= MAX_PRICE):
                verified_pieces = cand_ok
                has_saree = try_saree and any(p.get("slot") == "saree" for p in cand_ok)
                if has_saree:
                    weekly_sarees += 1
                for p in cand_ok:
                    used_today_urls.add(base_url(p["url"]))
                break

        if len(verified_pieces) < 4:
            log(f"  [SKIP] Too few live INR pieces after 3 tries for {occ}")
            continue

        outfits.append({
            "id": f"{today_str}-edit-{idx:02d}",
            "date": today_str,
            "title": title,
            "primary_category": verified_pieces[0]["category"],
            "primary_subcategory": verified_pieces[0]["subcategory"],
            "contains_categories": sorted({p["category"] for p in verified_pieces}),
            "contains_subcategories": sorted({p["subcategory"] for p in verified_pieces}),
            "render_type": "ai_model",
            "image": f"/drops/{today_str}/drop-{idx:02d}.jpg",
            "total_price": sum(int(p["price"]) for p in verified_pieces),
            "piece_count": len(verified_pieces),
            "store_count": len({p["domain"] for p in verified_pieces}),
            "hotspots": default_hotspots_for_pieces(verified_pieces),
            "pieces": verified_pieces,
            "style_tier": occ,
            "has_saree": has_saree,
            "scene_label": scene_label,
            "scene_desc": scene_desc,
        })
    return outfits


def render_daily_outfits_cloud(
    outfits: list[dict[str, Any]],
    today_str: str,
    *,
    dry_run: bool,
) -> tuple[list[dict[str, Any]], str]:
    """Generate 5/5 full-body 3:4 ai_model portraits: Gemini 3.1 Flash Lite Image (optional) -> Cloudflare flux-2-klein-4b (₹0 default)."""
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    cf_account = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "").strip()
    cf_token = os.environ.get("CLOUDFLARE_API_TOKEN", "").strip()

    if dry_run:
        # Validate payload assembly without calling remote image APIs or burning Neurons
        for o in outfits:
            refs = select_ref_pieces(o, CF_MAX_REFS)
            fake_refs = [(s, p, b"\xff\xd8\xff\xe0" + b"\x00" * 128) for s, p in refs]
            body, ctype, fields, fnames = prepare_cf_multipart(o, fake_refs)
            field_keys = [k for k, _ in fields]
            assert "steps" not in field_keys, "steps param must NOT be sent to flux-2-klein-4b!"
            assert dict(fields).get("width") == "768" and dict(fields).get("height") == "1024", "Expected 768x1024!"
            assert len(fnames) <= 4, "Cloudflare allows max 4 input_image_* fields!"
            assert ctype.startswith("multipart/form-data; boundary="), "Expected multipart/form-data!"
            log(f"  [DRY-RUN CF PAYLOAD OK] {o['id']} | fields={field_keys} | files={fnames} | bytes={len(body)}")
        return [], "dry_run_payload_validated"

    if not gemini_key and not (cf_account and cf_token):
        return [], "missing_secrets (set CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN, or optional GEMINI_API_KEY)"

    dst_dir = DROPS_DIR / today_str
    rendered: list[dict[str, Any]] = []
    used_providers: list[str] = []

    for idx, outfit in enumerate(outfits, start=1):
        ref_slots = select_ref_pieces(outfit, GEMINI_MAX_REFS if gemini_key else CF_MAX_REFS)
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
            dl_results = list(ex.map(lambda sp: download_image_bytes(sp[1]["image"]), ref_slots))
        ref_images = [(s, p, raw) for (s, p), raw in zip(ref_slots, dl_results) if raw]
        if not ref_images:
            log(f"  [WARN] No downloadable reference photos for {outfit['id']}")
            return [], f"no_refs_{outfit['id']}"

        raw_out: bytes | None = None
        provider_status = ""

        # Priority 2: Optional Gemini 3.1 Flash Lite Image (NOT legacy 2.5!)
        if gemini_key:
            raw_out, provider_status = generate_via_gemini(outfit, ref_images, gemini_key)
            if raw_out:
                used_providers.append(GEMINI_MODEL)
            else:
                log(f"  [Gemini] {outfit['id']} fallback -> {provider_status}")

        # Priority 3: Default ₹0 Cloudflare Workers AI (`@cf/black-forest-labs/flux-2-klein-4b`)
        if not raw_out and cf_account and cf_token:
            raw_out, provider_status = generate_via_cloudflare(outfit, ref_images, cf_account, cf_token)
            if raw_out:
                used_providers.append(CF_MODEL)
            else:
                log(f"  [Cloudflare] {outfit['id']} failed -> {provider_status}")

        if not raw_out:
            return [], f"render_failed_{outfit['id']}_{provider_status}"

        fname = f"drop-{idx:02d}.jpg"
        kb = save_portrait_jpeg(raw_out, dst_dir / fname)
        outfit["image"] = f"/drops/{today_str}/{fname}"
        outfit["render_type"] = "ai_model"
        outfit.pop("scene_desc", None)  # keep public JSON clean
        rendered.append(outfit)
        log(f"  [OK] {outfit['id']} -> {fname} ({kb:.1f} KB) via {provider_status}")

    if len(rendered) != DAILY_DROP_COUNT:
        return [], f"incomplete_{len(rendered)}_of_{DAILY_DROP_COUNT}"
    return rendered, ",".join(sorted(set(used_providers)))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--test-date", default="")
    ap.add_argument("--test-cf-payload", action="store_true", help="Build & validate 5 Gen Z outfits + multipart CF payloads without remote image calls")
    args = ap.parse_args()

    if not INDEX_FILE.exists() or not SOURCES_FILE.exists():
        log("Missing index.json or sources.json — exiting cleanly.")
        return 0

    now_ist = datetime.now(IST)
    today_str = args.test_date.strip() or now_ist.strftime("%Y-%m-%d")
    min_keep = (datetime.strptime(today_str, "%Y-%m-%d") - timedelta(days=30)).strftime("%Y-%m-%d")
    log(f"START auto_drop.py (QUEUE -> GEMINI 3.1 LITE -> CF FLUX.2 KLEIN 4B, ZERO GRIDS!) | date_ist={today_str} | dry_run={args.dry_run} | pil={HAS_PIL}")

    idx = json.loads(INDEX_FILE.read_text(encoding="utf-8"))
    cfg = json.loads(SOURCES_FILE.read_text(encoding="utf-8"))
    blocked_set = {str(x).lower() for x in json.loads(BLOCKED_FILE.read_text(encoding="utf-8")).get("blocked", [])} if BLOCKED_FILE.exists() else set()
    cooldown_set = {str(x).lower() for x in json.loads(TREND_COOLDOWN_FILE.read_text(encoding="utf-8")).get("cooldown_ids", [])} if TREND_COOLDOWN_FILE.exists() else set()
    tdoc = json.loads(ACTIVE_TRENDS_FILE.read_text(encoding="utf-8")) if ACTIVE_TRENDS_FILE.exists() else {}
    fading_pats = [re.compile(p, re.I) for p in tdoc.get("fading_patterns", [])]

    cats = idx.get("categories", [])
    cat_labels = {c["slug"]: c["label"] for c in cats if c["slug"] != "todays-drop"}
    sub_labels = {sc["slug"]: sc["label"] for c in cats if c["slug"] != "todays-drop" for sc in c.get("subcategories", [])}

    shards: dict[str, list[dict[str, Any]]] = {}
    seen_urls, seen_imgs, seen_slugs = set(), set(), set()
    sub_counts: Counter[tuple[str, str]] = Counter()
    for cs in cat_labels:
        sf = CAT_DIR / f"{cs}.json"
        items = json.loads(sf.read_text(encoding="utf-8")).get("items", []) if sf.exists() else []
        shards[cs] = items
        for it in items:
            seen_slugs.add(it["slug"])
            sub_counts[(cs, it["sc"])] += 1
            im = (it.get("img") or "").split("?")[0].lower()
            if im.startswith("https://"):
                seen_imgs.add(im)
            for s in it.get("items", []):
                if s.get("url"):
                    seen_urls.add(base_url(s["url"]))

    drops_doc = json.loads(DROPS_FILE.read_text(encoding="utf-8")) if DROPS_FILE.exists() else {"drops_by_date": [], "outfits": []}
    # Strip any legacy grid collages (`curated_lookbook`) permanently & never show future dates early!
    date_groups = []
    for g in (drops_doc.get("drops_by_date") or []):
        gd = g.get("date", "")
        if gd < min_keep or gd > today_str:
            continue
        ai_only = [o for o in (g.get("outfits") or []) if o.get("render_type") == "ai_model"]
        if ai_only:
            g["outfits"] = ai_only
            g["outfit_count"] = len(ai_only)
            date_groups.append(g)
    date_groups.sort(key=lambda g: g.get("date", ""), reverse=True)

    rng = random.Random(int(today_str.replace("-", "")))
    today_group = next((g for g in date_groups if g.get("date") == today_str), None)
    released_from_queue = False
    generated_via = ""

    if args.test_cf_payload:
        log("TEST MODE: Building 5 Gen Z outfits + validating Cloudflare multipart/form-data payloads...")
        candidates = build_trending_genz_outfits(shards, date_groups, today_str, rng)
        log(f"Built {len(candidates)}/5 trending cross-store Gen Z outfits:")
        for c in candidates:
            log(f"  {c['id']} | {c['style_tier']:20s} | {c['title']:32s} | Rs.{c['total_price']} | {c['store_count']} stores")
        render_daily_outfits_cloud(candidates, today_str, dry_run=True)
        # Verify real ref resizing (<512x512) + portrait validation (>25KB, 3:4 JPEG/PNG)
        if HAS_PIL:
            test_im = Image.new("RGB", (768, 1024))
            # Add deterministic gradient noise so JPEG exceeds 25 KB cleanly
            test_im.putdata([((x * 37) % 256, (y * 53) % 256, ((x ^ y) * 19) % 256) for y in range(1024) for x in range(768)])
            buf = io.BytesIO()
            test_im.save(buf, format="JPEG", quality=88)
            raw_test = buf.getvalue()
            ok, st = validate_portrait_bytes(raw_test)
            assert ok, f"Portrait validator failed on real 768x1024 JPEG: {st}"
            resized = resize_ref_jpeg(raw_test, CF_REF_MAX_DIM)
            assert resized is not None, "resize_ref_jpeg returned None"
            with Image.open(io.BytesIO(resized)) as rim:
                assert rim.width < 512 and rim.height < 512, f"Ref exceeded 512px: {rim.size}"
                log(f"Ref resize OK: {rim.size[0]}x{rim.size[1]} ({len(resized)//1024} KB) | Portrait validator OK: {st} ({len(raw_test)//1024} KB)")
        else:
            dummy_png = b"\x89PNG\r\n\x1a\n" + struct.pack(">II", 768, 1024) + b"\x00" * (26 * 1024)
            ok, st = validate_portrait_bytes(dummy_png)
            assert ok, f"Portrait validator failed on dummy 768x1024 PNG: {st}"
            log(f"Portrait validation helper OK (stdlib): {st}")
        return 0

    # STEP 1: Queue First (pre-rendered Antigravity AI-model portraits)
    q_meta_file = QUEUE_META_DIR / f"{today_str}.json"
    q_img_dir = QUEUE_IMG_DIR / today_str
    has_full_today = bool(today_group and len(today_group.get("outfits") or []) == DAILY_DROP_COUNT)

    if not has_full_today and q_meta_file.exists() and q_img_dir.exists():
        log(f"Step 1: Found pre-rendered AI-model queue for {today_str}!")
        q_group = json.loads(q_meta_file.read_text(encoding="utf-8"))
        q_outfits = [o for o in (q_group.get("outfits") or []) if o.get("render_type") == "ai_model"]
        dst_img_dir = DROPS_DIR / today_str
        if not args.dry_run:
            dst_img_dir.mkdir(parents=True, exist_ok=True)
        verified_outfits = []
        for idx_o, o in enumerate(q_outfits[:DAILY_DROP_COUNT], start=1):
            fname = f"drop-{idx_o:02d}.jpg"
            src_img = q_img_dir / fname
            if not src_img.exists():
                log(f"  [SKIP] Missing queued image: {src_img}")
                continue
            if not args.dry_run:
                shutil.copy2(src_img, dst_img_dir / fname)
            o["image"] = f"/drops/{today_str}/{fname}"
            o["date"] = today_str
            with concurrent.futures.ThreadPoolExecutor(max_workers=MAX_WORKERS) as ex:
                res_list = list(ex.map(lambda p: check_live_variant(p.get("url", "")), o.get("pieces", [])))
            for p, (ok, lp, vid, _) in zip(o.get("pieces", []), res_list):
                p["drop_date"] = today_str
                if ok and lp:
                    p["price"] = lp
                    if vid:
                        p["url"] = f"{base_url(p['url'])}?variant={vid}"
            o["total_price"] = sum(int(p.get("price") or 0) for p in o.get("pieces", []))
            verified_outfits.append(o)

        if len(verified_outfits) == DAILY_DROP_COUNT:
            q_group["outfits"] = verified_outfits
            q_group["outfit_count"] = len(verified_outfits)
            date_groups = [q_group] + [g for g in date_groups if g.get("date") != today_str]
            date_groups.sort(key=lambda g: g.get("date", ""), reverse=True)
            released_from_queue = True
            has_full_today = True
            if not args.dry_run:
                shutil.rmtree(q_img_dir, ignore_errors=True)
                q_meta_file.unlink(missing_ok=True)
            log(f"Step 1 done: RELEASED {len(verified_outfits)}/5 AI-model outfits from queue for {today_str}!")
        else:
            log(f"  [WARN] Queued drop for {today_str} incomplete ({len(verified_outfits)}/5) — falling through to cloud AI generator.")

    # STEP 2 & 3: Automated Cloud AI-Model Generation (Gemini 3.1 Lite optional -> Cloudflare flux-2-klein-4b ₹0 default)
    cloud_gen_failed = False
    cloud_gen_error = ""
    if not has_full_today:
        log(f"Step 1B: Curating 5 trending Gen Z outfits for {today_str} from verified INR catalog...")
        candidates = build_trending_genz_outfits(shards, date_groups, today_str, rng)
        if len(candidates) == DAILY_DROP_COUNT:
            rendered, status_msg = render_daily_outfits_cloud(candidates, today_str, dry_run=args.dry_run)
            if len(rendered) == DAILY_DROP_COUNT:
                dt = datetime.strptime(today_str, "%Y-%m-%d")
                new_group = {
                    "date": today_str,
                    "label": dt.strftime("%A · %d %B %Y").upper(),
                    "short_label": dt.strftime("%d %b").lstrip("0"),
                    "outfit_count": len(rendered),
                    "saree_count": sum(1 for o in rendered if o.get("has_saree")),
                    "outfits": rendered,
                }
                date_groups = [new_group] + [g for g in date_groups if g.get("date") != today_str]
                date_groups.sort(key=lambda g: g.get("date", ""), reverse=True)
                generated_via = status_msg
                log(f"Step 1B done: PUBLISHED 5/5 AI-model outfits for {today_str} via {status_msg}!")
            elif not args.dry_run:
                cloud_gen_failed = True
                cloud_gen_error = f"Cloud AI-model generation failed for {today_str}: {status_msg} (latest valid ai_model drop left live; zero grid collages generated)."
                print(f"::error::{cloud_gen_error}")
                summary_path = os.environ.get("GITHUB_STEP_SUMMARY", "").strip()
                if summary_path:
                    try:
                        with open(summary_path, "a", encoding="utf-8") as sf:
                            sf.write(f"### Auto-Drop Error ({today_str})\n- {cloud_gen_error}\n")
                    except Exception:
                        pass
            else:
                log(f"[DRY-RUN] Cloud generation skipped/validated ({status_msg}).")
        else:
            cloud_gen_failed = not args.dry_run
            cloud_gen_error = f"Could only assemble {len(candidates)}/5 verified cross-store Gen Z outfits for {today_str}."
            print(f"::error::{cloud_gen_error}")
    elif not released_from_queue:
        log(f"Step 1: {today_str} already has {len(today_group['outfits'])}/5 true ai_model outfits — preserving intact!")

    # Warn if <= 2 upcoming days remain in queue (informational)
    if QUEUE_META_DIR.exists():
        upcoming = sorted(
            f.stem for f in QUEUE_META_DIR.glob("*.json")
            if re.match(r"^\d{4}-\d{2}-\d{2}$", f.stem) and f.stem > today_str
        )
        log(f"Queue status: {len(upcoming)} upcoming day(s) staged -> {upcoming}")

    # Step 2: Fast rotating live link check (latest 7 days of drops + 50 catalog sample)
    recent_drop_urls = {
        base_url(p.get("url", ""))
        for g in date_groups[:7]
        for o in g.get("outfits", [])
        for p in o.get("pieces", [])
        if p.get("url")
    }
    all_cat_refs = [(cs, i, (it.get("items") or [{}])[0].get("url", "")) for cs, lst in shards.items() for i, it in enumerate(lst)]
    rotating_sample = rng.sample(all_cat_refs, min(ROTATING_VERIFY_COUNT, len(all_cat_refs)))
    verify_targets = list({u for _, _, u in rotating_sample if u} | {u for u in recent_drop_urls if u})
    dead_urls: set[str] = set()
    live_prices: dict[str, tuple[int, str]] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=MAX_WORKERS) as ex:
        fut_map = {ex.submit(check_live_variant, u): u for u in verify_targets}
        for fut in concurrent.futures.as_completed(fut_map):
            u = fut_map[fut]
            try:
                ok, lp, vid, _ = fut.result()
                bu = base_url(u)
                if not ok and bu not in recent_drop_urls:
                    dead_urls.add(bu)
                elif ok and lp and vid:
                    live_prices[bu] = (lp, vid)
            except Exception:
                pass

    pruned_dead = 0
    for cs in list(shards):
        kept = []
        for it in shards[cs]:
            bu = base_url((it.get("items") or [{}])[0].get("url", ""))
            if bu in dead_urls:
                pruned_dead += 1
                continue
            if bu in live_prices and len(it.get("items", [])) == 1:
                lp, vid = live_prices[bu]
                it["p"] = lp
                it["items"][0]["price"] = lp
                if vid:
                    it["items"][0]["url"] = f"{bu}?variant={vid}"
            kept.append(it)
        shards[cs] = kept
    log(f"Step 2 done: verified={len(verify_targets)} | pruned_dead={pruned_dead} | refreshed={len(live_prices)}")

    # Step 3: Fast category top-up (<= DAILY_MAX_ADD = 12 fresh items/day into the 7 closet shards)
    inr_cache: dict[str, bool] = {}
    added = added_w = added_i = 0
    sources = [s for s in cfg.get("sources", []) if dom_of(s.get("base_url", "")) not in WAF_SKIP_DOMAINS]
    rng.shuffle(sources)
    checked_src = 0
    for src in sources:
        if added >= DAILY_MAX_ADD or checked_src >= 12:
            break
        checked_src += 1
        burl = src["base_url"].rstrip("/")
        if not verify_store_inr(burl, inr_cache):
            continue
        gtype = src.get("gender_type", "MIXED_GENDER_STORE")
        if gtype == "MIXED_GENDER_STORE":
            cols = [c for c in (src.get("women_collections") or []) if not BAD_COL_RE.search(c.replace("-", " "))]
            if not cols:
                continue
            fp = f"/collections/{cols[0]}/products.json?limit=40"
            used_col = cols[0]
        else:
            fp = "/products.json?limit=40"
            used_col = "women-only-store"
        st, data = http_json(f"{burl}{fp}", timeout=HTTP_TIMEOUT)
        prods = (data or {}).get("products") or [] if st == 200 else []
        picked = 0
        for p in prods:
            if added >= DAILY_MAX_ADD or picked >= 2:
                break
            title, ptype, handle = str(p.get("title") or "").strip(), str(p.get("product_type") or "").strip(), str(p.get("handle") or "").strip()
            if not title or not handle:
                continue
            url = f"{burl}/products/{handle}"
            bpu = base_url(url)
            slug = f"drop-{src['prefix'].lower()}-{p.get('id')}"
            if bpu in seen_urls or bpu in blocked_set or bpu in cooldown_set or slug in seen_slugs:
                continue
            t_check = f"{title} {ptype} {handle.replace('-', ' ')}"
            if BLOCK_RE.search(t_check) or SKINNY_DATED_RE.search(t_check):
                continue
            if any(fp_pat.search(title.lower()) for fp_pat in fading_pats):
                continue
            if gtype == "MIXED_GENDER_STORE" and AMBIG_RE.search(f"{title} {ptype}"):
                if not WOMEN_PROOF_RE.search(f"{title} {ptype} {used_col.replace('-', ' ')}"):
                    continue
            cls = classify_7(title, ptype)
            if not cls or cls[0] not in shards or sub_counts[cls] >= TARGET_PER_SUB:
                continue
            if cls[0] == "western-wear" and INDIAN_ETHNIC_RE.search(t_check):
                continue
            if cls[0] == "indian-wear" and added_i >= max(1, (added_w + 1) // 3):
                continue
            if re.search(r"\bblouse\b", title.lower()):
                continue
            av = next((v for v in (p.get("variants") or []) if v.get("available") and 250 <= float(v.get("price") or 0) <= MAX_PRICE and not YOUTH_RE.search(str(v.get("title") or ""))), None)
            if not av or not p.get("images"):
                continue
            img = str(p["images"][0].get("src") or "")
            if not img.startswith("https://") or img.split("?")[0].lower() in seen_imgs:
                continue
            ok, lp, vid, _ = check_live_variant(url)
            if not ok or not lp:
                continue
            cs, ss = cls
            shards[cs].append({
                "slug": slug, "t": title, "b": [src["name"]], "p": lp,
                "c": cs, "sc": ss, "cl": cat_labels.get(cs, cs), "scl": sub_labels.get(ss, ss),
                "addedAt": now_ist.isoformat(), "img": cdn_width(img, 1000), "trendStage": "NOW", "fabric": "", "note": "",
                "items": [{"pin": "01", "name": title, "brand": src["name"], "variant": str(av.get("title") or "Standard"), "price": lp, "url": f"{url}?variant={vid}" if vid else url, "image": cdn_width(img, 1000)}],
            })
            seen_urls.add(bpu)
            seen_imgs.add(img.split("?")[0].lower())
            seen_slugs.add(slug)
            sub_counts[cls] += 1
            added += 1
            picked += 1
            if cs == "western-wear":
                added_w += 1
            elif cs == "indian-wear":
                added_i += 1
    log(f"Step 3 done: +{added} fresh items (W={added_w}, I={added_i})")

    # Rolling 30-day local-image cleanup (never delete queue/)
    if not args.dry_run and DROPS_DIR.exists():
        for sub_dir in DROPS_DIR.iterdir():
            if sub_dir.is_dir() and re.match(r"^\d{4}-\d{2}-\d{2}$", sub_dir.name) and sub_dir.name < min_keep:
                shutil.rmtree(sub_dir, ignore_errors=True)

    active_outfits = [o for g in date_groups for o in g.get("outfits", [])]
    drop_date_by_url = {base_url(p.get("url", "")): str(o.get("date") or today_str) for o in active_outfits for p in o.get("pieces", []) if p.get("url")}

    if not args.dry_run:
        # Auto-sync every released drop piece into its exact single category shard
        for o in active_outfits:
            ds = str(o.get("date") or today_str)
            for p in o.get("pieces", []):
                cs, ss = p.get("category", ""), p.get("subcategory", "")
                pu = str(p.get("url") or "")
                bu = base_url(pu)
                imk = str(p.get("image") or "").split("?")[0].lower()
                if cs not in shards or not bu or bu in seen_urls or (imk.startswith("https://") and imk in seen_imgs):
                    continue
                shards[cs].append({
                    "slug": str(p.get("id") or f"drop-{abs(hash(bu))}"), "t": str(p.get("title") or p.get("short_title") or ""),
                    "b": [str(p.get("brand") or "")], "p": int(p.get("price") or 0),
                    "c": cs, "sc": ss, "cl": cat_labels.get(cs, cs), "scl": sub_labels.get(ss, ss),
                    "addedAt": ds, "drop_date": ds, "img": cdn_width(str(p.get("image") or ""), 1000),
                    "trendStage": "NOW", "fabric": "", "note": "",
                    "items": [{"pin": "01", "name": str(p.get("title") or ""), "brand": str(p.get("brand") or ""),
                               "variant": str(p.get("variant") or "Standard"), "price": int(p.get("price") or 0),
                               "url": pu, "image": cdn_width(str(p.get("image") or ""), 1000)}],
                })
                seen_urls.add(bu)
                if imk.startswith("https://"):
                    seen_imgs.add(imk)

        drops_doc["date"] = date_groups[0]["date"] if date_groups else today_str
        drops_doc["generated_at"] = now_ist.isoformat()
        drops_doc["drops_by_date"] = date_groups
        drops_doc["outfits"] = date_groups[0]["outfits"] if date_groups else []
        drops_doc["total_outfits"] = len(active_outfits)
        drops_doc["weekly_saree_count"] = sum(1 for g in date_groups[:7] for o in g.get("outfits", []) if o.get("has_saree"))
        DROPS_FILE.write_text(json.dumps(drops_doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

        all_lite = []
        cat_counts: Counter[str] = Counter()
        sub_counts.clear()
        for cs, items in shards.items():
            (CAT_DIR / f"{cs}.json").write_text(json.dumps({"category": cs, "label": cat_labels.get(cs, cs), "items": items}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            cat_counts[cs] = len(items)
            for it in items:
                sub_counts[(cs, it["sc"])] += 1
                dd = it.get("drop_date") or drop_date_by_url.get(base_url(it["items"][0]["url"]) if it.get("items") else "")
                all_lite.append({
                    "id": it["slug"], "t": it["t"], "b": it["b"][0] if len(it["b"]) == 1 else " · ".join(it["b"][:2]),
                    "p": it["p"], "c": cs, "sc": it["sc"], "img": cdn_width(it["img"], 600),
                    "u": it["items"][0]["url"] if it.get("items") else "", "ts": "F" if it.get("trendStage") == "2027_FORECAST" else "N",
                    "rs": "V" if it.get("rating") else "U", "pc": len(it.get("items", [])),
                    **({"r": it["rating"]} if it.get("rating") else {}),
                    **({"dd": dd} if dd else {}),
                })
        LITE_FILE.write_text(json.dumps(all_lite, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        for c in idx.get("categories", []):
            if c["slug"] == "todays-drop":
                c["liveCount"] = len(active_outfits)
                continue
            c["liveCount"] = cat_counts.get(c["slug"], 0)
            for sc in c.get("subcategories", []):
                sc["liveCount"] = sub_counts.get((c["slug"], sc["slug"]), 0)
        idx["updatedAt"], idx["totalCount"], idx["categoryCounts"] = today_str, len(all_lite), dict(cat_counts)
        INDEX_FILE.write_text(json.dumps(idx, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    log(f"DONE in {time.monotonic()-T0:.1f}s | released_from_queue={released_from_queue} | generated_via={generated_via or 'none'} | +{added} items | pruned_dead={pruned_dead} | active_ai_model_days={len(date_groups)}")
    if cloud_gen_failed:
        log(f"EXITING NON-ZERO due to cloud generation error so GitHub Actions surfaces a red X: {cloud_gen_error}")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
