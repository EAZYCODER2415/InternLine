from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Alumni, HotlineTicket, Message, utc_now
from app.schemas import HotlineTicketOut, MessageOut
from app.services.telegram_client import RelayResult, TelegramRelayClient


def serialize_message(msg: Message) -> MessageOut:
    role = msg.sender_role if msg.sender_role in {"intern", "hr", "system"} else "system"
    return MessageOut(
        id=msg.id,
        ticket_id=msg.ticket_id,
        alumni_id=msg.alumni_id,
        sender_role=role,  # type: ignore[arg-type]
        sender_label=msg.sender_label,
        body=msg.body,
        telegram_message_id=msg.telegram_message_id,
        delivery_status=msg.delivery_status,
        created_at=msg.created_at,
    )


def serialize_ticket(ticket: HotlineTicket, alumni: Alumni) -> HotlineTicketOut:
    status = "resolved" if ticket.status == "resolved" else "open"
    return HotlineTicketOut(
        id=ticket.id,
        alumni_id=alumni.id,
        alumni_name=alumni.full_name,
        phone_masked=alumni.phone_masked,
        institution=alumni.institution,
        institution_detail=alumni.institution_detail,
        department=alumni.department,
        cohort_year=alumni.cohort_year,
        telegram_username=alumni.telegram_username,
        opted_out=alumni.opted_out,
        status=status,  # type: ignore[arg-type]
        last_message_preview=ticket.last_message_preview,
        unread_hr_count=ticket.unread_hr_count,
        last_message_at=ticket.last_message_at,
        created_at=ticket.created_at,
        resolved_at=ticket.resolved_at,
    )


@dataclass
class HandshakeResult:
    ok: bool
    message: str
    alumni: Alumni | None = None


async def _get_or_create_direct_telegram_user(
    session: AsyncSession,
    chat_id: int,
    username: str | None = None,
    display_name: str | None = None,
) -> Alumni:
    stmt = select(Alumni).where(Alumni.telegram_chat_id == chat_id)
    existing = (await session.execute(stmt)).scalar_one_or_none()
    clean_username = f"@{username.lstrip('@')}" if username else None

    if existing is not None:
        if clean_username and existing.telegram_username != clean_username:
            existing.telegram_username = clean_username
        return existing

    resolved_name = (
        (display_name or "").strip()
        or (clean_username if clean_username else None)
        or f"Telegram User {chat_id}"
    )

    now = utc_now()
    direct_user = Alumni(
        full_name=resolved_name[:160],
        phone_normalized=f"tg:{chat_id}",
        phone_masked="Telegram Direct",
        institution="Telegram",
        institution_detail=None,
        department="Direct Chat",
        cohort_year="Stage 2",
        onboarding_token=f"tg_{chat_id}",
        token_consumed_at=now,
        telegram_chat_id=chat_id,
        telegram_username=clean_username,
        status="linked",
        pdpa_consented_at=now,
        opted_out=False,
    )
    session.add(direct_user)
    await session.flush()
    return direct_user


async def handle_start_handshake(
    session: AsyncSession,
    token: str | None,
    chat_id: int,
    username: str | None,
    display_name: str | None = None,
) -> HandshakeResult:
    clean_username = f"@{username.lstrip('@')}" if username else None

    # Check if this Telegram account is already linked
    existing_stmt = select(Alumni).where(Alumni.telegram_chat_id == chat_id)
    existing_alumni = (await session.execute(existing_stmt)).scalar_one_or_none()

    if not token:
        if existing_alumni:
            if clean_username and existing_alumni.telegram_username != clean_username:
                existing_alumni.telegram_username = clean_username
            if existing_alumni.opted_out:
                existing_alumni.opted_out = False
                existing_alumni.pdpa_consented_at = utc_now()
                await session.commit()
                return HandshakeResult(
                    ok=True,
                    message=(
                        f"Welcome back, {existing_alumni.full_name}! Your messaging preferences "
                        "have been re-enabled. Send any message here to chat with HR."
                    ),
                    alumni=existing_alumni,
                )
            await session.commit()
            return HandshakeResult(
                ok=True,
                message=(
                    f"Hi {existing_alumni.full_name}! You're connected to the HR Hotline. "
                    "Send any message here and HR will reply directly in this chat."
                ),
                alumni=existing_alumni,
            )

        # Stage 2 direct start: allow any Telegram user who initiates /start to open a chat
        direct_user = await _get_or_create_direct_telegram_user(
            session=session,
            chat_id=chat_id,
            username=username,
            display_name=display_name,
        )
        await session.commit()
        await session.refresh(direct_user)
        return HandshakeResult(
            ok=True,
            message=(
                f"Hi {direct_user.full_name}, welcome to InternLine!\n\n"
                "PDPA Privacy Notice: Messages sent here are used for HR hotline support. "
                "Send /stop at any time to opt out.\n\n"
                "Type any message below to start chatting with HR."
            ),
            alumni=direct_user,
        )

    stmt = select(Alumni).where(Alumni.onboarding_token == token.strip())
    alumni = (await session.execute(stmt)).scalar_one_or_none()
    if alumni is None:
        return HandshakeResult(
            ok=False,
            message="This invite link is invalid or expired. Please contact HR for a fresh link.",
        )

    if alumni.token_consumed_at is not None and alumni.telegram_chat_id != chat_id:
        return HandshakeResult(
            ok=False,
            message="This single-use invite link has already been claimed by another Telegram account.",
        )

    now = utc_now()
    alumni.telegram_chat_id = chat_id
    alumni.telegram_username = clean_username
    alumni.token_consumed_at = alumni.token_consumed_at or now
    alumni.pdpa_consented_at = now
    alumni.opted_out = False
    if alumni.status == "pending_outreach":
        alumni.status = "linked"

    await session.commit()
    await session.refresh(alumni)
    return HandshakeResult(
        ok=True,
        message=(
            f"Hi {alumni.full_name}, you're verified!\n\n"
            "PDPA Privacy Notice: Your Telegram handle and hotline messages are used solely "
            "for alumni engagement and HR support. Send /stop at any time to opt out.\n\n"
            "Have a question for HR? Tap Talk to HR below or type /ask."
        ),
        alumni=alumni,
    )


