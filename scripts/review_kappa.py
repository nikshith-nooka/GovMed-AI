"""Inter-rater agreement for the clinician review, from the owner export of the review Worker.

Input: the JSON from GET /api/review/owner-export (Authorization: Bearer $OWNER_EXPORT_TOKEN), or the rows of
`npx wrangler@4 d1 execute govmed-reviews --remote --json --command "SELECT r.reviewer_id, g.* FROM ratings g
JOIN reviewers r ON r.id = g.reviewer"`. Reuses fleiss_kappa and cohens_kappa_categorical from
src/evaluation/statistics.py, the same functions src/analysis/rigor.py uses, over the categories correct /
acceptable / incorrect ("unsure" is left out, as in the report).

Fleiss' kappa needs at least 3 reviewers rating the same items; with fewer it says so and prints nothing else.

Run: uv run python scripts/review_kappa.py export.json
"""
import json
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from src.evaluation.statistics import cohens_kappa_categorical, fleiss_kappa  # noqa: E402

CATEGORIES = ("correct", "acceptable", "incorrect")


def rows_of(data):
    if isinstance(data, dict):
        return data["ratings"]
    if data and isinstance(data[0], dict) and "results" in data[0]:  # wrangler d1 execute --json
        return data[0]["results"]
    return data


def agreement(rows):
    by_item = defaultdict(dict)
    for r in rows:
        if r["diagnosis_verdict"] in CATEGORIES:
            by_item[r["run_id"]][r["reviewer_id"]] = r["diagnosis_verdict"]
    reviewers = sorted({who for v in by_item.values() for who in v})
    out = {"reviewers": len(reviewers), "items_rated": len(by_item), "ratings": sum(len(v) for v in by_item.values())}
    counts = defaultdict(int)
    for v in by_item.values():
        if len(v) >= 3:
            counts[len(v)] += 1
    if len(reviewers) < 3 or not counts:
        out["fleiss"] = {"status": "insufficient_data: Fleiss' kappa needs 3 or more reviewers on the same items"}
    else:
        k = max(counts, key=lambda c: (counts[c], c))
        table = [[sum(1 for x in v.values() if x == c) for c in CATEGORIES] for v in by_item.values() if len(v) == k]
        out["fleiss"] = {"status": "ok" if len(table) >= 2 else "insufficient_data: fewer than 2 items",
                         "kappa": round(fleiss_kappa(table), 3) if len(table) >= 2 else None, "raters_per_item": k, "items": len(table)}
    pairs = []
    for i, a in enumerate(reviewers):
        for b in reviewers[i + 1:]:
            shared = [v for v in by_item.values() if a in v and b in v]
            if len(shared) >= 2:
                kappa = cohens_kappa_categorical([v[a] for v in shared], [v[b] for v in shared])
                pairs.append({"pair": [a, b], "items": len(shared), "cohen_kappa": None if kappa is None else round(kappa, 3)})
    out["pairs"] = pairs
    return out


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    print(json.dumps(agreement(rows_of(json.loads(Path(sys.argv[1]).read_text()))), indent=2))


if __name__ == "__main__":
    main()
