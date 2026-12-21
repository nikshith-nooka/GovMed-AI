"""scripts/review_kappa.py on hand-made export rows (test data only; never written to the live database)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
from review_kappa import agreement, rows_of  # noqa: E402

from src.evaluation.statistics import fleiss_kappa  # noqa: E402


def rows(table):
    return [{"run_id": item, "reviewer_id": who, "diagnosis_verdict": v}
            for item, votes in enumerate(table) for who, v in votes.items()]


def test_fleiss_with_three_reviewers_matches_the_shared_function():
    table = [{"a": "correct", "b": "correct", "c": "incorrect"}, {"a": "incorrect", "b": "incorrect", "c": "incorrect"},
             {"a": "acceptable", "b": "correct", "c": "correct"}, {"a": "correct", "b": "correct", "c": "correct"}]
    out = agreement(rows(table))
    counts = [[2, 0, 1], [0, 0, 3], [2, 1, 0], [3, 0, 0]]
    assert out["fleiss"]["status"] == "ok" and out["fleiss"]["kappa"] == round(fleiss_kappa(counts), 3)
    assert out["reviewers"] == 3 and len(out["pairs"]) == 3


def test_fewer_than_three_reviewers_is_reported_not_computed():
    out = agreement(rows([{"a": "correct", "b": "incorrect"}, {"a": "correct", "b": "correct"}]))
    assert out["fleiss"]["status"].startswith("insufficient_data") and "kappa" not in out["fleiss"]
    assert out["pairs"][0]["items"] == 2


def test_unsure_is_left_out_and_both_export_shapes_load():
    assert agreement(rows([{"a": "unsure", "b": "unsure", "c": "unsure"}]))["items_rated"] == 0
    r = [{"run_id": 1, "reviewer_id": "a", "diagnosis_verdict": "correct"}]
    assert rows_of({"ratings": r}) == r and rows_of([{"results": r}]) == r and rows_of(r) == r
