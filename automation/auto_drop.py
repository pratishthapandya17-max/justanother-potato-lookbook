"""Trend-Only Unattended Daily Auto-Drop — Strict INR-Only, Women's-Only, Accessories-First.

Hard Safeguards (GitHub Actions US-IP safe!):
  1. Verifies https://<store>/meta.json["currency"] == "INR" FIRST before touching any store.
  2. Respects gender_type: MIXED_GENDER_STORE ONLY pulls explicit women_collections handles!
  3. Checks permanent frontend/automation/blocked_ids.json (male, male-model, non-INR, non-fashion).
  4. Strict word-boundary male/boy/unisex/kids blocklist + positive women's proof on ambiguous items.
  5. Accessories-First classification (ZERO_ACCESSORY_IN_CLOTHING).
  6. Live /products/<handle>.js variant binding (?variant=<id>, paise / 100).
"""
from __future__ import annotations

import json
import re
import ssl
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

HERE = Path(__file__).resolve().parent
DATA_DIR = HERE.parent / "public" / "data"
CAT_DIR = DATA_DIR / "catalog"
SOURCES_FILE = HERE / "sources.json"
BLOCKED_FILE = HERE / "blocked_ids.json"
INDEX_FILE = DATA_DIR / "index.json"
LITE_FILE = DATA_DIR / "all_lite.json"
TARGET_PER_SUB = 70
DAILY_MAX_ADD = 80
MAX_PRICE = 10000
FRESH_DAYS = 14
CTX = ssl.create_default_context()
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; LookbookCuratorBot/5.0)", "Accept": "application/json"}

BLOCK_RE = re.compile(
    r"\b(makeup|lipstick|lip\s+gloss|lip\s+tint|lip\s+balm|blush\b|foundation|concealer|kajal|mascara|eyeliner|eyeshadow|"
    r"skincare|serum|moisturizer|moisturiser|sunscreen|face\s+wash|cleanser|toner|body\s+lotion|body\s+wash|perfume|fragrance|"
    r"eau\s+de|body\s+mist|attar|nail\s+polish|loungewear|nightsuit|night\s+suit|nightwear|pyjama|pajama|sleepwear|nightdress|"
    r"nighty|robe\b|bra\b|bralette|briefs?\b|panty|panties|thong|shapewear|petticoat|camisole|thermal|innerwear|babydoll|lingerie|"
    r"unstitched|dress\s+material|salwar\b|churidar|patiala|reading\s+glass|reading\s+frame|optical\s+frame|temple\s+jewell|"
    r"utility\s+belt|oral\s+care|toothbrush|lunch\s+bag|table\s+runner|floor\s+runner|bottle\s+sling|"
    r"men|men's|mens|male|man|him|his|guy|boy|boys|groom|dulha|kurta\s+pajama|nehru|sherwani|bandhgala|pathani|dhoti|"
    r"boxers?|trunks?|menswear|father|brother|husband|boyfriend|dad|bhai|for\s+him|unisex|"
    r"kids|kid's|child|children|toddler|infant|baby\b|junior|girls'?|spidey|santa\b|christmas|gift\s*card|backless|plunging|"
    r"costume|cosplay|halloween|superhero|spider[\s-]?man|batman|avengers|marvel|naruto|anime|cartoon)\b",
    re.I,
)
YOUTH_RE = re.compile(r"\b(\d{1,2}\s*-\s*\d{1,2}\s*y|\d{1,2}\s*yrs?|\d{1,2}\s*years?)\b", re.I)
AMBIG_RE = re.compile(
    r"\b(kurta|jeans|denim|shirt|tee|t[\s-]?shirt|hoodie|sweatshirt|jacket|trouser|cargo|jogger|sweater|knit|blazer|"
    r"shorts|co[\s-]?ord|sneaker|loafer|boot|slide|sandal|watch|sunglass|cap|backpack|wallet|belt|chain|ring|bracelet)\b",
    re.I,
)
WOMEN_PROOF_RE = re.compile(
    r"\b(women|women's|womens|woman|ladies|female|for\s+her|kurti|anarkali|sharara|gharara|lehenga|saree|sari|palazzo|"
    r"dress|midi|maxi|gown|skirt|skort|blouse|crop\s+top|corset|bustier|peplum|mary\s+jane|ballerina|stiletto|wedge|"
    r"jhumka|chandbali|potli|clutch|dupatta|maternity|nursing|scrunchie|claw\s+clip|barrette|payal|anklet|jutti|heels|mule|"
    r"handbag|hobo|baguette|sling\s+bag|shoulder\s+bag|tote\s+bag)\b",
    re.I,
)
BAD_COL_RE = re.compile(r"\b(men|mens|men-s|male|boys|boy|kids|kid|unisex|groom|dulha)\b", re.I)


