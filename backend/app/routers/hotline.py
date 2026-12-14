from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.database import get_db_session
from app.models import Alumni, HotlineTicket, Message, utc_now
from app.schemas import (
    HotlineTicketOut,
    MessageOut,
    ReplyRequest,
    ReplyResponse,
    TicketUpdateRequest,
)
from app.services.hotline_service import (
    record_hr_reply,
    serialize_message,
    serialize_ticket,
)
from app.services.telegram_client import TelegramRelayClient
from app.ws_manager import ws_manager

router = APIRouter(prefix="/api/hotline", tags=["hotline"])


@router.get("/tickets", response_model=list[HotlineTicketOut])
async def list_hotline_tickets(
    status: str = Query(default="all", pattern="^(all|open|resolved)$"),
    session: AsyncSession = Depends(get_db_session),
) -> list[HotlineTicketOut]:
    """
    Returns only user-initiated hotline chats (ex-interns who messaged the Telegram bot first).
    """
    stmt = (
        select(HotlineTicket, Alumni)
        .join(Alumni, HotlineTicket.alumni_id == Alumni.id)
        .order_by(HotlineTicket.last_message_at.desc())
    )
    if status != "all":
        stmt = stmt.where(HotlineTicket.status == status)

    rows = (await session.execute(stmt)).all()
    return [serialize_ticket(ticket, alumni) for ticket, alumni in rows]


@router.get("/tickets/{ticket_id}/messages", response_model=list[MessageOut])
async def get_ticket_messages(
    ticket_id: str,
    mark_read: bool = Query(default=True),
    session: AsyncSession = Depends(get_db_session),
) -> list[MessageOut]:
    ticket_stmt = select(HotlineTicket).where(HotlineTicket.id == ticket_id)
    ticket = (await session.execute(ticket_stmt)).scalar_one_or_none()
    if ticket is None:
        raise HTTPException(status_code=404, detail="Hotline conversation not found.")

    msg_stmt = (
        select(Message)
        .where(Message.ticket_id == ticket_id)
        .order_by(Message.created_at.asc())
    )
    messages = (await session.execute(msg_stmt)).scalars().all()

    if mark_read and ticket.unread_hr_count > 0:
        ticket.unread_hr_count = 0
        await session.commit()
        alumni = (
            await session.execute(select(Alumni).where(Alumni.id == ticket.alumni_id))
        ).scalar_one_or_none()
        if alumni:
            await ws_manager.broadcast(
                "ticket.updated",
                serialize_ticket(ticket, alumni).model_dump(mode="json"),
            )

    return [serialize_message(msg) for msg in messages]


@router.post("/tickets/{ticket_id}/reply", response_model=ReplyResponse)
async def reply_to_ticket(
    ticket_id: str,
    payload: ReplyRequest,
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
) -> ReplyResponse:
    telegram_client = TelegramRelayClient(settings)
    try:
        message_out, ticket_out, relay = await record_hr_reply(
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
    ticket_stmt = select(HotlineTicket).where(HotlineTicket.id == ticket_id)
    ticket = (await session.execute(ticket_stmt)).scalar_one_or_none()
    if ticket is None:
        raise HTTPException(status_code=404, detail="Hotline conversation not found.")

    alumni_stmt = select(Alumni).where(Alumni.id == ticket.alumni_id)
    alumni = (await session.execute(alumni_stmt)).scalar_one_or_none()
    if alumni is None:
        raise HTTPException(status_code=404, detail="Associated alumni record not found.")

    ticket.status = payload.status
    ticket.resolved_at = utc_now() if payload.status == "resolved" else None
    if payload.status == "resolved":
        ticket.unread_hr_count = 0
        if alumni.status == "hotline_request":
            alumni.status = "linked"
    else:
        alumni.status = "hotline_request"

    await session.commit()
    await session.refresh(ticket)
    await session.refresh(alumni)

    serialized = serialize_ticket(ticket, alumni)
    await ws_manager.broadcast("ticket.updated", serialized.model_dump(mode="json"))
    return serialized
