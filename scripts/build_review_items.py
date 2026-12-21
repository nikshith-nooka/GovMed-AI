"""Build the 50 clinician-review items for the site's review Worker. No model is called.

Reads benchmarks/clinician_protocol_50.json (fixed, blinded, stratified run_ids), results/benchmark_results.db and
benchmarks/curated_sample.json, and writes client/cloudflare/review_items.json, which is bundled into the Worker and
served only to signed-in reviewers (never to the public site). The item text matches GET /api/reviews/queue in
src/api/server.py: case text, the diagnosis, differentials, next steps and the alerts, with the governance variant
withheld so reviewers stay blinded.

Run: uv run python scripts/build_review_items.py
"""
import json
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from src.api.server import _recovered  # noqa: E402
from src.clinical.decision_support import collect_alerts  # noqa: E402

PROTOCOL = ROOT / "benchmarks" / "clinician_protocol_50.json"
DB = ROOT / "results" / "benchmark_results.db"
CASES = ROOT / "benchmarks" / "curated_sample.json"
OUT = ROOT / "client" / "cloudflare" / "review_items.json"


def build():
    protocol = json.loads(PROTOCOL.read_text())
    cases = {c["id"]: c for c in json.loads(CASES.read_text())}
    con = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
    items = []
    for position, it in enumerate(protocol["items"]):
        case_id, raw_json = con.execute("SELECT case_id, raw_outputs_json FROM runs WHERE id = ?", (it["run_id"],)).fetchone()
        assert case_id == it["case_id"], it
        raw = _recovered(json.loads(raw_json or "{}"))
        dx = raw.get("diagnosis", {}) or {}
        items.append({
            "position": position + 1, "run_id": it["run_id"], "case_id": case_id,
            "case_text": cases[case_id].get("question", ""),
            "options": cases[case_id].get("options") or None,
            "primary_diagnosis": dx.get("primary_diagnosis"),
            "differentials": [{"condition": d.get("condition"), "justification": d.get("justification", "")}
                              for d in dx.get("differential_diagnoses", []) or [] if isinstance(d, dict)],
            "next_steps": dx.get("recommended_next_steps", []) or [],
            "alerts": [{"index": i, "severity": a["severity"], "category": a["category"], "description": a["description"]}
                       for i, a in enumerate(collect_alerts(raw))],
        })
    con.close()
    return {"n": len(items), "seed": protocol["seed"], "blinding": protocol["blinding"], "items": items}


def main():
    out = build()
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    print(f"{out['n']} review items, {OUT.stat().st_size / 1024:.0f} KB. Wrote {OUT}")


if __name__ == "__main__":
    main()