def cdn_width(url: str, w: int) -> str:
    if not url or not url.startswith("https://cdn.shopify.com/"):
        return url
    sep = "&" if "?" in url else "?"
    return re.sub(r"width=\d+", f"width={w}", url) if "width=" in url else f"{url}{sep}width={w}"


def base_url(u: str) -> str:
    return (u or "").split("?")[0].rstrip("/").lower()


def verify_store_inr(base: str) -> bool:
    """Hard GitHub Actions US-IP safeguard: ONLY accept verified INR."""
    try:
        req = urllib.request.Request(f"{base.rstrip('/')}/meta.json", headers=HEADERS)
        with urllib.request.urlopen(req, timeout=8, context=CTX) as r:
            body = r.read(100_000).decode("utf-8", errors="replace")
            if body.lstrip().startswith("{"):
                return str(json.loads(body).get("currency") or "").strip().upper() == "INR"
    except Exception:
        return False
    return False


def classify(title: str, ptype: str, dc: str, dsc: str) -> tuple[str, str]:
    t = f" {title} {ptype} ".lower()
    if re.search(r"\b(sunglass|eyewear|cat[\s-]eye|aviator|wayfarer|oval\s+glass)\b", t): return "style-add-ons", "y2k-statement-sunglasses"
    if re.search(r"\b(watch|timepiece|analog)\b", t) and "strap" not in t and "smartwatch" not in t: return "style-add-ons", "vintage-dainty-watches"
    if re.search(r"\b(waist\s*chain|belly\s*chain|kamarbandh|belt\b)\b", t) and not re.search(r"\b(trench|coat|dress|pant|trouser|skirt|blazer|jacket|saree|sari|shirt|top|jeans|shorts|jumpsuit|kurta|set)\b", t): return "style-add-ons", "waist-chains-statement-belts"
    if re.search(r"\b(claw\s+clip|hair\s+clip|scrunchie|headband|barrette|scarf|scarves|cap\b|bucket\s+hat|beret|beanie)\b", t) and not re.search(r"\b(scarf\s+skirt|cap\s+sleeve|scarf\s+top|scarf\s+neck|with\s+scarf|dress|top\b|shirt|blouse)\b", t): return "style-add-ons", "claw-clips-silk-scarves-caps"
    if re.search(r"\b(925\s*silver|sterling|anti[\s-]tarnish)\b", t) and re.search(r"\b(ring|earring|necklace|pendant|bracelet|bangle|hoop|cuff)\b", t): return "viral-jewels", "anti-tarnish-925-silver"
    if re.search(r"\b(bridal\s+set|kundan\s+set|choker\s+set|jewellery\s+set|jewelry\s+set)\b", t): return "viral-jewels", "modern-bridal-festive-sets"
    if re.search(r"\b(jhumka|earring|hoop|chandbali|dangler)\b", t): return "viral-jewels", "sculptural-earrings-jhumkas"
    if re.search(r"\b(necklace|choker|pendant|layered\s+chain)\b", t): return "viral-jewels", "layered-chains-chokers"
    if re.search(r"\b(ring\b|rings\b|cuff\b|bracelet|bangle|kada|anklet|payal)\b", t) and not re.search(r"\b(dress|top|shirt|jeans|watch|sleeve)\b", t): return "viral-jewels", "stackable-rings-cuffs"
    if "backpack" in t: return "it-bags-travel", "sleek-backpacks"
    if re.search(r"\b(trolley|luggage|pouch|wallet|card\s*holder)\b", t): return "it-bags-travel", "chic-pouches-cabin-trolleys"
    if re.search(r"\b(micro\s+bag|mini\s+bag|clutch|potli|sling|crossbody|baguette)\b", t): return "it-bags-travel", "micro-bags-evening-clutches"
    if re.search(r"\b(tote|handbag|satchel|shoulder\s+bag|slouchy|hobo)\b", t): return "it-bags-travel", "shoulder-slouchy-totes"
    is_garment = bool(re.search(r"\b(saree|sari|kurta|suit|dress|midi|maxi|gown|jeans|jean|pant|trouser|palazzo|skirt|top\b|shirt|zip\s+neck|jacket|stole|shawl|table\s+runner|floor\s+runner)\b", t))
    if not is_garment:
        if re.search(r"\b(boot|boots|chelsea)\b", t): return "it-shoes", "ankle-knee-boots"
        if re.search(r"\b(heel|heels|wedge|stiletto|kitten|pump)\b", t): return "it-shoes", "kitten-block-strappy-heels"
        if re.search(r"\b(sneaker|sneakers|runner|chunky|retro\s+shoe)\b", t): return "it-shoes", "retro-chunky-sneakers"
        if re.search(r"\b(ballet|ballerina|mary\s+jane|loafer|flat\b|flats\b|jutti)\b", t): return "it-shoes", "ballet-flats-mary-janes"
        if re.search(r"\b(platform|sandal|sandals|mule|mules|slide|slides)\b", t): return "it-shoes", "platform-sandals-mules"
    if re.search(r"\b(maternity|nursing|feeding)\b", t): return "every-body", "modern-maternity-edits"
    if re.search(r"\b(plus[\s-]size|curve)\b", t): return "every-body", "curve-plus-trends"
    if re.search(r"\b(petite|tall\s+(?:cut|fit|length))\b", t): return "every-body", "petite-tall-tailoring"
    if re.search(r"\b(swimsuit|swimwear|cover[\s-]up|sarong)\b", t): return "studio-athleisure", "modest-resort-swimwear"
    if re.search(r"\b(tennis|zip\s+jacket|half[\s-]zip|quarter[\s-]zip)\b", t): return "studio-athleisure", "zip-jackets-tennis-layers"
    if re.search(r"\b(jogger|flared?\s+pant|yoga\s+pant|track\s+pant)\b", t): return "studio-athleisure", "flared-yoga-cargo-joggers"
    if re.search(r"\b(pilates|gym|workout|active)\b", t): return "studio-athleisure", "sculpted-gym-pilates-sets"
    if re.search(r"\b(pre[\s-]draped|concept\s+saree|saree|sari)\b", t): return "modern-desi", "pre-draped-concept-sarees"
    if re.search(r"\b(lehenga|corset\s+lehenga)\b", t): return "modern-desi", "modern-lehengas-corset-sets"
    if re.search(r"\b(indo[\s-]western|cape\s+set|dhoti\s+set|kaftan\s+set)\b", t): return "modern-desi", "indo-western-cape-sets"
    if re.search(r"\b(sharara|festive\s+co[\s-]ord)\b", t): return "modern-desi", "festive-co-ords-shararas"
    if re.search(r"\b(dupatta|ethnic\s+jacket)\b", t): return "modern-desi", "statement-dupattas-ethnic-jackets"
    if re.search(r"\b(kurta\s+set|suit\s+set|anarkali|kurta|kurti)\b", t): return "modern-desi", "contemporary-kurta-sets"
    if re.search(r"\b(blazer|waistcoat|vest)\b", t): return "everyday-runway", "blazers-tailored-vests"
    if re.search(r"\b(bomber|trench|coat|jacket|shrug)\b", t): return "everyday-runway", "bombers-trenches-shrugs"
    if re.search(r"\b(co[\s-]ord|coord)\b", t): return "everyday-runway", "matching-co-ord-sets"
    if re.search(r"\b(jeans|denim)\b", t): return "everyday-runway", "wide-leg-baggy-denim"
    if re.search(r"\b(trouser|cargo|pant|palazzo)\b", t): return "everyday-runway", "tailored-trousers-cargos"
    if re.search(r"\b(skirt|skort|shorts)\b", t): return "everyday-runway", "mini-midi-scarf-skirts"
    if re.search(r"\b(baby\s+tee|tee|t[\s-]shirt)\b", t): return "everyday-runway", "baby-tees-sculpted-basics"
    if re.search(r"\b(corset|top|shirt|blouse)\b", t): return "everyday-runway", "statement-tops-corsets"
    if re.search(r"\b(dress|midi|maxi|gown)\b", t): return "everyday-runway", "trending-dresses"
    return dc, dsc


