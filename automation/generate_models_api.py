"""Optional Paid Gemini API Virtual Model Generator (`frontend/automation/generate_models_api.py`).

100% safe for ₹0 FREE unattended GitHub Actions (`auto_drop.yml`):
  - Checks GEMINI_API_KEY BEFORE importing Pillow (zero ModuleNotFoundError on bare ubuntu-latest!).
  - If GEMINI_API_KEY is unset, empty, or returns HTTP 403/429/limit:0, prints a clear notice
    and exits cleanly with status 0 — keeping free `curated_lookbook` cards intact with ZERO faked `ai_model` flags!
"""
from __future__ import annotations

import base64
import io
import json
import os
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
PUB = HERE.parent / "public"
DROPS_JSON = PUB / "data" / "daily_drops.json"

BACKDROPS = [
    "warm lantern-lit stone boutique courtyard at blue-hour dusk with glowing amber sconce reflections",
    "velvet-draped sunlit heritage marble gallery corridor with brass mirror trim and soft warm beams",
    "moody twilight rooftop terrace overlooking distant golden city lights and potted dark greenery",
    "warm candlelit wooden library staircase with gilded stair rails and soft evening bokeh",
    "chic midnight-sapphire café terrace lit by warm brass pendant lamps and polished stone steps",
]


def build_prompt(outfit: dict, idx: int = 0) -> str:
    piece_desc = "; ".join(
        f"{p.get('slot', 'item')}: {p.get('short_title') or p.get('title')} ({p.get('brand', '')})"
        for p in outfit.get("pieces", [])
    )
    scene = BACKDROPS[idx % len(BACKDROPS)]
    return (
        f"Full-body 3:4 vertical luxe editorial 35mm film fashion portrait of a graceful early-20s Indian female model "
        f"standing at a {scene}, warm skin and crisp fabric texture, modest chic Gen Z Pinterest styling, wearing this "
        f"complete cross-brand outfit head-to-toe with zero cropping: {piece_desc}. Keep her entire silhouette from head "
        f"to shoes clearly visible. Zero text, zero watermarks, zero logos, zero price tags, zero numbers."
    )


def generate_via_gemini(prompt: str, api_key: str) -> bytes | None:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key={api_key}"
    payload = json.dumps({
        "instances": [{"prompt": prompt}],
        "parameters": {"sampleCount": 1, "aspectRatio": "3:4"},
    }).encode("utf-8")
    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            body = json.loads(r.read().decode("utf-8"))
            preds = body.get("predictions") or []
            if preds and preds[0].get("bytesBase64Encoded"):
                return base64.b64decode(preds[0]["bytesBase64Encoded"])
    except urllib.error.HTTPError as e:
        print(f"[generate_models_api] HTTP {e.code} — keeping free curated_lookbook cards (no fake ai_model flag).")
    except Exception as e:
        print(f"[generate_models_api] skipped ({type(e).__name__}) — keeping free curated_lookbook cards.")
    return None


def main() -> int:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        print("[generate_models_api] ₹0 FREE MODE: GEMINI_API_KEY not set — keeping curated_lookbook & existing ai_model cards intact.")
        return 0
    if not DROPS_JSON.exists():
        print("[generate_models_api] No daily_drops.json found — exiting cleanly.")
        return 0

    try:
        from PIL import Image
    except ImportError:
        print("[generate_models_api] Pillow not installed — keeping free curated_lookbook cards intact.")
        return 0

    doc = json.loads(DROPS_JSON.read_text(encoding="utf-8"))
    date_groups = doc.get("drops_by_date") or []
    target_outfits = date_groups[0].get("outfits", []) if date_groups else doc.get("outfits", [])

    upgraded = 0
    for idx, outfit in enumerate(target_outfits):
        if outfit.get("render_type") == "ai_model":
            continue
        raw = generate_via_gemini(build_prompt(outfit, idx), api_key)
        if not raw:
            continue
        try:
            im = Image.open(io.BytesIO(raw)).convert("RGB")
            im.thumbnail((720, 960), Image.Resampling.LANCZOS)
            num = str(outfit.get("id", f"0{idx+1}"))[-2:]
            out_rel = f"/drops/{outfit.get('date', doc.get('date', ''))}/drop-{num}.jpg"
            out_path = PUB / out_rel.lstrip("/")
            out_path.parent.mkdir(parents=True, exist_ok=True)
            for q in (84, 76, 68, 60):
                im.save(out_path, "JPEG", quality=q, optimize=True, progressive=True)
                if out_path.stat().st_size <= 215 * 1024:
                    break
            outfit["image"] = out_rel
            outfit["render_type"] = "ai_model"
            upgraded += 1
        except Exception as e:
            print(f"[generate_models_api] save error ({type(e).__name__}) for {outfit.get('id')}")
            continue

    if upgraded:
        if date_groups:
            doc["outfits"] = list(date_groups[0].get("outfits", []))
        DROPS_JSON.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[generate_models_api] upgraded={upgraded} outfits to ai_model")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
