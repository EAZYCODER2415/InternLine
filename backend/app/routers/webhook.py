from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.database import get_db_session
from app.schemas import InternalEventRequest
from app.services.hotline_service import (
    handle_start_handshake,
    handle_stop_opt_out,
    record_intern_message,
)
from app.services.telegram_client import TelegramRelayClient
from app.ws_manager import ws_manager

router = APIRouter(tags=["webhooks"])


@router.post("/api/internal/events")
async def receive_internal_event(
    payload: InternalEventRequest,
    x_internal_secret: str | None = Header(default=None),
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    """
    Receives signed realtime events from the standalone bot worker (bot/runner.py)
    and broadcasts them to connected HR Admin WebSockets.
    """
    if (x_internal_secret or "") != settings.internal_event_secret:
        raise HTTPException(status_code=401, detail="Invalid internal event secret.")

    await ws_manager.broadcast(payload.event_type, payload.payload)
    return {"ok": True, "listeners": ws_manager.active_count}


@router.post("/api/telegram/webhook")
async def telegram_webhook(
    update: dict[str, Any],
    x_telegram_bot_api_secret_token: str | None = Header(default=None),
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    """
    Production Telegram Bot API webhook endpoint (for Render Web Services).
    Validates optional TELEGRAM_WEBHOOK_SECRET and processes /start, /stop, /ask, and user messages.
    """
    expected_secret = settings.telegram_webhook_secret.strip()
    if expected_secret and (x_telegram_bot_api_secret_token or "") != expected_secret:
        raise HTTPException(status_code=401, detail="Invalid Telegram webhook secret token.")

    telegram_client = TelegramRelayClient(settings)

    message = update.get("message")
    if not isinstance(message, dict):
        return {"ok": True, "ignored": True}

    chat = message.get("chat") or {}
    chat_id = chat.get("id")
    if not isinstance(chat_id, int):
        return {"ok": True, "ignored": True}

    text = (message.get("text") or "").strip()
    sender = message.get("from") or {}
    username = sender.get("username")
    tg_msg_id = message.get("message_id")

    if not text:
        return {"ok": True, "ignored": True}

    if text.startswith("/start"):
        parts = text.split(maxsplit=1)
        token = parts[1].strip() if len(parts) > 1 else None
        result = await handle_start_handshake(session, token, chat_id, username)
        await telegram_client.send_message(chat_id, result.message)
        if result.ok and result.alumni:
            await ws_manager.broadcast(
                "alumni.updated",
                {
                    "id": result.alumni.id,
                    "status": result.alumni.status,
                    "telegram_username": result.alumni.telegram_username,
                    "linked": True,
                },
            )
        return {"ok": True, "action": "start", "linked": result.ok}

    if text.startswith("/stop"):
        found, alumni = await handle_stop_opt_out(session, chat_id)
        if found:
            await telegram_client.send_message(
                chat_id,
                f"You have opted out of {settings.app_name} messages per PDPA preferences. "
                "Send /start anytime if you'd like to rejoin.",
            )
            if alumni:
                await ws_manager.broadcast(
                    "alumni.updated",
                    {"id": alumni.id, "opted_out": True},
                )
        else:
            await telegram_client.send_message(chat_id, "No linked alumni profile was found.")
        return {"ok": True, "action": "stop"}

    if text.startswith("/ask"):
        question = text[len("/ask") :].strip()
        if not question:
            await telegram_client.send_message(
                chat_id,
                "You're now connected to the HR Hotline. Send your question as a normal message "
                "and our HR team will reply right here.",
            )
            return {"ok": True, "action": "ask_prompt"}
        text = question

    inbound = await record_intern_message(
        session=session,
        chat_id=chat_id,
        body=text,
        telegram_message_id=tg_msg_id if isinstance(tg_msg_id, int) else None,
    )

    if not inbound.ok:
        if inbound.reply_text:
            await telegram_client.send_message(chat_id, inbound.reply_text)
        return {"ok": True, "action": "rejected"}

    if inbound.message and inbound.ticket:
        await ws_manager.broadcast(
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

    return {"ok": True, "action": "message_recorded"}
