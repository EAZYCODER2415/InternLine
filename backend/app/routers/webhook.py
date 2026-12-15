from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.database import get_db_session
from app.schemas import InternalEventRequest
from app.services.telegram_client import TelegramRelayClient
from app.services.temp_chat_service import (
    handle_temp_start,
    handle_temp_stop,
    record_temp_inbound_message,
)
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
    Telegram Bot API webhook endpoint using the temporary standalone `messages2` table
    for Stage 2 live chat testing (leaves alumni / hotline_tickets / messages untouched).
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
    first_name = (sender.get("first_name") or "").strip()
    last_name = (sender.get("last_name") or "").strip()
    display_name = " ".join(part for part in [first_name, last_name] if part) or None
    tg_msg_id = message.get("message_id")

    if not text:
        return {"ok": True, "ignored": True}

    if text.startswith("/start"):
        welcome_text = await handle_temp_start(
            session=session,
            chat_id=chat_id,
            username=username,
            display_name=display_name,
        )
        await telegram_client.send_message(chat_id, welcome_text)
        return {"ok": True, "action": "start"}

    if text.startswith("/stop"):
        await handle_temp_stop(
            session=session,
            chat_id=chat_id,
            username=username,
            display_name=display_name,
        )
        await telegram_client.send_message(
            chat_id,
            f"You have opted out of {settings.app_name} messages per PDPA preferences. "
            "Send /start anytime if you'd like to rejoin.",
        )
        return {"ok": True, "action": "stop"}

    if text.startswith("/ask"):
        question = text[len("/ask") :].strip()
        if not question:
            await telegram_client.send_message(
                chat_id,
                "You're connected to the HR Hotline. Send your question as a normal message "
                "and our HR team will reply right here.",
            )
            return {"ok": True, "action": "ask_prompt"}
        text = question

    inbound = await record_temp_inbound_message(
        session=session,
        chat_id=chat_id,
        body=text,
        telegram_message_id=tg_msg_id if isinstance(tg_msg_id, int) else None,
        username=username,
        display_name=display_name,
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
            f"[HR Hotline] {inbound.ticket.alumni_name}:\n{inbound.message.body}"
        )

    return {"ok": True, "action": "message_recorded"}
