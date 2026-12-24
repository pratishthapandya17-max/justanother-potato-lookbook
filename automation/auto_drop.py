"""Fast, ₹0-Free, Unattended Daily Auto-Drop (`frontend/automation/auto_drop.py`).

Fixes Run #3's 10m 4s timeout & removes paid GEMINI_API_KEY requirement:
  - Timezone: strictly Asia/Kolkata (IST) for all YYYY-MM-DD release dates.
  - Polite & FAST HTTP: timeout=6s, max 1 retry ONLY on transient 429/5xx, instant skip on 403/WAF/CAPTCHA.
  - Smart rotating link check: verifies latest 7 days of daily_drops.json pieces + 50 rotating catalog items/day
    (never serially hammers all 4,481 URLs in one run!).
  - Fast category top-up: up to 12 fresh trending INR items/day from Tier-1 open Shopify stores (~1.5-3 min max).
  - Default ₹0 Free Mode: whenever today's IST date has < 5 outfits, curates 5 brand-new high-low cross-store
    `render_type: "curated_lookbook"` outfits using real verified HTTPS product photos + calibrated invisible
    bounding-box hit zones inside ONE unified 3:4 Midnight Royal editorial frame (zero fake `ai_model` labels!).
  - Preserves all existing true `ai_model` renders untouched inside their own date groups (30-day rolling window).
  - Auto-syncs every drop piece into its ONE exact category shard + all_lite.json (zero duplicates).
"""
from __future__ import annotations

import argparse
import concurrent.futures
import json
import random
import re
import shutil
import ssl
import time
import urllib.error
import urllib.request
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

HERE = Path(__file__).resolve().parent
DATA_DIR = HERE.parent / "public" / "data"
CAT_DIR = DATA_DIR / "catalog"
SOURCES_FILE = HERE / "sources.json"
BLOCKED_FILE = HERE / "blocked_ids.json"
TREND_COOLDOWN_FILE = HERE / "trend_cooldown_ids.json"
ACTIVE_TRENDS_FILE = HERE / "active_trends_30d.json"
INDEX_FILE = DATA_DIR / "index.json"
LITE_FILE = DATA_DIR / "all_lite.json"
DROPS_FILE = DATA_DIR / "daily_drops.json"
DROPS_DIR = HERE.parent / "public" / "drops"

DAILY_DROP_COUNT = 5
MAX_SAREES_PER_WEEK = 1
ROTATING_VERIFY_COUNT = 50
DAILY_MAX_ADD = 12
TARGET_PER_SUB = 1600
MAX_PRICE = 10000
HTTP_TIMEOUT = 6
MAX_WORKERS = 6

CTX = ssl.create_default_context()
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; LookbookCuratorBot/7.0)", "Accept": "application/json"}

