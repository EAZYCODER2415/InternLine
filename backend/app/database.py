from __future__ import annotations

from collections.abc import AsyncGenerator
import logging
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from fastapi import HTTPException
from sqlalchemy import inspect, text
from sqlalchemy.exc import ProgrammingError
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

logger = logging.getLogger("internline.db")


class Base(DeclarativeBase):
    pass


def normalize_async_database_url(raw_url: str) -> tuple[str, dict[str, Any]]:
    """
    Normalizes PostgreSQL / Neon URLs for SQLAlchemy + asyncpg without crashing on
    standard libpq query params such as sslmode=require or channel_binding=require.
    """
    cleaned = raw_url.strip()
    if not cleaned:
        return "", {}

    if cleaned.startswith("sqlite"):
        return cleaned, {}

    if cleaned.startswith("postgres://"):
        cleaned = "postgresql+asyncpg://" + cleaned[len("postgres://") :]
    elif cleaned.startswith("postgresql://"):
        cleaned = "postgresql+asyncpg://" + cleaned[len("postgresql://") :]

    parts = urlsplit(cleaned)
    query_items = parse_qsl(parts.query, keep_blank_values=True)
    connect_args: dict[str, Any] = {}
    filtered_query: list[tuple[str, str]] = []

    for key, value in query_items:
        lower_key = key.lower()
        if lower_key == "sslmode":
            if value.lower() in {"require", "verify-ca", "verify-full", "prefer"}:
                connect_args["ssl"] = "require"
            continue
        if lower_key == "channel_binding":
            continue
        filtered_query.append((key, value))

    # Neon hosts always require TLS
    if "neon.tech" in (parts.hostname or "") and "ssl" not in connect_args:
        connect_args["ssl"] = "require"

    rebuilt = urlunsplit(
        (parts.scheme, parts.netloc, parts.path, urlencode(filtered_query), parts.fragment)
    )
    return rebuilt, connect_args


class DatabaseManager:
    def __init__(self) -> None:
        self.engine: AsyncEngine | None = None
        self.session_factory: async_sessionmaker[AsyncSession] | None = None
        self.last_error: str | None = None
        self.configured_url: str = ""

    @property
    def is_configured(self) -> bool:
        return self.engine is not None and self.session_factory is not None

    def configure(self, raw_url: str) -> None:
        self.last_error = None
        self.configured_url = raw_url.strip()
        if not self.configured_url:
            self.engine = None
            self.session_factory = None
            self.last_error = (
                "DATABASE_URL is not configured. Set your Neon PostgreSQL connection string "
                "in environment variables to enable live persistence."
            )
            return

        try:
            async_url, connect_args = normalize_async_database_url(self.configured_url)
            engine_kwargs: dict[str, Any] = {
                "pool_pre_ping": True,
                "connect_args": connect_args,
            }
            self.engine = create_async_engine(async_url, **engine_kwargs)
            self.session_factory = async_sessionmaker(
                bind=self.engine,
                class_=AsyncSession,
                expire_on_commit=False,
            )
        except Exception as exc:  # pragma: no cover - defensive boot guard
            self.engine = None
            self.session_factory = None
            self.last_error = f"Invalid DATABASE_URL configuration: {exc}"

    async def ensure_tables(self) -> tuple[bool, str]:
        """
        Idempotently creates any missing tables (alumni, hotline_tickets, messages)
        on startup without dropping or modifying existing data.
        """
        if not self.is_configured or self.engine is None:
            return False, self.last_error or "DATABASE_URL is not configured."

        try:
            import app.models  # noqa: F401 - register ORM models on Base.metadata

            async with self.engine.begin() as conn:
                await conn.run_sync(Base.metadata.create_all)
            self.last_error = None
            logger.info("Verified database tables exist (created any missing tables).")
            return True, "Database tables verified."
        except Exception as exc:
            logger.warning(
                "Could not auto-create database tables (%s). If using a restricted role, "
                "ensure migrations were run with owner credentials.",
                exc.__class__.__name__,
            )
            return False, f"Table initialization warning: {exc.__class__.__name__}"

    async def check_connection(self) -> tuple[bool, str]:
        if not self.is_configured or self.engine is None:
            return False, self.last_error or "DATABASE_URL is not configured."

        try:
            async with self.engine.connect() as conn:
                await conn.execute(text("SELECT 1"))
                has_tables = await conn.run_sync(
                    lambda sync_conn: inspect(sync_conn).has_table("alumni")
                    and inspect(sync_conn).has_table("messages2")
                )
            if not has_tables:
                self.last_error = (
                    "Connected to database, but tables are not created yet. "
                    "Run 'alembic upgrade head' before starting the server."
                )
                return False, self.last_error
            self.last_error = None
            return True, "Connected to database."
        except Exception as exc:
            logger.exception("Database health check failed")
            self.last_error = f"Database unreachable: {exc.__class__.__name__}"
            return False, self.last_error

    async def dispose(self) -> None:
        if self.engine is not None:
            await self.engine.dispose()
            self.engine = None
            self.session_factory = None


db_manager = DatabaseManager()


async def get_db_session() -> AsyncGenerator[AsyncSession, None]:
    if not db_manager.is_configured or db_manager.session_factory is None:
        raise HTTPException(
            status_code=503,
            detail=db_manager.last_error
            or "Database is not configured yet. Configure DATABASE_URL on Render to enable live data.",
        )

    try:
        async with db_manager.session_factory() as session:
            yield session
    except HTTPException:
        raise
    except ProgrammingError as exc:
        logger.exception("Database schema error (likely missing Alembic migrations)")
        raise HTTPException(
            status_code=503,
            detail="Database tables are missing. Run 'alembic upgrade head' against Neon PostgreSQL.",
        ) from exc
    except Exception as exc:
        logger.exception("Database session error")
        raise HTTPException(
            status_code=503,
            detail=f"Database connection error ({exc.__class__.__name__}). Please verify Neon PostgreSQL availability.",
        ) from exc
