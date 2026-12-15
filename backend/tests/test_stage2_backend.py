from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import get_settings
from app.database import Base, db_manager, normalize_async_database_url
from app.main import create_app
from app.services.phone import generate_deterministic_token, normalize_sg_phone


def test_neon_url_normalization():
    raw = "postgres://user:pass@ep-cool-123.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
    url, connect_args = normalize_async_database_url(raw)
    assert url.startswith("postgresql+asyncpg://")
    assert "sslmode" not in url
    assert "channel_binding" not in url
    assert connect_args == {"ssl": "require"}


def test_phone_and_deterministic_token():
    norm, masked = normalize_sg_phone("9123-4567")
    assert norm == "+65 9123 4567"
    assert masked == "+65 9*** 4567"

    tok1 = generate_deterministic_token(norm, "il_")
    tok2 = generate_deterministic_token(norm, "il_")
    assert tok1 == tok2
    assert tok1.startswith("il_")
    assert len(tok1) == 11


def test_graceful_degraded_status_without_database(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "")
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "")
    get_settings.cache_clear()

    app = create_app()
    with TestClient(app) as client:
        root_res = client.get("/")
        assert root_res.status_code == 200
        assert root_res.json()["status"] == "running"
        assert client.head("/").status_code == 200

        res = client.get("/api/health")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "degraded"
        assert data["database"]["ok"] is False
        assert "DATABASE_URL" in data["database"]["message"]
        assert data["telegram_bot"]["ok"] is False

        # DB endpoints return clear 503 status message instead of crashing with 500
        tickets_res = client.get("/api/hotline/tickets")
        assert tickets_res.status_code == 503
        assert "DATABASE_URL" in tickets_res.json()["detail"]

    get_settings.cache_clear()


