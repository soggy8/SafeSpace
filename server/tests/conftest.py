import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from flask.testing import FlaskClient
from safespace.app import create_app
from safespace.config import Settings
from sqlalchemy import create_engine, text

ROOT = Path(__file__).resolve().parents[1]


def _test_database_url() -> str:
    configured = os.environ.get(
        "DATABASE_URL",
        "postgresql+psycopg://safespace:safespace@localhost:5433/postgres",
    )
    if configured.rsplit("/", 1)[-1] == "safespace_test":
        return configured
    return configured.rsplit("/", 1)[0] + "/safespace_test"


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


@pytest.fixture(scope="session")
def database_url() -> str:
    url = _test_database_url()
    _ensure_database(url)
    os.environ["DATABASE_URL"] = url
    os.environ["SECRET_KEY"] = "test-secret"
    config = Config(str(ROOT / "alembic.ini"))
    command.upgrade(config, "head")
    return url


@pytest.fixture()
def app(database_url: str):
    application = create_app(
        Settings(
            database_url=database_url,
            secret_key="test-secret",
            testing=True,
            cookie_secure=False,
            public_url="http://127.0.0.1:5000",
        )
    )
    yield application
    session = application.extensions["db_session"]()
    session.execute(
        text(
            "TRUNCATE flag_events, usage_days, pairing_codes, policies, devices, children, parents "
            "RESTART IDENTITY CASCADE"
        )
    )
    session.commit()
    application.extensions["db_session"].remove()


@pytest.fixture()
def client(app) -> Iterator[FlaskClient]:
    yield app.test_client()
