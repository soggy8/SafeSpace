import json
from pathlib import Path

from safespace.schemas import Policy


def test_policy_schema_matches_committed_file() -> None:
    path = Path(__file__).resolve().parents[2] / "shared" / "policy.schema.json"
    committed = json.loads(path.read_text())
    assert Policy.model_json_schema() == committed
