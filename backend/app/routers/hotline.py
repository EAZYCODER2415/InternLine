from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.database import get_db_session
from app.schemas import (
    HotlineTicketOut,
    MessageOut,
    ReplyRequest,
    ReplyResponse,
    TicketUpdateRequest,
)
from app.services.telegram_client import TelegramRelayClient
from app.services.temp_chat_service import (
    get_temp_thread_messages,
    list_temp_threads,
    record_temp_hr_reply,
    update_temp_thread_status,
)
from app.ws_manager import ws_manager

router = APIRouter(prefix="/api/hotline", tags=["hotline"])


@router.get("/tickets", response_model=list[HotlineTicketOut])
async def list_hotline_tickets(
    status: str = Query(default="all", pattern="^(all|open|resolved)$"),
    session: AsyncSession = Depends(get_db_session),
) -> list[HotlineTicketOut]:
    """
    Returns user-initiated Telegram chats from the temporary Stage 2 `messages2` table.
    """
    return await list_temp_threads(session=session, status=status)


@router.get("/tickets/{ticket_id}/messages", response_model=list[MessageOut])
async def get_ticket_messages(
    ticket_id: str,
    mark_read: bool = Query(default=True),
    session: AsyncSession = Depends(get_db_session),
) -> list[MessageOut]:
    try:
        messages, ticket, had_unread = await get_temp_thread_messages(
            session=session,
            ticket_id=ticket_id,
            mark_read=mark_read,
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    if mark_read and had_unread:
        await ws_manager.broadcast("ticket.updated", ticket.model_dump(mode="json"))

    return messages


@router.post("/tickets/{ticket_id}/reply", response_model=ReplyResponse)
async def reply_to_ticket(
    ticket_id: str,
    payload: ReplyRequest,
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
) -> ReplyResponse:
    telegram_client = TelegramRelayClient(settings)
    try:
        message_out, ticket_out, relay = await record_temp_hr_reply(
            session=session,
            ticket_id=ticket_id,
            body=payload.body,
            telegram_client=telegram_client,
            sender_label=settings.hr_sender_label,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc

    await ws_manager.broadcast(
        "message.created",
        {
            "message": message_out.model_dump(mode="json"),
            "ticket": ticket_out.model_dump(mode="json"),
        },
    )

    return ReplyResponse(
        message=message_out,
        ticket=ticket_out,
        telegram_relayed=relay.relayed,
        status_notice=relay.status_notice,
    )


@router.patch("/tickets/{ticket_id}", response_model=HotlineTicketOut)
async def update_ticket_status(
    ticket_id: str,
    payload: TicketUpdateRequest,
    session: AsyncSession = Depends(get_db_session),
) -> HotlineTicketOut:
    try:
        serialized = await update_temp_thread_status(
            session=session,
            ticket_id=ticket_id,
            status=payload.status,
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    await ws_manager.broadcast("ticket.updated", serialized.model_dump(mode="json"))
    return serialized
