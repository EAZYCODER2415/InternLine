"""Initial Stage 2 schema: alumni, hotline_tickets, messages

Revision ID: 0001_stage2_init
Revises:
Create Date: 2026-12-15
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0001_stage2_init"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "alumni",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("full_name", sa.String(length=160), nullable=False),
        sa.Column("phone_normalized", sa.String(length=24), nullable=False),
        sa.Column("phone_masked", sa.String(length=24), nullable=False),
        sa.Column("institution", sa.String(length=40), nullable=False, server_default="Other"),
        sa.Column("institution_detail", sa.String(length=160), nullable=True),
        sa.Column("department", sa.String(length=120), nullable=False, server_default="General"),
        sa.Column("cohort_year", sa.String(length=40), nullable=False, server_default="2025"),
        sa.Column("onboarding_token", sa.String(length=64), nullable=False),
        sa.Column("token_consumed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("telegram_chat_id", sa.BigInteger(), nullable=True),
        sa.Column("telegram_username", sa.String(length=64), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="pending_outreach"),
        sa.Column("pdpa_consented_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("opted_out", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_alumni_phone_normalized", "alumni", ["phone_normalized"], unique=True)
    op.create_index("ix_alumni_onboarding_token", "alumni", ["onboarding_token"], unique=True)
    op.create_index("ix_alumni_telegram_chat_id", "alumni", ["telegram_chat_id"], unique=True)

    op.create_table(
        "hotline_tickets",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column(
            "alumni_id",
            sa.String(length=36),
            sa.ForeignKey("alumni.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="open"),
        sa.Column("last_message_preview", sa.String(length=240), nullable=False, server_default=""),
        sa.Column("unread_hr_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("last_message_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_hotline_tickets_alumni_id", "hotline_tickets", ["alumni_id"])
    op.create_index("ix_hotline_tickets_last_message_at", "hotline_tickets", ["last_message_at"])

    op.create_table(
        "messages",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column(
            "ticket_id",
            sa.String(length=36),
            sa.ForeignKey("hotline_tickets.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "alumni_id",
            sa.String(length=36),
            sa.ForeignKey("alumni.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("sender_role", sa.String(length=16), nullable=False),
        sa.Column("sender_label", sa.String(length=80), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("telegram_message_id", sa.BigInteger(), nullable=True),
        sa.Column("delivery_status", sa.String(length=24), nullable=False, server_default="delivered"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_messages_ticket_id", "messages", ["ticket_id"])
    op.create_index("ix_messages_alumni_id", "messages", ["alumni_id"])
    op.create_index("ix_messages_created_at", "messages", ["created_at"])


def downgrade() -> None:
    op.drop_table("messages")
    op.drop_table("hotline_tickets")
    op.drop_table("alumni")
