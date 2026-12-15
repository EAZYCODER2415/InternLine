from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class ServiceCheckStatus(BaseModel):
    ok: bool
    message: str


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    app_name: str
    bot_username: str
    cors_origins: list[str] = Field(default_factory=list)
    database: ServiceCheckStatus
    telegram_bot: ServiceCheckStatus


class AlumniImportItem(BaseModel):
    full_name: str = Field(min_length=1, max_length=160)
    phone: str = Field(min_length=4, max_length=32)
    institution: str = Field(default="Other", max_length=40)
    institution_detail: str | None = Field(default=None, max_length=160)
    department: str = Field(default="General", max_length=120)
    cohort_year: str = Field(default="2025", max_length=40)
    onboarding_token: str | None = Field(default=None, max_length=64)


class AlumniImportRequest(BaseModel):
    records: list[AlumniImportItem] = Field(min_length=1)


class AlumniOut(BaseModel):
    id: str
    full_name: str
    phone_masked: str
    phone_normalized: str | None = None
    institution: str
    institution_detail: str | None = None
    department: str
    cohort_year: str
    onboarding_token: str
    deep_link_display: str
    deep_link_url: str
    telegram_username: str | None = None
    linked: bool
    status: str
    opted_out: bool
    updated_at: datetime


class AlumniImportResponse(BaseModel):
    imported: int
    updated: int
    skipped_invalid: int
    message: str


class MessageOut(BaseModel):
    id: str
    ticket_id: str
    alumni_id: str
    sender_role: Literal["intern", "hr", "system"]
    sender_label: str
    body: str
    telegram_message_id: int | None = None
    delivery_status: str
    created_at: datetime


class HotlineTicketOut(BaseModel):
    id: str
    alumni_id: str
    alumni_name: str
    phone_masked: str
    institution: str
    institution_detail: str | None = None
    department: str
    cohort_year: str
    telegram_username: str | None = None
    opted_out: bool
    status: Literal["open", "resolved"]
    last_message_preview: str
    unread_hr_count: int
    last_message_at: datetime
    created_at: datetime
    resolved_at: datetime | None = None


class ReplyRequest(BaseModel):
    body: str = Field(min_length=1, max_length=4000)


class ReplyResponse(BaseModel):
    message: MessageOut
    ticket: HotlineTicketOut
    telegram_relayed: bool
    status_notice: str | None = None


class TicketUpdateRequest(BaseModel):
    status: Literal["open", "resolved"]


class InternalEventRequest(BaseModel):
    event_type: Literal["message.created", "ticket.updated", "alumni.updated"]
    payload: dict
