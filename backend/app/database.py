import logging
from collections.abc import Generator
from pathlib import Path

from sqlalchemy import inspect, text
from sqlmodel import Session, SQLModel, create_engine

from .config import POSTGRES_DATABASE_URL, SQLITE_FILENAME, USE_SQLITE

logger = logging.getLogger(__name__)

_BACKEND_DIR = Path(__file__).resolve().parent.parent

if USE_SQLITE:
    DATABASE_URL = f"sqlite:///{(_BACKEND_DIR / SQLITE_FILENAME).as_posix()}"
else:
    DATABASE_URL = POSTGRES_DATABASE_URL

if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(
        DATABASE_URL,
        pool_pre_ping=True,
        connect_args={"check_same_thread": False},
    )
else:
    engine = create_engine(DATABASE_URL, pool_pre_ping=True)

db_backend = "sqlite" if DATABASE_URL.startswith("sqlite") else "postgres"

_tables_ready = False


def _sqlite_migrate_user_columns() -> None:
    """ALTER TABLE for SQLite DBs created before User gained is_suspended / created_at."""
    if not str(DATABASE_URL).startswith("sqlite"):
        return
    try:
        insp = inspect(engine)
        if not insp.has_table("user"):
            return
        col_names = {c["name"] for c in insp.get_columns("user")}
    except Exception:
        logger.exception("Could not inspect user table for SQLite migration")
        return
    with engine.begin() as conn:
        if "is_suspended" not in col_names:
            conn.execute(
                text("ALTER TABLE user ADD COLUMN is_suspended INTEGER NOT NULL DEFAULT 0"),
            )
            logger.info("SQLite migration: added user.is_suspended")
        if "created_at" not in col_names:
            conn.execute(
                text(
                    "ALTER TABLE user ADD COLUMN created_at TIMESTAMP NOT NULL "
                    "DEFAULT CURRENT_TIMESTAMP",
                ),
            )
            logger.info("SQLite migration: added user.created_at")


def _ensure_tables() -> None:
    global _tables_ready
    if _tables_ready:
        return
    from . import health_models, models  # noqa: F401 — register models on metadata

    SQLModel.metadata.create_all(engine)
    _sqlite_migrate_user_columns()
    _tables_ready = True


def init_db() -> None:
    try:
        _ensure_tables()
    except Exception as exc:
        logger.warning(
            "Database not ready at startup (%s: %s). "
            "Tables will be created on the first successful request.",
            type(exc).__name__,
            exc,
        )


def get_session():
    _ensure_tables()
    with Session(engine) as session:
        yield session


def ping_db() -> None:
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))


def dispose_engine() -> None:
    global _tables_ready
    engine.dispose()
    _tables_ready = False
