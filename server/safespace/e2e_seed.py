"""Create a verified parent, a child, and a fresh pairing code. Prints JSON."""

import json
import os
from datetime import UTC, datetime

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, select, text
from sqlalchemy.orm import Session

from safespace.config import Settings
from safespace.models import Child, Parent
from safespace.security import hash_password
from safespace.services import add_child, issue_pairing_code


def _ensure_database(url: str) -> None:
    name = url.rsplit("/", 1)[-1]
    admin = url.rsplit("/", 1)[0] + "/postgres"
    engine = create_engine(admin, isolation_level="AUTOCOMMIT")
    with engine.connect() as connection:
        exists = connection.execute(
            text("SELECT 1 FROM pg_database WHERE datname = :name"),
            {"name": name},
        ).scalar()
        if not exists:
            connection.execute(text(f'CREATE DATABASE "{name}"'))
    engine.dispose()


def main() -> None:
    settings = Settings()
    _ensure_database(settings.database_url)
    root = os.path.join(os.path.dirname(__file__), "..")
    command.upgrade(Config(os.path.join(root, "alembic.ini")), "head")
    engine = create_engine(settings.database_url)
    email = os.environ.get("E2E_EMAIL", "e2e-parent@example.com")
    password = "correct-horse"
    with Session(engine) as session:
        parent = session.scalar(select(Parent).where(Parent.email == email))
        if parent is None:
            parent = Parent(email=email, password_hash="")
            session.add(parent)
            session.commit()
        parent.password_hash = hash_password(password)
        parent.verified_at = datetime.now(UTC)
        session.commit()
        child = session.scalar(select(Child).where(Child.parent_id == parent.id))
        if child is None:
            child = add_child(session, parent, "Ana", "UTC")
        code = issue_pairing_code(session, child)
        print(json.dumps({"email": email, "password": password, "code": code, "childId": child.id}))
    engine.dispose()


if __name__ == "__main__":
    main()
