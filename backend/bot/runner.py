from __future__ import annotations

import logging
import sys

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from telegram.ext import ApplicationBuilder, CallbackQueryHandler, CommandHandler, MessageHandler, filters

from app.config import get_settings
from app.database import normalize_async_database_url
from bot.handlers import build_bot_handlers

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("internbridge.bot.runner")


def main() -> None:
    settings = get_settings()

    if not settings.telegram_bot_token.strip():
        logger.error(
            "TELEGRAM_BOT_TOKEN is not set. Configure TELEGRAM_BOT_TOKEN in backend/.env "
            "or Render environment variables before starting the standalone bot worker."
        )
        sys.exit(0)

    raw_db_url = settings.effective_bot_database_url
    if not raw_db_url:
        logger.error(
            "BOT_DATABASE_URL / DATABASE_URL is not set. Configure your Neon PostgreSQL "
            "connection string (ideally using telegram_bot_role) before starting the bot worker."
        )
        sys.exit(0)

    async_url, connect_args = normalize_async_database_url(raw_db_url)
    engine = create_async_engine(async_url, pool_pre_ping=True, connect_args=connect_args)
    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    handlers = build_bot_handlers(session_factory, settings)

    app = ApplicationBuilder().token(settings.telegram_bot_token.strip()).build()
    app.add_handler(CommandHandler("start", handlers["start"]))
    app.add_handler(CommandHandler("stop", handlers["stop"]))
    app.add_handler(CommandHandler("ask", handlers["ask"]))
    app.add_handler(CallbackQueryHandler(handlers["callback"]))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handlers["text"]))

    logger.info(
        "Starting %s Telegram bot (@%s) in polling mode...",
        settings.app_name,
        settings.clean_bot_username,
    )
    app.run_polling(drop_pending_updates=False)


if __name__ == "__main__":
    main()
