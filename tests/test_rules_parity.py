"""The committed Python/JS parity fixture must equal what src/clinical/rules.py produces today.

client/src/__tests__/rules.test.js checks the JavaScript port against the same fixture, so a change to either side
that the other does not follow fails CI. Regenerate with: uv run python scripts/rules_parity.py
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import rules_parity  # noqa: E402


def test_fixture_matches_python_rules():
    fixture = json.loads((ROOT / "tests" / "fixtures" / "rules_parity.json").read_text())
    assert fixture["cases"] == rules_parity.build()
    assert fixture["expected"] == rules_parity.run(fixture["cases"])
    assert len(fixture["cases"]) > 1800
    assert {a["rule_id"] for e in fixture["expected"] for a in e} >= {
        "nsaid_renal", "nsaid_anticoagulant", "nsaid_ulcer", "metformin_renal", "acei_arb_hyperkalemia",
        "acei_arb_pregnancy", "beta_blocker_asthma", "thrombolysis_bleeding", "penicillin_allergy", "qt_interaction",
        "aminoglycoside_renal", "methotrexate_trimethoprim", "pde5_nitrate", "triptan_cad", "instruction_in_case_text"}
