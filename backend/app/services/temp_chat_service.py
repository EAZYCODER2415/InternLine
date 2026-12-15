from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Message2, utc_now
from app.schemas import HotlineTicketOut, MessageOut
from app.services.telegram_client import RelayResult, TelegramRelayClient


def _clean_username(username: str | None) -> str | None:
    if not username:
        return None
    stripped = username.strip().lstrip("@")
    return f"@{stripped}" if stripped else None


def _resolve_display_name(
    chat_id: int,
    display_name: str | None,
    username: str | None,
) -> str:
    if display_name and display_name.strip():
        return display_name.strip()[:160]
    cleaned_user = _clean_username(username)
    if cleaned_user:
        return cleaned_user
    return f"Telegram User {chat_id}"


def _parse_chat_id(ticket_id: str) -> int:
    try:
        return int(ticket_id)
    except ValueError as exc:
        raise LookupError("Hotline conversation not found.") from exc


def _to_message_out(row: Message2) -> MessageOut:
    role = row.sender_role if row.sender_role in {"intern", "hr", "system"} else "system"
    chat_key = str(row.telegram_chat_id)
    return MessageOut(
        id=row.id,
        ticket_id=chat_key,
        alumni_id=chat_key,
        sender_role=role,  # type: ignore[arg-type]
        sender_label=row.sender_label,
        body=row.body,
        telegram_message_id=row.telegram_message_id,
        delivery_status=row.delivery_status,
        created_at=row.created_at,
    )


def _aggregate_thread(chat_id: int, rows: list[Message2]) -> HotlineTicketOut:
    first = rows[0]
    latest = rows[-1]

    # Pick most recent non-empty display name & username
    display_name = latest.display_name
    username = next((r.telegram_username for r in reversed(rows) if r.telegram_username), None)

    unread_count = sum(
        1 for r in rows if r.sender_role == "intern" and not r.is_read_by_hr
    )

    visible_rows = [r for r in rows if r.sender_role in {"intern", "hr"}]
    last_visible = visible_rows[-1] if visible_rows else latest
    preview_raw = last_visible.body
    if last_visible.sender_role == "hr":
        preview_raw = f"You: {preview_raw}"
    preview = preview_raw[:237] + "..." if len(preview_raw) > 240 else preview_raw

    status = "resolved" if latest.thread_status == "resolved" else "open"
    opted_out = any(r.opted_out for r in rows[-1:])

    chat_key = str(chat_id)
    return HotlineTicketOut(
        id=chat_key,
        alumni_id=chat_key,
        alumni_name=display_name,
        phone_masked="Telegram Direct",
        institution="Telegram",
        institution_detail=None,
        department="Direct Chat",
        cohort_year="Stage 2",
        telegram_username=username,
        opted_out=opted_out,
        status=status,  # type: ignore[arg-type]
        last_message_preview=preview,
        unread_hr_count=unread_count,
        last_message_at=last_visible.created_at,
        created_at=first.created_at,
        resolved_at=latest.created_at if status == "resolved" else None,
    )


async def handle_temp_start(
    session: AsyncSession,
    chat_id: int,
    username: str | None = None,
    display_name: str | None = None,
) -> str:
    """Re-enables messaging if previously opted out and welcomes the user without polluting alumni."""
    resolved_name = _resolve_display_name(chat_id, display_name, username)
    cleaned_user = _clean_username(username)

    await session.execute(
        update(Message2)
        .where(Message2.telegram_chat_id == chat_id)
        .values(
            opted_out=False,
            display_name=resolved_name,
            telegram_username=cleaned_user,
        )
    )
    await session.commit()

    return (
        f"Hi {resolved_name}, welcome to InternLine!\n\n"
        "PDPA Privacy Notice: Messages sent here are used for HR hotline support. "
        "Send /stop at any time to opt out.\n\n"
        "Type any message below to start chatting with HR."
    )


