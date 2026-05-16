"""
Create the database (PostgreSQL only) and all application tables.

Run from the backend folder:
  python init_database.py

Uses settings in app/config.py (USE_SQLITE, POSTGRES_DATABASE_URL).
"""

from __future__ import annotations

import sys
from pathlib import Path

# Allow `python init_database.py` from backend/
_BACKEND = Path(__file__).resolve().parent
if str(_BACKEND) not in sys.path:
    sys.path.insert(0, str(_BACKEND))


def _ensure_postgres_database_exists(url: str) -> None:
    from sqlalchemy import create_engine, text
    from sqlalchemy.engine.url import make_url

    parsed = make_url(url)
    if not parsed.drivername.startswith("postgresql"):
        return
    dbname = parsed.database
    if not dbname:
        raise SystemExit("PostgreSQL URL must include a database name.")
    admin = parsed.set(database="postgres")
    engine = create_engine(
        admin,
        pool_pre_ping=True,
        isolation_level="AUTOCOMMIT",
    )
    with engine.connect() as conn:
        row = conn.execute(
            text("SELECT 1 FROM pg_database WHERE datname = :name"),
            {"name": dbname},
        ).first()
        if row is None:
            # Identifier must be safe — db name from config is trusted literal
            conn.execute(text(f'CREATE DATABASE "{dbname}"'))
            print(f"Created PostgreSQL database: {dbname}")
        else:
            print(f"PostgreSQL database already exists: {dbname}")
    engine.dispose()


def main() -> None:
    from app.config import POSTGRES_DATABASE_URL, USE_SQLITE
    from app.database import engine
    from sqlmodel import SQLModel

    if USE_SQLITE:
        print(f"SQLite file: {_BACKEND / 'meditrack.db'} (or name from SQLITE_FILENAME)")
    else:
        _ensure_postgres_database_exists(POSTGRES_DATABASE_URL)

    from app import models  # noqa: F401 — register models

    SQLModel.metadata.create_all(engine)
    print("Tables ensured:", ", ".join(sorted(SQLModel.metadata.tables.keys())))


if __name__ == "__main__":
    main()
