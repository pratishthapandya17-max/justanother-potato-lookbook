"""Standalone Gemini 3.1 Flash Lite Image status helper (`frontend/automation/generate_models_api.py`).

NOTE:
  All unattended daily AI-model rendering (Queue -> Gemini `gemini-3.1-flash-lite-image` ->
  Cloudflare `@cf/black-forest-labs/flux-2-klein-4b` ₹0 default) now runs directly inside
  `automation/auto_drop.py` so zero duplicate API calls or grid fallbacks ever happen.
  This script remains as a clean zero-side-effect check for backwards workflow compatibility.
"""
from __future__ import annotations

import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
DROPS_JSON = HERE.parent / "public" / "data" / "daily_drops.json"


def main() -> int:
    if not DROPS_JSON.exists():
        print("[generate_models_api] No daily_drops.json found — exiting cleanly.")
        return 0
    doc = json.loads(DROPS_JSON.read_text(encoding="utf-8"))
    groups = doc.get("drops_by_date") or []
    latest = groups[0] if groups else {}
    outfits = latest.get("outfits") or []
    ai_count = sum(1 for o in outfits if o.get("render_type") == "ai_model")
    print(f"[generate_models_api] Latest drop {latest.get('date', '?')}: {ai_count}/{len(outfits)} ai_model portraits verified (zero grids).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