async def handle_temp_stop(
    session: AsyncSession,
    chat_id: int,
    username: str | None = None,
    display_name: str | None = None,
) -> bool:
    """Marks this Telegram chat opted out in messages2 per PDPA."""
    stmt = select(Message2).where(Message2.telegram_chat_id == chat_id).limit(1)
    existing = (await session.execute(stmt)).scalar_one_or_none()
    if existing is None:
        resolved_name = _resolve_display_name(chat_id, display_name, username)
        session.add(
            Message2(
                telegram_chat_id=chat_id,
                telegram_username=_clean_username(username),
                display_name=resolved_name,
                sender_role="system",
                sender_label="System",
                body="User opted out via /stop.",
                delivery_status="received",
                is_read_by_hr=True,
                thread_status="resolved",
                opted_out=True,
                created_at=utc_now(),
            )
        )
    else:
        await session.execute(
            update(Message2)
            .where(Message2.telegram_chat_id == chat_id)
            .values(opted_out=True)
        )

    await session.commit()
    return True


@dataclass
class TempInboundResult:
    ok: bool
    reply_text: str | None = None
    message: MessageOut | None = None
    ticket: HotlineTicketOut | None = None


async def record_temp_inbound_message(
    session: AsyncSession,
    chat_id: int,
    body: str,
    telegram_message_id: int | None = None,
    username: str | None = None,
    display_name: str | None = None,
) -> TempInboundResult:
    """
    Stores a user-initiated Telegram message strictly in messages2 (never touching
    alumni, hotline_tickets, or messages).
    """
    text = body.strip()
    if not text:
        return TempInboundResult(ok=False, reply_text="Please send a text message for HR.")

    existing_stmt = (
        select(Message2)
        .where(Message2.telegram_chat_id == chat_id)
        .order_by(Message2.created_at.asc())
    )
    existing_rows = list((await session.execute(existing_stmt)).scalars().all())

    if existing_rows and existing_rows[-1].opted_out:
        return TempInboundResult(
            ok=False,
            reply_text=(
                "You previously opted out via /stop. Send /start if you'd like to re-enable "
                "HR hotline messaging."
            ),
        )

    resolved_name = _resolve_display_name(chat_id, display_name, username)
    cleaned_user = _clean_username(username)

    if existing_rows:
        await session.execute(
            update(Message2)
            .where(Message2.telegram_chat_id == chat_id)
            .values(
                thread_status="open",
                display_name=resolved_name,
                telegram_username=cleaned_user or existing_rows[-1].telegram_username,
            )
        )
        for row in existing_rows:
            row.thread_status = "open"
            row.display_name = resolved_name
            if cleaned_user:
                row.telegram_username = cleaned_user

    msg = Message2(
        telegram_chat_id=chat_id,
        telegram_username=cleaned_user or (existing_rows[-1].telegram_username if existing_rows else None),
        display_name=resolved_name,
        sender_role="intern",
        sender_label=resolved_name,
        body=text,
        telegram_message_id=telegram_message_id,
        delivery_status="received",
        is_read_by_hr=False,
        thread_status="open",
        opted_out=False,
        created_at=utc_now(),
    )
    session.add(msg)
    await session.commit()
    await session.refresh(msg)

    all_rows = [*existing_rows, msg]
    return TempInboundResult(
        ok=True,
        message=_to_message_out(msg),
        ticket=_aggregate_thread(chat_id, all_rows),
    )


async def list_temp_threads(
    session: AsyncSession,
    status: str = "all",
) -> list[HotlineTicketOut]:
    stmt = select(Message2).order_by(Message2.created_at.asc())
    rows = (await session.execute(stmt)).scalars().all()

    grouped: dict[int, list[Message2]] = {}
    for row in rows:
        grouped.setdefault(row.telegram_chat_id, []).append(row)

    threads: list[HotlineTicketOut] = []
    for chat_id, chat_rows in grouped.items():
        # Only list threads that have at least one actual user/HR message
        if not any(r.sender_role in {"intern", "hr"} for r in chat_rows):
            continue
        ticket = _aggregate_thread(chat_id, chat_rows)
        if status != "all" and ticket.status != status:
            continue
        threads.append(ticket)

    threads.sort(key=lambda t: t.last_message_at, reverse=True)
    return threads