def main() -> int:
    if not INDEX_FILE.exists() or not SOURCES_FILE.exists():
        return 0
    idx = json.loads(INDEX_FILE.read_text(encoding="utf-8"))
    cfg = json.loads(SOURCES_FILE.read_text(encoding="utf-8"))
    blocked_set = set()
    if BLOCKED_FILE.exists():
        bdoc = json.loads(BLOCKED_FILE.read_text(encoding="utf-8"))
        blocked_set = {str(x).lower() for x in bdoc.get("blocked", [])}

    now_dt = datetime.now(timezone.utc)
    today_str = now_dt.strftime("%Y-%m-%d")
    cat_labels = {g["slug"]: g["category"] for col in idx.get("megaMenu", []) for g in col.get("groups", [])}
    sub_labels = {sc["slug"]: sc["label"] for col in idx.get("megaMenu", []) for g in col.get("groups", []) for sc in g.get("subcategories", [])}
    shards: dict[str, list[dict[str, Any]]] = {}
    seen_urls, seen_imgs, seen_slugs = set(), set(), set()
    sub_counts: Counter[tuple[str, str]] = Counter()

    for cs in cat_labels:
        sf = CAT_DIR / f"{cs}.json"
        items = json.loads(sf.read_text(encoding="utf-8")).get("items", []) if sf.exists() else []
        shards[cs] = items
        for it in items:
            seen_slugs.add(it["slug"])
            im = (it.get("img") or "").split("?")[0].lower()
            if im.startswith("https://"):
                seen_imgs.add(im)
            for s in it.get("items", []):
                if s.get("url"):
                    seen_urls.add(base_url(s["url"]))

    # 14-day Fresh Drops graduation
    graduated = 0
    keep_fresh = []
    for it in shards.get("fresh-drops", []):
        added_at = it.get("addedAt") or ""
        moved = False
        if added_at:
            try:
                dt = datetime.fromisoformat(added_at.replace("Z", "+00:00"))
                if dt.tzinfo is None:
                    dt = dt.replace(tzinfo=timezone.utc)
                if (now_dt - dt).days >= FRESH_DAYS:
                    pc, ps = it.get("permC", "everyday-runway"), it.get("permSC", "trending-dresses")
                    if pc in shards and pc != "fresh-drops":
                        it["c"], it["sc"], it["cl"], it["scl"] = pc, ps, cat_labels.get(pc, pc), sub_labels.get(ps, ps)
                        shards[pc].append(it)
                        graduated += 1
                        moved = True
            except ValueError:
                pass
        if not moved:
            keep_fresh.append(it)
    shards["fresh-drops"] = keep_fresh
    for cs, items in shards.items():
        for it in items:
            sub_counts[(cs, it["sc"])] += 1

    added = 0
    skipped_non_inr = 0
    for src in cfg.get("sources", []):
        if added >= DAILY_MAX_ADD:
            break
        burl = src["base_url"].rstrip("/")
        if not verify_store_inr(burl):
            skipped_non_inr += 1
            continue
        gtype = src.get("gender_type", "MIXED_GENDER_STORE")
        if gtype == "MIXED_GENDER_STORE":
            cols = [c for c in (src.get("women_collections") or []) if not BAD_COL_RE.search(c.replace("-", " "))]
            if not cols:
                continue
            fetch_paths = [f"/collections/{c}/products.json?limit=60" for c in cols[:3]]
        else:
            fetch_paths = ["/products.json?limit=60"]

        prods = []
        used_col = ""
        for fp in fetch_paths:
            try:
                req = urllib.request.Request(f"{burl}{fp}", headers=HEADERS)
                with urllib.request.urlopen(req, timeout=10, context=CTX) as r:
                    data = json.loads(r.read().decode("utf-8", errors="replace")).get("products", [])
                    if data:
                        prods.extend(data)
                        used_col = fp.split("/")[2] if "/collections/" in fp else "women-only-store"
                        break
            except Exception:
                continue

        picked = 0
        for p in prods:
            if added >= DAILY_MAX_ADD or picked >= 4:
                break
            title = str(p.get("title") or "").strip()
            ptype = str(p.get("product_type") or "").strip()
            handle = str(p.get("handle") or "").strip()
            if not title or not handle:
                continue
            url = f"{burl}/products/{handle}"
            bpu = base_url(url)
            slug = f"drop-{src['prefix'].lower()}-{p.get('id')}"
            if bpu in seen_urls or bpu in blocked_set or slug in seen_slugs or slug.lower() in blocked_set:
                continue
            if BLOCK_RE.search(f"{title} {ptype} {handle.replace('-', ' ')}"):
                continue
            if gtype == "MIXED_GENDER_STORE" and AMBIG_RE.search(f"{title} {ptype}"):
                if not WOMEN_PROOF_RE.search(f"{title} {ptype} {used_col.replace('-', ' ')}"):
                    continue
            av = next(
                (v for v in (p.get("variants") or [])
                 if v.get("available") and 1 <= float(v.get("price") or 0) <= MAX_PRICE
                 and not YOUTH_RE.search(str(v.get("title") or ""))),
                None,
            )
            if not av or not p.get("images"):
                continue
            img = str(p["images"][0].get("src") or "")
            if not img.startswith("https://") or img.split("?")[0].lower() in seen_imgs:
                continue
            cs, ss = classify(title, ptype, src["default_c"], src["default_sc"])
            if cs not in shards or sub_counts[(cs, ss)] >= TARGET_PER_SUB:
                continue
            # Live verify exact in-stock variant via /products/<handle>.js (paise // 100)
            try:
                vreq = urllib.request.Request(f"{url}.js", headers=HEADERS)
                with urllib.request.urlopen(vreq, timeout=8, context=CTX) as vr:
                    vjs = json.loads(vr.read().decode("utf-8", errors="replace"))
                    lv = next((x for x in (vjs.get("variants") or []) if x.get("available") and x.get("price") and not YOUTH_RE.search(str(x.get("title") or ""))), None)
                    if not lv:
                        continue
                    price = int(round(float(lv["price"]) / 100.0))
                    if price <= 0 or price > MAX_PRICE:
                        continue
                    vid = lv.get("id")
                    var_url = f"{url}?variant={vid}" if vid else url
                    mrp = max(price, int(round(float(lv.get("compare_at_price") or 0) / 100.0)))
                    vtitle = str(lv.get("title") or "Standard")
            except Exception:
                continue

            shards[cs].append({
                "slug": slug, "t": title, "b": [src["name"]], "p": price,
                "c": cs, "sc": ss, "cl": cat_labels.get(cs, cs), "scl": sub_labels.get(ss, ss),
                "permC": cs, "permSC": ss, "addedAt": now_dt.isoformat(),
                "img": cdn_width(img, 1000), "trendStage": "NOW", "fabric": "", "note": "",
                "items": [{"pin": "01", "name": title, "brand": src["name"], "variant": vtitle, "price": price, **({"mrp": mrp} if mrp > price else {}), "url": var_url, "image": cdn_width(img, 1000)}],
            })
            seen_urls.add(bpu)
            seen_imgs.add(img.split("?")[0].lower())
            seen_slugs.add(slug)
            sub_counts[(cs, ss)] += 1
            added += 1
            picked += 1

    all_lite = []
    cat_counts: Counter[str] = Counter()
    for cs, items in shards.items():
        (CAT_DIR / f"{cs}.json").write_text(json.dumps({"category": cs, "label": cat_labels.get(cs, cs), "items": items}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        cat_counts[cs] = len(items)
        for it in items:
            all_lite.append({
                "id": it["slug"], "t": it["t"], "b": it["b"][0] if len(it["b"]) == 1 else " · ".join(it["b"][:2]),
                "p": it["p"], "c": cs, "sc": it["sc"], "img": cdn_width(it["img"], 600),
                "u": it["items"][0]["url"] if it.get("items") else "", "ts": "F" if it.get("trendStage") == "2027_FORECAST" else "N",
                "rs": "V" if it.get("rating") else "U", "pc": len(it.get("items", [])),
                **({"r": it["rating"]} if it.get("rating") else {}),
            })
    LITE_FILE.write_text(json.dumps(all_lite, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for col in idx.get("megaMenu", []):
        for g in col.get("groups", []):
            g["liveCount"] = cat_counts.get(g["slug"], 0)
            for sc in g.get("subcategories", []):
                sc["liveCount"] = sub_counts.get((g["slug"], sc["slug"]), 0)
    idx["updatedAt"], idx["totalCount"], idx["categoryCounts"] = today_str, len(all_lite), dict(cat_counts)
    INDEX_FILE.write_text(json.dumps(idx, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[auto_drop] +{added} INR women's items | skipped_non_inr={skipped_non_inr} | {graduated} graduated | total={len(all_lite)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
