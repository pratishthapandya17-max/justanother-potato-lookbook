"""Optional Gemini API Virtual Model Generator (`frontend/automation/generate_models_api.py`).

Safe for unattended GitHub Actions (`auto_drop.yml`):
  - Reads GEMINI_API_KEY strictly from environment (NEVER hardcoded!).
  - Supports date-grouped `drops_by_date[0].outfits` (never wipes past dates!).
  - If GEMINI_API_KEY is unset or quota/rate-limited (429/503), logs the exact reason
    and exits cleanly with status 0 — NEVER sets a fake `render_type: "ai_model"` flag!
  - Compresses generated 3:4 portraits to <= 220 KB JPEG (~720x960) under public/drops/YYYY-MM-DD/.
"""
from __future__ import annotations

import base64
import io
import json
import os
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
PUB = HERE.parent / "public"
DROPS_JSON = PUB / "data" / "daily_drops.json"

BACKDROPS = [
    "warm lantern-lit stone boutique courtyard at blue-hour dusk with glowing amber sconce reflections",
    "velvet-draped sunlit European heritage gallery corridor with brass mirror trim and soft warm beams",
    "moody twilight rooftop terrace overlooking distant golden city lights and potted dark greenery",
    "warm candlelit wooden library staircase with gilded stair rails and soft evening bokeh",
    "chic midnight-sapphire café entrance lit by warm brass pendant lamps and polished marble steps",
]

SLOT_BOXES = {
    "dress":     (31, 20, 38, 62, 12),
    "co-ord":    (32, 22, 36, 56, 12),
    "kurta-set": (32, 20, 36, 60, 12),
    "saree":     (30, 19, 42, 72, 12),
    "top":       (34, 19, 32, 26, 15),
    "bottom":    (34, 43, 32, 42, 14),
    "footwear":  (32, 83, 36, 14, 18),
    "handbag":   (55, 45, 19, 17, 35),
    "jewellery": (42, 16, 16, 11, 30),
    "watch":     (57, 31, 11, 10, 32),
    "belt":      (38, 41, 24, 9,  28),
    "scarf":     (40, 18, 20, 13, 30),
    "hair":      (42, 7,  16, 9,  28),
}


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
        with urllib.request.urlopen(req, timeout=45) as r:
            body = json.loads(r.read().decode("utf-8"))
            preds = body.get("predictions") or []
            if preds and preds[0].get("bytesBase64Encoded"):
                return base64.b64decode(preds[0]["bytesBase64Encoded"])
    except urllib.error.HTTPError as e:
        print(f"[generate_models_api] HTTP {e.code} — leaving slot pending (no fake ai_model flag).")
    except Exception as e:
        print(f"[generate_models_api] skipped ({type(e).__name__}) — leaving slot pending.")
    return None


def main() -> int:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        print("[generate_models_api] GEMINI_API_KEY not set — skipping AI rendering gracefully.")
        return 0
    if not DROPS_JSON.exists():
        print("[generate_models_api] No daily_drops.json found.")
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
            out_path = PUB / str(outfit["image"]).lstrip("/")
            out_path.parent.mkdir(parents=True, exist_ok=True)
            for q in (84, 76, 68, 60):
                im.save(out_path, "JPEG", quality=q, optimize=True, progressive=True)
                if out_path.stat().st_size <= 215 * 1024:
                    break
            outfit["render_type"] = "ai_model"
            # Calibrate invisible bounding-box zones onto standing model anatomy
            if not outfit.get("hotspots"):
                outfit["hotspots"] = []
            for p_idx, p in enumerate(outfit.get("pieces", [])):
                slot = p.get("slot", "top")
                x, y, w, h, z = SLOT_BOXES.get(slot, (35, 35, 30, 20, 15))
                if p_idx < len(outfit["hotspots"]):
                    outfit["hotspots"][p_idx].update({"slot": slot, "x_pct": x, "y_pct": y, "w_pct": w, "h_pct": h, "z": z, "piece_index": p_idx})
                else:
                    outfit["hotspots"].append({"slot": slot, "x_pct": x, "y_pct": y, "w_pct": w, "h_pct": h, "z": z, "piece_index": p_idx})
            upgraded += 1
        except Exception as e:
            print(f"[generate_models_api] image save error ({type(e).__name__}) for {outfit.get('id')}")
            continue

    if upgraded:
        if date_groups:
            doc["outfits"] = list(date_groups[0].get("outfits", []))
        DROPS_JSON.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[generate_models_api] upgraded={upgraded} outfits to ai_model")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
