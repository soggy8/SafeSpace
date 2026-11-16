from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, scoped_session, sessionmaker

from safespace.config import Settings


class Base(DeclarativeBase):
    pass


def build_engine(settings: Settings):
    return create_engine(settings.database_url, pool_pre_ping=True)


def build_session_factory(settings: Settings) -> scoped_session[Session]:
    engine = build_engine(settings)
    return scoped_session(sessionmaker(bind=engine, autoflush=False, expire_on_commit=False))