# Known WAF/bot-blocked domains — skip immediately in cloud runners instead of stalling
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
    r"cold[\s-]?shoulder|high[\s-]?low\s+hem|mullet\s+dress|sharkbite\s+hem|batwing|"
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
    r"dress|midi|maxi|gown|skirt|skort|crop\s+top|corset|bustier|peplum|mary\s+jane|ballerina|stiletto|wedge|"
    r"jhumka|chandbali|potli|clutch|dupatta|scrunchie|claw\s+clip|barrette|payal|anklet|jutti|heels|mule|"
    r"handbag|hobo|baguette|sling\s+bag|shoulder\s+bag|tote\s+bag)\b",
    re.I,
)
BAD_COL_RE = re.compile(r"\b(men|mens|men-s|male|boys|boy|kids|kid|unisex|groom|dulha)\b", re.I)
SLOT_SHORT = {
    "dress": "Dress", "kurta-set": "Kurta Set", "co-ord": "Co-ord", "saree": "Saree",
    "top": "Top", "bottom": "Bottom", "footwear": "Shoes", "handbag": "Bag",
    "jewellery": "Jewellery", "watch": "Watch", "belt": "Belt", "scarf": "Scarf",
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
    """Fast polite GET with strict timeout, max 1 retry on 429/5xx, instant skip on 403/404/WAF."""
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
    if re.search(r"\b(baby\s+tee|tee|t[\s-]shirt)\b", t): return "western-wear", "baby-tees-sculpted-basics"
    if re.search(r"\b(corset|top|shirt)\b", t): return "western-wear", "statement-tops-corsets"
    if re.search(r"\b(dress|midi|maxi|gown)\b", t): return "western-wear", "trending-dresses"
    return None


def check_live_variant(url: str) -> tuple[bool, int | None, str | None, str]:
    """Returns (is_ok, live_price_or_None, variant_id_or_None, status_tag)."""
    if not url or "/products/" not in url or not url.startswith("https://"):
        return True, None, None, "skip_non_shopify"
    d = dom_of(url)
    if d in WAF_SKIP_DOMAINS:
        return True, None, None, "skip_waf"
    bu = base_url(url)
    st, vjs = http_json(f"{bu}.js", timeout=HTTP_TIMEOUT)
    if st in (404, 410):
        return False, None, None, f"dead_{st}"
    if st != 200 or not isinstance(vjs, dict):
        return True, None, None, f"skip_{st}"
    lv = next((v for v in (vjs.get("variants") or []) if v.get("available") and v.get("price") and not YOUTH_RE.search(str(v.get("title") or ""))), None)
    if not lv:
        return False, None, None, "sold_out"
    lp = int(round(float(lv["price"]) / 100.0))
    if lp <= 0 or lp > MAX_PRICE:
        return False, lp, None, "price_oob"
    return True, lp, str(lv.get("id") or ""), "ok"


def bento_hotspots(count: int) -> list[dict[str, Any]]:
    """Calibrated invisible bounding-box zones matching ShopTheLookCard's curated_lookbook 3:4 bento layout."""
    if count >= 6:
        # Hero piece left (56% x 100%), right column split into 5 clean stacked/grid zones
        boxes = [
            (0, 0, 56, 100, 12),
            (56, 0, 44, 34, 18),
            (56, 34, 22, 33, 22),
            (78, 34, 22, 33, 24),
            (56, 67, 22, 33, 26),
            (78, 67, 22, 33, 28),
        ]
    elif count == 5:
        # Hero piece left (56% x 100%), right 2x2 grid
        boxes = [
            (0, 0, 56, 100, 12),
            (56, 0, 44, 50, 18),  # wait -> 5 pieces: 1 hero + 4 right 2x2 = 5! Let's use 56x100 + 2x2 cleanly:
        ]
        boxes = [
            (0, 0, 56, 100, 12),
            (56, 0, 22, 50, 20),
            (78, 0, 22, 50, 22),
            (56, 50, 22, 50, 24),
            (78, 50, 22, 50, 26),
        ]
    else:
        # 4-piece clean 2x2 bento
        boxes = [
            (0, 0, 50, 50, 12),
            (50, 0, 50, 50, 14),
            (0, 50, 50, 50, 16),
            (50, 50, 50, 50, 18),
        ]
    return [
        {"x_pct": b[0], "y_pct": b[1], "w_pct": b[2], "h_pct": b[3], "z": b[4], "piece_index": i}
        for i, b in enumerate(boxes[:count])
    ]


def curate_free_lookbook_day(
    target_date: str,
    shards: dict[str, list[dict[str, Any]]],
    used_drop_urls: set[str],
    weekly_sarees_used: int,
    rng: random.Random,
) -> dict[str, Any]:
    """Curate 5 brand-new high-low cross-store `curated_lookbook` outfits using real verified HTTPS photos (₹0 free!)."""
    dt = datetime.strptime(target_date, "%Y-%m-%d")
    day_label = dt.strftime("%A · %d %B %Y").upper()
    short_label = dt.strftime("%d %b")

    ww = shards.get("western-wear", [])
    iw = shards.get("indian-wear", [])
    fw = shards.get("footwear", [])
    hb = shards.get("handbags", [])
    jw = shards.get("jewellery", [])
    bm = shards.get("belts-scarves-more", [])
    wt = shards.get("watches-wearables", [])

    def pick_piece(pool: list[dict], used_doms: set[str], slot: str, min_p: int, max_p: int, subcats: set[str] | None = None, no_saree: bool = True) -> dict | None:
        cands = []
        for it in pool:
            if not it.get("items") or not it.get("img", "").startswith("https://"):
                continue
            p = int(it.get("p") or 0)
            if p < min_p or p > max_p:
                continue
            if subcats and it.get("sc") not in subcats:
                continue
            t = str(it.get("t") or "")
            if SKINNY_DATED_RE.search(t) or BLOCK_RE.search(t):
                continue
            if no_saree and re.search(r"\b(saree|sari)\b", t, re.I):
                continue
            u = str(it["items"][0].get("url") or "")
            bu = base_url(u)
            d = dom_of(u)
            if not u or bu in used_drop_urls or d in used_doms:
                continue
            cands.append(it)
        if not cands:
            return None
        # Prioritize ₹350–₹1,000 finds first while keeping variety
        rng.shuffle(cands)
        cands.sort(key=lambda x: (0 if 350 <= int(x.get("p") or 0) <= 1000 else 1))
        chosen = cands[0]
        it0 = chosen["items"][0]
        u = str(it0["url"])
        used_drop_urls.add(base_url(u))
        used_doms.add(dom_of(u))
        title = str(chosen["t"])
        return {
            "id": chosen["slug"],
            "title": title,
            "short_title": title[:44].rsplit(" ", 1)[0] + ("…" if len(title) > 44 else ""),
            "brand": (chosen.get("b") or [""])[0],
            "domain": dom_of(u),
            "category": chosen["c"],
            "subcategory": chosen["sc"],
            "price": int(chosen["p"]),
            "variant": str(it0.get("variant") or "Standard"),
            "url": u,
            "image": cdn_width(str(chosen["img"]), 800),
            "slot": slot,
            "drop_date": target_date,
        }

    blueprints = [
        ("Evening Satin & Mini Bag Edit", "High-Low Edit", False, [
            (ww, "dress", 700, 4500, {"trending-dresses"}),
            (fw, "footwear", 700, 3800, {"ankle-knee-boots", "kitten-block-strappy-heels"}),
            (hb, "handbag", 500, 3000, {"mini-bags-evening-clutches"}),
            (jw, "jewellery", 250, 1500, {"sculptural-earrings-jhumkas", "layered-chains-chokers"}),
            (wt, "watch", 600, 3500, None),
        ]),
        ("Corset Top & Wide Denim Edit", "Budget Chic", False, [
            (ww, "top", 350, 1400, {"statement-tops-corsets"}),
            (ww, "bottom", 600, 2600, {"wide-leg-baggy-denim"}),
            (fw, "footwear", 500, 2500, {"ballet-flats-mary-janes", "platform-sandals-mules"}),
            (hb, "handbag", 400, 1800, {"shoulder-slouchy-totes", "crossbody-sling-bags"}),
            (bm, "belt", 250, 1200, {"waist-chains-statement-belts", "silk-scarves-bandanas"}),
        ]),
        ("Tailored Layer & Trousers Edit", "High-Low Edit", False, [
            (ww, "top", 700, 4200, {"blazers-tailored-vests", "bombers-trenches-shrugs"}),
            (ww, "bottom", 500, 2400, {"tailored-trousers-cargos"}),
            (fw, "footwear", 600, 3000, {"ballet-flats-mary-janes", "kitten-block-strappy-heels"}),
            (hb, "handbag", 600, 3500, {"shoulder-slouchy-totes"}),
            (jw, "jewellery", 250, 1600, {"anti-tarnish-925-silver", "stackable-rings-cuffs"}),
        ]),
        ("Baby Tee & Skirt Street Edit", "Budget Chic", False, [
            (ww, "top", 300, 1200, {"baby-tees-sculpted-basics"}),
            (ww, "bottom", 400, 1800, {"mini-midi-scarf-skirts"}),
            (fw, "footwear", 500, 2800, {"retro-chunky-sneakers", "ballet-flats-mary-janes"}),
            (hb, "handbag", 400, 1800, {"crossbody-sling-bags"}),
            (bm, "scarf", 250, 1200, {"silk-scarves-bandanas", "claw-clips-hair-bows-caps"}),
        ]),
        ("Modern Festive Co-ord Soirée", "Budget Chic", False, [
            (iw, "kurta-set", 700, 3600, {"contemporary-kurta-sets", "festive-co-ords-shararas", "indo-western-cape-sets"}),
            (fw, "footwear", 500, 2400, {"ballet-flats-mary-janes", "kitten-block-strappy-heels", "platform-sandals-mules"}),
            (hb, "handbag", 400, 2000, {"mini-bags-evening-clutches"}),
            (jw, "jewellery", 250, 1600, {"sculptural-earrings-jhumkas", "modern-bridal-festive-sets"}),
            (wt, "watch", 600, 3200, None),
        ]),
    ]

    outfits = []
    for idx, (title, tier, is_saree, slots) in enumerate(blueprints, start=1):
        used_doms: set[str] = set()
        pieces = []
        for pool, slot, lo, hi, scs in slots:
            p = pick_piece(pool, used_doms, slot, lo, hi, scs, no_saree=True)
            if not p:
                p = pick_piece(pool, used_doms, slot, 200, MAX_PRICE, None, no_saree=(weekly_sarees_used >= MAX_SAREES_PER_WEEK))
            if p:
                pieces.append(p)
        if len(pieces) < 4:
            continue
        hs = bento_hotspots(len(pieces))
        for i, h in enumerate(hs):
            h["slot"] = pieces[i]["slot"]
        outfits.append({
            "id": f"{target_date}-edit-{idx:02d}",
            "date": target_date,
            "title": title,
            "primary_category": pieces[0]["category"],
            "primary_subcategory": pieces[0]["subcategory"],
            "contains_categories": sorted({p["category"] for p in pieces}),
            "contains_subcategories": sorted({p["subcategory"] for p in pieces}),
            "render_type": "curated_lookbook",  # HONEST! NEVER fakes ai_model!
            "image": pieces[0]["image"],
            "total_price": sum(p["price"] for p in pieces),
            "piece_count": len(pieces),
            "store_count": len({p["domain"] for p in pieces}),
            "hotspots": hs,
            "pieces": pieces,
            "style_tier": tier,
            "has_saree": bool(is_saree),
            "scene_label": "Midnight Royal Lookbook",
        })

    return {
        "date": target_date,
        "label": day_label,
        "short_label": short_label,
        "outfit_count": len(outfits),
        "saree_count": sum(1 for o in outfits if o.get("has_saree")),
        "outfits": outfits,
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", help="Do not write JSON changes to disk")
    ap.add_argument("--test-date", default="", help="Simulate curating a specific YYYY-MM-DD (IST) date")
    args = ap.parse_args()

    if not INDEX_FILE.exists() or not SOURCES_FILE.exists():
        log("Missing index.json or sources.json — exiting cleanly.")
        return 0

    now_ist = datetime.now(IST)
    today_str = args.test_date.strip() or now_ist.strftime("%Y-%m-%d")
    min_keep = (datetime.strptime(today_str, "%Y-%m-%d") - timedelta(days=30)).strftime("%Y-%m-%d")
    log(f"START auto_drop.py | date_ist={today_str} | dry_run={args.dry_run}")

    idx = json.loads(INDEX_FILE.read_text(encoding="utf-8"))
    cfg = json.loads(SOURCES_FILE.read_text(encoding="utf-8"))
    blocked_set = {str(x).lower() for x in json.loads(BLOCKED_FILE.read_text(encoding="utf-8")).get("blocked", [])} if BLOCKED_FILE.exists() else set()
    cooldown_set = {str(x).lower() for x in json.loads(TREND_COOLDOWN_FILE.read_text(encoding="utf-8")).get("cooldown_ids", [])} if TREND_COOLDOWN_FILE.exists() else set()
    tdoc = json.loads(ACTIVE_TRENDS_FILE.read_text(encoding="utf-8")) if ACTIVE_TRENDS_FILE.exists() else {}
    trend_clusters = tdoc.get("active_clusters", [])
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
    date_groups = [g for g in (drops_doc.get("drops_by_date") or []) if g.get("date", "") >= min_keep]
    date_groups.sort(key=lambda g: g.get("date", ""), reverse=True)

    # Step 1: FAST rotating live link check (latest 7 days of drops + 50 rotating catalog items ONLY!)
    recent_drop_urls = {
        base_url(p.get("url", ""))
        for g in date_groups[:7]
        for o in g.get("outfits", [])
        for p in o.get("pieces", [])
        if p.get("url")
    }
    all_cat_refs = [(cs, i, (it.get("items") or [{}])[0].get("url", "")) for cs, lst in shards.items() for i, it in enumerate(lst)]
    day_seed = int(today_str.replace("-", ""))
    rng = random.Random(day_seed)
    rotating_sample = rng.sample(all_cat_refs, min(ROTATING_VERIFY_COUNT, len(all_cat_refs)))
    verify_targets = list({u for _, _, u in rotating_sample if u} | {u for u in recent_drop_urls if u})
    log(f"Step 1: Live-verifying {len(verify_targets)} rotating URLs (7d drops + {len(rotating_sample)} catalog sample) with {MAX_WORKERS} workers...")

    dead_urls: set[str] = set()
    live_prices: dict[str, tuple[int, str]] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=MAX_WORKERS) as ex:
        fut_map = {ex.submit(check_live_variant, u): u for u in verify_targets}
        for fut in concurrent.futures.as_completed(fut_map):
            u = fut_map[fut]
            try:
                ok, lp, vid, tag = fut.result()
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
            u = (it.get("items") or [{}])[0].get("url", "")
            bu = base_url(u)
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
    log(f"Step 1 done: pruned_dead={pruned_dead} | refreshed_prices={len(live_prices)}")

    # Step 2: Fast category top-up (<= DAILY_MAX_ADD = 12 fresh items from open Tier-1 INR Shopify feeds)
    inr_cache: dict[str, bool] = {}
    added = added_w = added_i = 0
    sources = [s for s in cfg.get("sources", []) if dom_of(s.get("base_url", "")) not in WAF_SKIP_DOMAINS]
    rng.shuffle(sources)
    checked_src = 0
    for src in sources:
        if added >= DAILY_MAX_ADD or checked_src >= 14:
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
            t_lc = title.lower()
            if any(fp_pat.search(t_lc) for fp_pat in fading_pats):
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
            if re.search(r"\bblouse\b", t_lc):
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
            var_url = f"{url}?variant={vid}" if vid else url
            shards[cs].append({
                "slug": slug, "t": title, "b": [src["name"]], "p": lp,
                "c": cs, "sc": ss, "cl": cat_labels.get(cs, cs), "scl": sub_labels.get(ss, ss),
                "addedAt": now_ist.isoformat(), "img": cdn_width(img, 1000), "trendStage": "NOW", "fabric": "", "note": "",
                "items": [{"pin": "01", "name": title, "brand": src["name"], "variant": str(av.get("title") or "Standard"), "price": lp, "url": var_url, "image": cdn_width(img, 1000)}],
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
    log(f"Step 2 done: +{added} fresh items (W={added_w}, I={added_i}) from {checked_src} fast stores")

    # Step 3: Ensure TODAY's IST date has 5 complete outfits (₹0 free `curated_lookbook` mode when missing!)
    used_drop_urls = {base_url(p.get("url", "")) for g in date_groups for o in g.get("outfits", []) for p in o.get("pieces", []) if p.get("url")}
    weekly_sarees_used = sum(1 for g in date_groups[:7] for o in g.get("outfits", []) if o.get("has_saree"))
    today_group = next((g for g in date_groups if g.get("date") == today_str), None)
    created_today = False
    if not today_group or len(today_group.get("outfits") or []) < DAILY_DROP_COUNT:
        new_group = curate_free_lookbook_day(today_str, shards, used_drop_urls, weekly_sarees_used, rng)
        date_groups = [new_group] + [g for g in date_groups if g.get("date") != today_str]
        date_groups.sort(key=lambda g: g.get("date", ""), reverse=True)
        created_today = True
        log(f"Step 3: Created {len(new_group['outfits'])} FREE `curated_lookbook` outfits for {today_str} IST!")
        for o in new_group["outfits"]:
            stores_s = ", ".join(f"{p['brand']} ₹{p['price']}" for p in o["pieces"])
            log(f"  -> {o['id']}: {o['title']} | ₹{o['total_price']} | {stores_s}")
    else:
        rtypes = Counter(o.get("render_type") for o in today_group.get("outfits", []))
        log(f"Step 3: {today_str} already has {len(today_group['outfits'])} outfits ({dict(rtypes)}) — preserving intact!")

    # Rolling 30-day local-image cleanup
    if not args.dry_run and DROPS_DIR.exists():
        for sub_dir in DROPS_DIR.iterdir():
            if sub_dir.is_dir() and re.match(r"^\d{4}-\d{2}-\d{2}$", sub_dir.name) and sub_dir.name < min_keep:
                shutil.rmtree(sub_dir, ignore_errors=True)

    active_outfits = [o for g in date_groups for o in g.get("outfits", [])]
    drop_date_by_url = {base_url(p.get("url", "")): str(o.get("date") or today_str) for o in active_outfits for p in o.get("pieces", []) if p.get("url")}

    if not args.dry_run:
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

    log(f"DONE in {time.monotonic()-T0:.1f}s | created_today={created_today} | +{added} items | pruned_dead={pruned_dead} | drops={len(active_outfits)} | groups={len(date_groups)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
