import json
from pathlib import Path

from safespace.schemas import Policy


def main() -> None:
    target = Path(__file__).resolve().parents[2] / "shared" / "policy.schema.json"
    target.write_text(json.dumps(Policy.model_json_schema(), indent=2) + "\n")
    print(target)


if __name__ == "__main__":
    main()