@pytest.mark.asyncio
async def test_full_stage2_hotline_lifecycle(monkeypatch, tmp_path):
    db_file = tmp_path / "test_stage2.db"
    db_url = f"sqlite+aiosqlite:///{db_file.as_posix()}"

    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "")
    monkeypatch.setenv("TELEGRAM_WEBHOOK_SECRET", "test-secret")
    monkeypatch.setenv("INTERNAL_EVENT_SECRET", "internal-secret")
    get_settings.cache_clear()

    engine = create_async_engine(db_url)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    await engine.dispose()

    app = create_app()
    with TestClient(app) as client:
        # 1. Health reports DB connected, bot token not yet set
        health = client.get("/api/health").json()
        assert health["database"]["ok"] is True
        assert health["telegram_bot"]["ok"] is False
        assert health["status"] == "degraded"

        # 2. Import cohort records from Stage 1
        imp = client.post(
            "/api/alumni/import",
            json={
                "records": [
                    {
                        "full_name": "Aisha Binte Rahman",
                        "phone": "+65 9142 3810",
                        "institution": "Polytechnic",
                        "institution_detail": "Ngee Ann Polytechnic",
                        "department": "Digital & AI",
                        "cohort_year": "2025 S2",
                    },
                    {
                        "full_name": "Invalid Contact",
                        "phone": "61234567",
                    },
                ]
            },
        )
        assert imp.status_code == 200
        assert imp.json()["imported"] == 1
        assert imp.json()["skipped_invalid"] == 1

        alumni_list = client.get("/api/alumni").json()
        assert len(alumni_list) == 1
        aisha = alumni_list[0]
        assert aisha["phone_masked"] == "+65 9*** 3810"
        assert aisha["phone_normalized"] is None
        token = aisha["onboarding_token"]

        # 3. Initially zero chats (bots cannot start chats before users initiate!)
        assert client.get("/api/hotline/tickets").json() == []

        # 4. Webhook rejects wrong secret
        bad_secret = client.post(
            "/api/telegram/webhook",
            json={"message": {"chat": {"id": 1001}, "text": f"/start {token}"}},
            headers={"X-Telegram-Bot-Api-Secret-Token": "wrong"},
        )
        assert bad_secret.status_code == 401

        # 5. User initiates /start <token>
        start_res = client.post(
            "/api/telegram/webhook",
            json={
                "message": {
                    "message_id": 10,
                    "chat": {"id": 1001},
                    "from": {"username": "aisharahman"},
                    "text": f"/start {token}",
                }
            },
            headers={"X-Telegram-Bot-Api-Secret-Token": "test-secret"},
        )
        assert start_res.status_code == 200
        assert start_res.json()["linked"] is True

        # Single-use token cannot be claimed by another chat_id
        hijack = client.post(
            "/api/telegram/webhook",
            json={
                "message": {
                    "message_id": 11,
                    "chat": {"id": 9999},
                    "from": {"username": "stranger"},
                    "text": f"/start {token}",
                }
            },
            headers={"X-Telegram-Bot-Api-Secret-Token": "test-secret"},
        )
        assert hijack.json()["linked"] is False

        # 6. User initiates hotline chat via Telegram message + WebSocket listener receives live event
        with client.websocket_connect("/ws/hotline") as ws:
            welcome = ws.receive_json()
            assert welcome["type"] == "system.connected"

            inbound = client.post(
                "/api/telegram/webhook",
                json={
                    "message": {
                        "message_id": 12,
                        "chat": {"id": 1001},
                        "from": {"username": "aisharahman"},
                        "text": "Hi HR, are there full-time Digital & AI roles opening next quarter?",
                    }
                },
                headers={"X-Telegram-Bot-Api-Secret-Token": "test-secret"},
            )
            assert inbound.status_code == 200
            assert inbound.json()["action"] == "message_recorded"

            ws_event = ws.receive_json()
            assert ws_event["type"] == "message.created"
            assert ws_event["payload"]["message"]["sender_role"] == "intern"
            ticket_id = ws_event["payload"]["ticket"]["id"]

            # 7. Ticket appears in hotline list with unread count = 1
            tickets = client.get("/api/hotline/tickets").json()
            assert len(tickets) == 1
            assert tickets[0]["unread_hr_count"] == 1
            assert tickets[0]["phone_masked"] == "+65 9*** 3810"

            # 8. Opening messages marks read
            msgs = client.get(f"/api/hotline/tickets/{ticket_id}/messages").json()
            assert len(msgs) == 1
            assert msgs[0]["body"].startswith("Hi HR")
            # Consume ticket.updated broadcast from mark_read
            read_event = ws.receive_json()
            assert read_event["type"] == "ticket.updated"
            assert read_event["payload"]["unread_hr_count"] == 0

            # 9. HR replies (saves cleanly with status notice since token is empty)
            reply = client.post(
                f"/api/hotline/tickets/{ticket_id}/reply",
                json={"body": "Hi Aisha! Yes, applications open next month."},
            )
            assert reply.status_code == 200
            reply_data = reply.json()
            assert reply_data["message"]["sender_role"] == "hr"
            assert reply_data["telegram_relayed"] is False
            assert "TELEGRAM_BOT_TOKEN" in (reply_data["status_notice"] or "")

            hr_ws_event = ws.receive_json()
            assert hr_ws_event["type"] == "message.created"
            assert hr_ws_event["payload"]["message"]["sender_role"] == "hr"

        # 10. Resolve & reopen ticket
        resolved = client.patch(
            f"/api/hotline/tickets/{ticket_id}",
            json={"status": "resolved"},
        )
        assert resolved.status_code == 200
        assert resolved.json()["status"] == "resolved"

        # 11. User opts out via /stop -> HR reply is blocked per PDPA
        stop_res = client.post(
            "/api/telegram/webhook",
            json={
                "message": {
                    "message_id": 15,
                    "chat": {"id": 1001},
                    "text": "/stop",
                }
            },
            headers={"X-Telegram-Bot-Api-Secret-Token": "test-secret"},
        )
        assert stop_res.status_code == 200

        blocked_reply = client.post(
            f"/api/hotline/tickets/{ticket_id}/reply",
            json={"body": "Follow up message"},
        )
        assert blocked_reply.status_code == 403
        assert "PDPA" in blocked_reply.json()["detail"]

    await db_manager.dispose()
    get_settings.cache_clear()


@pytest.mark.asyncio
async def test_auto_creates_tables_on_empty_database(monkeypatch, tmp_path):
    db_file = tmp_path / "fresh_empty.db"
    db_url = f"sqlite+aiosqlite:///{db_file.as_posix()}"

    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "")
    get_settings.cache_clear()

    # Boot app directly against a brand-new empty DB without running Alembic or create_all manually
    app = create_app()
    with TestClient(app) as client:
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["database"]["ok"] is True

        tickets = client.get("/api/hotline/tickets")
        assert tickets.status_code == 200
        assert tickets.json() == []

    await db_manager.dispose()
    get_settings.cache_clear()
