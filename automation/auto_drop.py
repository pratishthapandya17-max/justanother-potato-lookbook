"""Trend-Only Unattended Daily Auto-Drop — Strictly 7 Editorial Categories, INR-Only, Women's-Only.

Hard Safeguards:
  1. Verifies https://<store>/meta.json["currency"] == "INR" FIRST (GitHub Actions US-IP safe!)
  2. MIXED_GENDER_STORE ONLY pulls explicit women_collections handles!
  3. Checks permanent blocked_ids.json + 30-day trend_cooldown_ids.json + active_trends_30d.json
  4. Accessories-First classification strictly into the 7 categories (NO backpacks/trolleys/sunglasses/activewear/full-fits!)
  5. Live /products/<handle>.js variant binding (?variant=<id>, paise / 100)
"""
from __future__ import annotations

import json
import re
import ssl
import urllib.error
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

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
TARGET_PER_SUB = 90
DAILY_MAX_ADD = 80
MAX_PRICE = 10000
CTX = ssl.create_default_context()
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; LookbookCuratorBot/6.0)", "Accept": "application/json"}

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
YOUTH_RE = re.compile(r"\b(\d{1,2}\s*-\s*\d{1,2}\s*y|\d{1,2}\s*yrs?|\d{1,2}\s*years?)\b", re.I)
AMBIG_RE = re.compile(
    r"\b(kurta|jeans|denim|shirt|tee|t[\s-]?shirt|hoodie|sweatshirt|jacket|trouser|cargo|sweater|knit|blazer|"
    r"shorts|co[\s-]?ord|sneaker|loafer|boot|slide|sandal|watch|cap|wallet|belt|chain|ring|bracelet)\b",
    re.I,
)
WOMEN_PROOF_RE = re.compile(
    r"\b(women|women's|womens|woman|ladies|female|for\s+her|kurti|anarkali|sharara|gharara|lehenga|saree|sari|palazzo|"
    r"dress|midi|maxi|gown|skirt|skort|blouse|crop\s+top|corset|bustier|peplum|mary\s+jane|ballerina|stiletto|wedge|"
    r"jhumka|chandbali|potli|clutch|dupatta|scrunchie|claw\s+clip|barrette|payal|anklet|jutti|heels|mule|"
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
    try:
        req = urllib.request.Request(f"{base.rstrip('/')}/meta.json", headers=HEADERS)
        with urllib.request.urlopen(req, timeout=8, context=CTX) as r:
            body = r.read(100_000).decode("utf-8", errors="replace")
            if body.lstrip().startswith("{"):
                return str(json.loads(body).get("currency") or "").strip().upper() == "INR"
    except Exception:
        return False
    return False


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
    if re.search(r"\b(corset|top|shirt|blouse)\b", t): return "western-wear", "statement-tops-corsets"
    if re.search(r"\b(dress|midi|maxi|gown)\b", t): return "western-wear", "trending-dresses"
    return None


def main() -> int:
    if not INDEX_FILE.exists() or not SOURCES_FILE.exists():
        return 0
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

    # Load active date-grouped Today's Drop outfits (AUTO-SYNC pieces into their exact single category!)
    drops_doc = json.loads(DROPS_FILE.read_text(encoding="utf-8")) if DROPS_FILE.exists() else {"drops_by_date": [], "outfits": []}
    date_groups = drops_doc.get("drops_by_date") or []
    active_outfits = [o for g in date_groups for o in g.get("outfits", [])] if date_groups else list(drops_doc.get("outfits", []))
    drop_date_by_url: dict[str, str] = {}
    for o in active_outfits:
        ds = str(o.get("date") or drops_doc.get("date") or "")
        for p in o.get("pieces", []):
            if p.get("url"):
                drop_date_by_url[base_url(str(p["url"]))] = ds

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

    # Step 0: Live-verify existing links & prune 404/410/soft-404/sold-out items (skip 403/WAF safely!)
    pruned_dead = 0
    for cs in list(shards):
        kept_here = []
        for it in shards[cs]:
            u = (it.get("items") or [{}])[0].get("url", "")
            if "/products/" in u and u.startswith("https://"):
                bu = base_url(u)
                try:
                    rq = urllib.request.Request(f"{bu}.js", headers=HEADERS)
                    with urllib.request.urlopen(rq, timeout=7, context=CTX) as vr:
                        if vr.status in (404, 410):
                            pruned_dead += 1
                            continue
                        vjs = json.loads(vr.read().decode("utf-8", errors="replace"))
                        if not any(v.get("available") for v in (vjs.get("variants") or [])):
                            pruned_dead += 1
                            continue
                except urllib.error.HTTPError as e:
                    if e.code in (404, 410):
                        pruned_dead += 1
                        continue
                except Exception:
                    pass
            kept_here.append(it)
        shards[cs] = kept_here

    now_dt = datetime.now(timezone.utc)
    added = 0
    added_w = 0
    added_i = 0
    for src in cfg.get("sources", []):
        if added >= DAILY_MAX_ADD:
            break
        burl = src["base_url"].rstrip("/")
        if not verify_store_inr(burl):
            continue
        gtype = src.get("gender_type", "MIXED_GENDER_STORE")
        if gtype == "MIXED_GENDER_STORE":
            cols = [c for c in (src.get("women_collections") or []) if not BAD_COL_RE.search(c.replace("-", " "))]
            if not cols:
                continue
            fetch_paths = [f"/collections/{c}/products.json?limit=60" for c in cols[:3]]
        else:
            fetch_paths = ["/products.json?limit=60"]

        prods, used_col = [], ""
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
            title, ptype, handle = str(p.get("title") or "").strip(), str(p.get("product_type") or "").strip(), str(p.get("handle") or "").strip()
            if not title or not handle:
                continue
            url = f"{burl}/products/{handle}"
            bpu = base_url(url)
            slug = f"drop-{src['prefix'].lower()}-{p.get('id')}"
            if bpu in seen_urls or bpu in blocked_set or bpu in cooldown_set or slug in seen_slugs or slug.lower() in blocked_set or slug.lower() in cooldown_set:
                continue
            if BLOCK_RE.search(f"{title} {ptype} {handle.replace('-', ' ')}"):
                continue
            t_lc = title.lower()
            if any(fp.search(t_lc) for fp in fading_pats):
                continue
            if trend_clusters:
                hits = sum(1 for cl in trend_clusters if any(re.search(rf"\b{re.escape(kw.lower())}", t_lc) for kw in cl.get("keywords", [])))
                if hits < 2:
                    continue
            if gtype == "MIXED_GENDER_STORE" and AMBIG_RE.search(f"{title} {ptype}"):
                if not WOMEN_PROOF_RE.search(f"{title} {ptype} {used_col.replace('-', ' ')}"):
                    continue
            cls = classify_7(title, ptype)
            if not cls or cls[0] not in shards or sub_counts[cls] >= TARGET_PER_SUB:
                continue
            # Maintain ~75% Western / ~25% Indian ratio among newly added clothing items!
            if cls[0] == "indian-wear" and added_i >= max(1, (added_w + 1) // 3):
                continue
            # Skip standalone blouses (allow complete saree/lehenga sets mentioning 'with blouse')
            if re.search(r"\bblouse\b", t_lc) and not re.search(r"\b(saree|sari|lehenga)\b", t_lc):
                continue
            av = next((v for v in (p.get("variants") or []) if v.get("available") and 1 <= float(v.get("price") or 0) <= MAX_PRICE and not YOUTH_RE.search(str(v.get("title") or ""))), None)
            if not av or not p.get("images"):
                continue
            img = str(p["images"][0].get("src") or "")
            if not img.startswith("https://") or img.split("?")[0].lower() in seen_imgs:
                continue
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

            cs, ss = cls
            shards[cs].append({
                "slug": slug, "t": title, "b": [src["name"]], "p": price,
                "c": cs, "sc": ss, "cl": cat_labels.get(cs, cs), "scl": sub_labels.get(ss, ss),
                "addedAt": now_dt.isoformat(), "img": cdn_width(img, 1000), "trendStage": "NOW", "fabric": "", "note": "",
                "items": [{"pin": "01", "name": title, "brand": src["name"], "variant": vtitle, "price": price, **({"mrp": mrp} if mrp > price else {}), "url": var_url, "image": cdn_width(img, 1000)}],
            })
            seen_urls.add(bpu)
            seen_imgs.add(img.split("?")[0].lower())
            seen_slugs.add(slug)
            sub_counts[cls] += 1
            added += 1
            if cs == "western-wear":
                added_w += 1
            elif cs == "indian-wear":
                added_i += 1
            picked += 1

    # Date-grouped Today's Drop 30-day rolling local-image guard + AUTO-SYNC pieces into categories (ZERO duplicates!)
    from datetime import timedelta
    cutoff = now_dt.strftime("%Y-%m-%d")
    min_keep = (now_dt - timedelta(days=30)).strftime("%Y-%m-%d")
    if DROPS_DIR.exists():
        for sub_dir in DROPS_DIR.iterdir():
            if sub_dir.is_dir() and re.match(r"^\d{4}-\d{2}-\d{2}$", sub_dir.name) and sub_dir.name < min_keep:
                import shutil
                shutil.rmtree(sub_dir, ignore_errors=True)

    # Keep date-grouped structure sorted newest-first, pruning local image groups older than 30 days
    if date_groups:
        kept_groups = [g for g in date_groups if g.get("date", "") >= min_keep]
        kept_groups.sort(key=lambda g: g.get("date", ""), reverse=True)
        drops_doc["drops_by_date"] = kept_groups
        active_outfits = [o for g in kept_groups for o in g.get("outfits", [])]
        drops_doc["outfits"] = active_outfits
        drops_doc["total_outfits"] = len(active_outfits)
        drops_doc["weekly_saree_count"] = sum(1 for g in kept_groups[:7] for o in g.get("outfits", []) if o.get("has_saree"))
        DROPS_FILE.write_text(json.dumps(drops_doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # Auto-sync every piece from active drops into its ONE exact category shard (dedup by URL/slug/image!)
    for o in active_outfits:
        ds = str(o.get("date") or cutoff)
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
    idx["updatedAt"], idx["totalCount"], idx["categoryCounts"] = cutoff, len(all_lite), dict(cat_counts)
    INDEX_FILE.write_text(json.dumps(idx, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[auto_drop 8-cat glam auto-sync] +{added} (W={added_w}, I={added_i}) | pruned_dead={pruned_dead} | drops={len(active_outfits)} | total={len(all_lite)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
