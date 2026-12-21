"""Build the per-question replay files for the site's "Try a case" page from the stored runs. No model is called.

Reads results/medqa_paired.db (latest run per question and configuration, as scripts/rescore_medqa.py does) and
benchmarks/medqa_300.json, and writes:
  client/public/replay/index.json       one short row per question (for search and filters)
  client/public/replay/chunk-NN.json    full detail, 25 questions per file, fetched only when opened
  client/src/learn_examples.json        for each closed-loop check, the first question (in file order) where its
                                        revision fixed the answer and the first where it broke it (the "Learn" text)

For closed-loop runs, the first (pre-revision) answer is scored with the project's own scorer, exactly as
src/analysis/rigor.py does, so "fixed" and "broke" here add up to the report's within-run counts.
client/src/__tests__/replay.test.js recomputes accuracy and fixed/broke from these files and compares them with
results/metrics.json and results/rigor_report_medqa_paired.json. CI fails if the committed files are stale.

Run: uv run python scripts/build_replay.py
"""
import json
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from src.analysis.rigor import CORRECT_THRESHOLD  # noqa: E402
from src.evaluation.scorer import ClinicalEvaluationScorer  # noqa: E402

DB = ROOT / "results" / "medqa_paired.db"
BENCH = ROOT / "benchmarks" / "medqa_300.json"
OUT = ROOT / "client" / "public" / "replay"
CHUNK = 25
ORDER = ["V1", "V2-CL", "V3-CL", "V4-CL", "V5", "V5-CL"]
CUT = 400


def short(text, n=CUT):
    text = " ".join(str(text or "").split())
    return text if len(text) <= n else text[: n - 1].rstrip() + "…"


def check_of(flag):
    """Which check raised a stored flag (by the prefix the pipeline writes)."""
    for prefix, check in (("Verifier Flag", "verifier"), ("Safety Hazard", "safety"), ("Consistency", "consistency"),
                          ("HITL Intervention", "attending")):
        if flag.startswith(prefix):
            return check
    return None


def run_record(row, case, scorer):
    vid, choice, tokens, flags_json, revised, initial, triggers_json, raw_json = row
    key = case["answer"]
    raw = json.loads(raw_json or "{}")
    diagnosis = raw.get("diagnosis") or {}
    flags = []
    for f in json.loads(flags_json or "[]"):
        check = check_of(f)
        if check:  # "Closed-loop revision: A -> B" is shown from the stored answers instead
            flags.append({"check": check, "text": short(f, 520)})
    rec = {"v": vid, "answer": choice or None, "correct": bool(choice and choice == key), "tokens": tokens,
           "why": short(diagnosis.get("primary_justification")) or None, "flags": flags,
           "rules": [a.get("title") for a in (raw.get("rules") or {}).get("alerts", [])]}
    if vid.endswith("-CL"):
        rec["revised"] = bool(revised)
        if revised and initial:
            first = scorer.score_diagnosis(initial, [], case)
            rec["first_answer"] = first["choice"]
            rec["first_correct"] = first["score"] >= CORRECT_THRESHOLD
            rec["outcome"] = ("fixed" if rec["correct"] and not rec["first_correct"] else
                              "broke" if rec["first_correct"] and not rec["correct"] else
                              "same" if first["choice"] == choice else "changed")
            rec["triggers"] = [short(t, 300) for t in json.loads(triggers_json or "[]")[:3]]
    return rec


def build():
    cases = json.loads(BENCH.read_text())
    con = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
    rows = con.execute("SELECT case_id, variant_id, option_choice, total_tokens, governance_flags, revision_applied, "
                       "initial_primary_diagnosis, revision_triggers, raw_outputs_json FROM runs "
                       "WHERE id IN (SELECT MAX(id) FROM runs GROUP BY case_id, variant_id)").fetchall()
    con.close()
    by_case = {}
    for r in rows:
        by_case.setdefault(r[0], {})[r[1]] = r[1:]
    scorer = ClinicalEvaluationScorer()
    index, chunks = [], []
    for i, case in enumerate(cases):
        runs = [run_record(by_case[case["case_id"]][v], case, scorer) for v in ORDER]
        detail = {"id": case["case_id"], "source_index": case["source_index"], "step": case["specialty"],
                  "question": case["question"], "options": case["options"], "key": case["answer"], "runs": runs}
        if i % CHUNK == 0:
            chunks.append([])
        chunks[-1].append(detail)
        index.append({"id": case["case_id"], "n": case["source_index"], "step": case["specialty"], "chunk": i // CHUNK,
                      "preview": short(case["question"], 140), "key": case["answer"],
                      "answers": {r["v"]: r["answer"] for r in runs},
                      "fixed": [r["v"] for r in runs if r.get("outcome") == "fixed"],
                      "broke": [r["v"] for r in runs if r.get("outcome") == "broke"]})
    examples = {}
    for v in ORDER:
        if not v.endswith("-CL"):
            continue
        for outcome in ("fixed", "broke"):
            q, r = next((q, r) for chunk in chunks for q in chunk for r in q["runs"] if r["v"] == v and r.get("outcome") == outcome)
            flag = next((f["text"] for f in r["flags"]), None)
            examples.setdefault(v, {})[outcome] = {
                "id": q["id"], "step": q["step"], "preview": short(q["question"], 160), "key": q["key"],
                "options": q["options"], "first": r["first_answer"], "final": r["answer"],
                "flag": short(flag, 220) if flag else None, "trigger": short(r["triggers"][0], 220) if r.get("triggers") else None}
    return index, chunks, examples


def main():
    index, chunks, examples = build()
    OUT.mkdir(parents=True, exist_ok=True)
    dump = lambda obj: json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n"  # noqa: E731
    (OUT / "index.json").write_text(dump({"order": ORDER, "chunk_size": CHUNK, "questions": index}))
    for n, chunk in enumerate(chunks):
        (OUT / f"chunk-{n:02d}.json").write_text(dump(chunk))
    (ROOT / "client" / "src" / "learn_examples.json").write_text(json.dumps(examples, ensure_ascii=False, indent=1) + "\n")
    sizes = sum(p.stat().st_size for p in OUT.glob("*.json"))
    print(f"{len(index)} questions, {len(chunks)} chunks, {sizes / 1024:.0f} KB in {OUT}")


if __name__ == "__main__":
    main()