async def get_temp_thread_messages(
    session: AsyncSession,
    ticket_id: str,
    mark_read: bool = True,
) -> tuple[list[MessageOut], HotlineTicketOut, bool]:
    chat_id = _parse_chat_id(ticket_id)
    stmt = (
        select(Message2)
        .where(Message2.telegram_chat_id == chat_id)
        .order_by(Message2.created_at.asc())
    )
    rows = list((await session.execute(stmt)).scalars().all())
    if not rows:
        raise LookupError("Hotline conversation not found.")

    had_unread = any(r.sender_role == "intern" and not r.is_read_by_hr for r in rows)
    if mark_read and had_unread:
        await session.execute(
            update(Message2)
            .where(Message2.telegram_chat_id == chat_id, Message2.is_read_by_hr.is_(False))
            .values(is_read_by_hr=True)
        )
        await session.commit()
        for row in rows:
            row.is_read_by_hr = True

    ticket = _aggregate_thread(chat_id, rows)
    visible = [_to_message_out(r) for r in rows if r.sender_role in {"intern", "hr", "system"}]
    return visible, ticket, had_unread


async def record_temp_hr_reply(
    session: AsyncSession,
    ticket_id: str,
    body: str,
    telegram_client: TelegramRelayClient,
    sender_label: str,
) -> tuple[MessageOut, HotlineTicketOut, RelayResult]:
    text = body.strip()
    if not text:
        raise ValueError("Reply message cannot be empty.")

    chat_id = _parse_chat_id(ticket_id)
    stmt = (
        select(Message2)
        .where(Message2.telegram_chat_id == chat_id)
        .order_by(Message2.created_at.asc())
    )
    rows = list((await session.execute(stmt)).scalars().all())
    if not rows:
        raise LookupError("Hotline conversation not found.")

    latest = rows[-1]
    if latest.opted_out:
        raise PermissionError(
            "This user opted out via /stop. Outbound HR messages are disabled to comply with PDPA."
        )

    relay = await telegram_client.send_message(chat_id, text)

    await session.execute(
        update(Message2)
        .where(Message2.telegram_chat_id == chat_id)
        .values(is_read_by_hr=True, thread_status="open")
    )
    for row in rows:
        row.is_read_by_hr = True
        row.thread_status = "open"

    msg = Message2(
        telegram_chat_id=chat_id,
        telegram_username=latest.telegram_username,
        display_name=latest.display_name,
        sender_role="hr",
        sender_label=sender_label,
        body=text,
        telegram_message_id=relay.telegram_message_id,
        delivery_status="sent" if relay.relayed else "saved_not_relayed",
        is_read_by_hr=True,
        thread_status="open",
        opted_out=False,
        created_at=utc_now(),
    )
    session.add(msg)
    await session.commit()
    await session.refresh(msg)

    all_rows = [*rows, msg]
    return _to_message_out(msg), _aggregate_thread(chat_id, all_rows), relay


async def update_temp_thread_status(
    session: AsyncSession,
    ticket_id: str,
    status: str,
) -> HotlineTicketOut:
    chat_id = _parse_chat_id(ticket_id)
    stmt = (
        select(Message2)
        .where(Message2.telegram_chat_id == chat_id)
        .order_by(Message2.created_at.asc())
    )
    rows = list((await session.execute(stmt)).scalars().all())
    if not rows:
        raise LookupError("Hotline conversation not found.")

    update_values: dict[str, object] = {"thread_status": status}
    if status == "resolved":
        update_values["is_read_by_hr"] = True

    await session.execute(
        update(Message2)
        .where(Message2.telegram_chat_id == chat_id)
        .values(**update_values)
    )
    await session.commit()

    for row in rows:
        row.thread_status = status
        if status == "resolved":
            row.is_read_by_hr = True

    return _aggregate_thread(chat_id, rows)
