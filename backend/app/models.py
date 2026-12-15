from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Alumni(Base):
    __tablename__ = "alumni"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    phone_normalized: Mapped[str] = mapped_column(String(24), unique=True, index=True, nullable=False)
    phone_masked: Mapped[str] = mapped_column(String(24), nullable=False)
    institution: Mapped[str] = mapped_column(String(40), nullable=False, default="Other")
    institution_detail: Mapped[str | None] = mapped_column(String(160), nullable=True)
    department: Mapped[str] = mapped_column(String(120), nullable=False, default="General")
    cohort_year: Mapped[str] = mapped_column(String(40), nullable=False, default="2025")

    onboarding_token: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    token_consumed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    telegram_chat_id: Mapped[int | None] = mapped_column(BigInteger, unique=True, index=True, nullable=True)
    telegram_username: Mapped[str | None] = mapped_column(String(64), nullable=True)

    status: Mapped[str] = mapped_column(String(32), nullable=False, default="pending_outreach")
    pdpa_consented_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    opted_out: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    tickets: Mapped[list[HotlineTicket]] = relationship(
        "HotlineTicket", back_populates="alumni", order_by="desc(HotlineTicket.last_message_at)"
    )


class HotlineTicket(Base):
    __tablename__ = "hotline_tickets"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    alumni_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("alumni.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="open")
    last_message_preview: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    unread_hr_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_message_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    alumni: Mapped[Alumni] = relationship("Alumni", back_populates="tickets")
    messages: Mapped[list[Message]] = relationship(
        "Message", back_populates="ticket", order_by="asc(Message.created_at)"
    )


class Message(Base):
    __tablename__ = "messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    ticket_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("hotline_tickets.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    alumni_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("alumni.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    sender_role: Mapped[str] = mapped_column(String(16), nullable=False)  # intern | hr | system
    sender_label: Mapped[str] = mapped_column(String(80), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    telegram_message_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    delivery_status: Mapped[str] = mapped_column(String(24), nullable=False, default="delivered")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, index=True
    )

    ticket: Mapped[HotlineTicket] = relationship("HotlineTicket", back_populates="messages")


class Message2(Base):
    """
    Temporary standalone Stage 2 chat table (zero foreign keys to alumni/hotline_tickets/messages).
    Allows live Telegram <-> Web Chat testing without writing test rows into production tables;
    can be cleanly dropped once HR approves and Stage 3 connects real rosters.
    """

    __tablename__ = "messages2"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    telegram_chat_id: Mapped[int] = mapped_column(BigInteger, index=True, nullable=False)
    telegram_username: Mapped[str | None] = mapped_column(String(64), nullable=True)
    display_name: Mapped[str] = mapped_column(String(160), nullable=False)
    sender_role: Mapped[str] = mapped_column(String(16), nullable=False)  # intern | hr | system
    sender_label: Mapped[str] = mapped_column(String(80), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    telegram_message_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    delivery_status: Mapped[str] = mapped_column(String(24), nullable=False, default="delivered")
    is_read_by_hr: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    thread_status: Mapped[str] = mapped_column(String(24), nullable=False, default="open")
    opted_out: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, index=True
    )