async def handle_stop_opt_out(session: AsyncSession, chat_id: int) -> tuple[bool, Alumni | None]:
    stmt = select(Alumni).where(Alumni.telegram_chat_id == chat_id)
    alumni = (await session.execute(stmt)).scalar_one_or_none()
    if alumni is None:
        return False, None

    alumni.opted_out = True
    await session.commit()
    await session.refresh(alumni)
    return True, alumni


@dataclass
class InboundMessageResult:
    ok: bool
    reply_text: str | None = None
    ticket: HotlineTicketOut | None = None
    message: MessageOut | None = None


async def record_intern_message(
    session: AsyncSession,
    chat_id: int,
    body: str,
    telegram_message_id: int | None = None,
    username: str | None = None,
    display_name: str | None = None,
) -> InboundMessageResult:
    """
    Handles an inbound Telegram message initiated by a user.
    In Stage 2, any Telegram user who messages the bot first automatically opens a chat
    so HR can reply in real time (even before Stage 1 roster linkage in Stage 3).
    """
    text = body.strip()
    if not text:
        return InboundMessageResult(ok=False, reply_text="Please send a text message for HR.")

    alumni = await _get_or_create_direct_telegram_user(
        session=session,
        chat_id=chat_id,
        username=username,
        display_name=display_name,
    )

    if alumni.opted_out:
        return InboundMessageResult(
            ok=False,
            reply_text=(
                "You previously opted out via /stop. Send /start if you'd like to re-enable "
                "HR hotline messaging."
            ),
        )

    # Reuse the alumni's active open ticket if one exists, otherwise create a new open ticket
    ticket_stmt = (
        select(HotlineTicket)
        .where(HotlineTicket.alumni_id == alumni.id, HotlineTicket.status == "open")
        .order_by(HotlineTicket.last_message_at.desc())
        .limit(1)
    )
    ticket = (await session.execute(ticket_stmt)).scalar_one_or_none()

    now = utc_now()
    preview = text[:237] + "..." if len(text) > 240 else text

    if ticket is None:
        ticket = HotlineTicket(
            alumni_id=alumni.id,
            status="open",
            last_message_preview=preview,
            unread_hr_count=1,
            last_message_at=now,
            created_at=now,
        )
        session.add(ticket)
        await session.flush()
    else:
        ticket.last_message_preview = preview
        ticket.unread_hr_count += 1
        ticket.last_message_at = now
        ticket.resolved_at = None

    msg = Message(
        ticket_id=ticket.id,
        alumni_id=alumni.id,
        sender_role="intern",
        sender_label=alumni.full_name,
        body=text,
        telegram_message_id=telegram_message_id,
        delivery_status="received",
        created_at=now,
    )
    session.add(msg)

    alumni.status = "hotline_request"
    await session.commit()
    await session.refresh(ticket)
    await session.refresh(msg)
    await session.refresh(alumni)

    return InboundMessageResult(
        ok=True,
        ticket=serialize_ticket(ticket, alumni),
        message=serialize_message(msg),
    )


async def record_hr_reply(
    session: AsyncSession,
    ticket_id: str,
    body: str,
    telegram_client: TelegramRelayClient,
    sender_label: str,
) -> tuple[MessageOut, HotlineTicketOut, RelayResult]:
    text = body.strip()
    if not text:
        raise ValueError("Reply message cannot be empty.")

    ticket_stmt = select(HotlineTicket).where(HotlineTicket.id == ticket_id)
    ticket = (await session.execute(ticket_stmt)).scalar_one_or_none()
    if ticket is None:
        raise LookupError("Hotline conversation not found.")

    alumni_stmt = select(Alumni).where(Alumni.id == ticket.alumni_id)
    alumni = (await session.execute(alumni_stmt)).scalar_one_or_none()
    if alumni is None:
        raise LookupError("Associated alumni record not found.")

    if alumni.opted_out:
        raise PermissionError(
            "This alumni opted out via /stop. Outbound HR messages are disabled to comply with PDPA."
        )

    if alumni.telegram_chat_id is None:
        raise PermissionError(
            "Cannot send a Telegram reply because this user has not initiated a chat with the bot yet."
        )

    relay = await telegram_client.send_message(alumni.telegram_chat_id, text)

    now = utc_now()
    preview = text[:237] + "..." if len(text) > 240 else text
    msg = Message(
        ticket_id=ticket.id,
        alumni_id=alumni.id,
        sender_role="hr",
        sender_label=sender_label,
        body=text,
        telegram_message_id=relay.telegram_message_id,
        delivery_status="sent" if relay.relayed else "saved_not_relayed",
        created_at=now,
    )
    session.add(msg)

    ticket.status = "open"
    ticket.resolved_at = None
    ticket.unread_hr_count = 0
    ticket.last_message_preview = f"You: {preview}"[:240]
    ticket.last_message_at = now

    await session.commit()
    await session.refresh(msg)
    await session.refresh(ticket)

    return serialize_message(msg), serialize_ticket(ticket, alumni), relay
