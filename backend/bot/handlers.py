from __future__ import annotations

import logging
from typing import Any

import httpx
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from telegram import InlineKeyboardButton, InlineKeyboardMarkup, Message, Update
from telegram.ext import ContextTypes

from app.config import Settings
from app.services.hotline_service import (
    handle_start_handshake,
    handle_stop_opt_out,
    record_intern_message,
)
from app.services.telegram_client import TelegramRelayClient

logger = logging.getLogger("internbridge.bot")


def _main_menu_keyboard() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [InlineKeyboardButton(text="Talk to HR", callback_data="hotline:start")],
        ]
    )


async def _notify_api(settings: Settings, event_type: str, payload: dict[str, Any]) -> None:
    """Forwards live bot events to FastAPI's WebSocket hub without ever crashing the bot."""
    base_url = settings.backend_internal_url.rstrip("/")
    if not base_url:
        return

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            await client.post(
                f"{base_url}/api/internal/events",
                json={"event_type": event_type, "payload": payload},
                headers={"X-Internal-Secret": settings.internal_event_secret},
            )
    except Exception as exc:
        logger.warning("Could not notify FastAPI WebSocket hub (%s): %s", event_type, exc)


def build_bot_handlers(
    session_factory: async_sessionmaker[AsyncSession],
    settings: Settings,
):
    telegram_client = TelegramRelayClient(settings)

    async def start_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        if not update.effective_chat or not update.message:
            return

        token = context.args[0].strip() if context.args else None
        username = update.effective_user.username if update.effective_user else None

        try:
            async with session_factory() as session:
                result = await handle_start_handshake(
                    session=session,
                    token=token,
                    chat_id=update.effective_chat.id,
                    username=username,
                )
        except Exception as exc:
            logger.error("Database error during /start: %s", exc)
            await update.message.reply_text(
                "Our system is temporarily unavailable. Please try again in a few moments."
            )
            return

        await update.message.reply_text(
            result.message,
            reply_markup=_main_menu_keyboard() if result.ok else None,
        )

        if result.ok and result.alumni:
            await _notify_api(
                settings,
                "alumni.updated",
                {
                    "id": result.alumni.id,
                    "status": result.alumni.status,
                    "telegram_username": result.alumni.telegram_username,
                    "linked": True,
                },
            )

    async def stop_command(update: Update, _context: ContextTypes.DEFAULT_TYPE) -> None:
        if not update.effective_chat or not update.message:
            return

        try:
            async with session_factory() as session:
                found, alumni = await handle_stop_opt_out(session, update.effective_chat.id)
        except Exception as exc:
            logger.error("Database error during /stop: %s", exc)
            await update.message.reply_text(
                "Unable to update preferences right now. Please try again shortly."
            )
            return

        if found:
            await update.message.reply_text(
                f"You have opted out of {settings.app_name} messages per Singapore PDPA preferences. "
                "Send /start anytime if you wish to re-enable messages."
            )
            if alumni:
                await _notify_api(
                    settings,
                    "alumni.updated",
                    {"id": alumni.id, "opted_out": True},
                )
        else:
            await update.message.reply_text("No linked alumni profile was found for this account.")

    async def ask_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        if not update.effective_chat or not update.message:
            return

        inline_question = " ".join(context.args).strip() if context.args else ""
        if not inline_question:
            await update.message.reply_text(
                "You're connected to the HR Hotline. Type your question below and an HR "
                "coordinator will reply directly in this chat."
            )
            return

        await _handle_hotline_text(
            update=update,
            text=inline_question,
            session_factory=session_factory,
            settings=settings,
            telegram_client=telegram_client,
        )

    async def button_callback(update: Update, _context: ContextTypes.DEFAULT_TYPE) -> None:
        query = update.callback_query
        if not query:
            return
        await query.answer()
        if query.data == "hotline:start" and isinstance(query.message, Message):
            await query.message.reply_text(
                "HR Hotline is active — type your message below and our HR team will reply here."
            )

    async def text_message(update: Update, _context: ContextTypes.DEFAULT_TYPE) -> None:
        if not update.effective_chat or not update.message or not update.message.text:
            return
        await _handle_hotline_text(
            update=update,
            text=update.message.text,
            session_factory=session_factory,
            settings=settings,
            telegram_client=telegram_client,
        )

    return {
        "start": start_command,
        "stop": stop_command,
        "ask": ask_command,
        "callback": button_callback,
        "text": text_message,
    }


async def _handle_hotline_text(
    update: Update,
    text: str,
    session_factory: async_sessionmaker[AsyncSession],
    settings: Settings,
    telegram_client: TelegramRelayClient,
) -> None:
    assert update.effective_chat is not None
    assert update.message is not None

    try:
        async with session_factory() as session:
            inbound = await record_intern_message(
                session=session,
                chat_id=update.effective_chat.id,
                body=text,
                telegram_message_id=update.message.message_id,
            )
    except Exception as exc:
        logger.error("Database error recording hotline message: %s", exc)
        await update.message.reply_text(
            "Sorry, we couldn't deliver your message right now. Please try again in a moment."
        )
        return

    if not inbound.ok:
        if inbound.reply_text:
            await update.message.reply_text(inbound.reply_text)
        return

    if inbound.message and inbound.ticket:
        await _notify_api(
            settings,
            "message.created",
            {
                "message": inbound.message.model_dump(mode="json"),
                "ticket": inbound.ticket.model_dump(mode="json"),
            },
        )
        await telegram_client.mirror_to_hr_admin_group(
            f"[HR Hotline] {inbound.ticket.alumni_name} ({inbound.ticket.phone_masked}):\n"
            f"{inbound.message.body}"
        )
