from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import get_settings
from app.database import db_manager, normalize_async_database_url
from app.main import create_app
from app.models import Alumni, HotlineTicket, Message, Message2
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

        tickets_res = client.get("/api/hotline/tickets")
        assert tickets_res.status_code == 503
        assert "DATABASE_URL" in tickets_res.json()["detail"]

    get_settings.cache_clear()


@pytest.mark.asyncio
async def test_auto_creates_tables_on_empty_database(monkeypatch, tmp_path):
    db_file = tmp_path / "fresh_empty.db"
    db_url = f"sqlite+aiosqlite:///{db_file.as_posix()}"

    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "")
    get_settings.cache_clear()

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


@pytest.mark.asyncio
async def test_messages2_isolated_stage2_chat_lifecycle(monkeypatch, tmp_path):
    db_file = tmp_path / "messages2_stage2.db"
    db_url = f"sqlite+aiosqlite:///{db_file.as_posix()}"

    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "")
    monkeypatch.setenv("TELEGRAM_WEBHOOK_SECRET", "test-secret")
    get_settings.cache_clear()

    app = create_app()
    with TestClient(app) as client:
        # 1. Webhook rejects wrong secret
        bad_secret = client.post(
            "/api/telegram/webhook",
            json={"message": {"chat": {"id": 555001}, "text": "/start"}},
            headers={"X-Telegram-Bot-Api-Secret-Token": "wrong"},
        )
        assert bad_secret.status_code == 401

        # 2. Initially zero user-initiated chats
        assert client.get("/api/hotline/tickets").json() == []

        # 3. User sends /start then a direct message -> stored strictly in messages2 & pushed over WS
        start_res = client.post(
            "/api/telegram/webhook",
            json={
                "message": {
                    "message_id": 10,
                    "chat": {"id": 555001},
                    "from": {"first_name": "Thames", "last_name": "Lim", "username": "thames_test"},
                    "text": "/start",
                }
            },
            headers={"X-Telegram-Bot-Api-Secret-Token": "test-secret"},
        )
        assert start_res.status_code == 200
        assert start_res.json()["action"] == "start"

        with client.websocket_connect("/ws/hotline") as ws:
            assert ws.receive_json()["type"] == "system.connected"

            inbound = client.post(
                "/api/telegram/webhook",
                json={
                    "message": {
                        "message_id": 12,
                        "chat": {"id": 555001},
                        "from": {
                            "first_name": "Thames",
                            "last_name": "Lim",
                            "username": "thames_test",
                        },
                        "text": "Hello bot, testing messages2 live chat!",
                    }
                },
                headers={"X-Telegram-Bot-Api-Secret-Token": "test-secret"},
            )
            assert inbound.status_code == 200
            assert inbound.json()["action"] == "message_recorded"

            ws_event = ws.receive_json()
            assert ws_event["type"] == "message.created"
            assert ws_event["payload"]["ticket"]["alumni_name"] == "Thames Lim"
            assert ws_event["payload"]["ticket"]["telegram_username"] == "@thames_test"
            ticket_id = ws_event["payload"]["ticket"]["id"]
            assert ticket_id == "555001"

            # 4. Ticket appears in list with unread_hr_count = 1
            tickets = client.get("/api/hotline/tickets").json()
            assert len(tickets) == 1
            assert tickets[0]["unread_hr_count"] == 1

            # 5. Opening messages marks read & broadcasts ticket.updated
            msgs = client.get(f"/api/hotline/tickets/{ticket_id}/messages").json()
            assert len(msgs) == 1
            assert msgs[0]["body"] == "Hello bot, testing messages2 live chat!"
            read_event = ws.receive_json()
            assert read_event["type"] == "ticket.updated"
            assert read_event["payload"]["unread_hr_count"] == 0

            # 6. HR replies -> persisted in messages2 & pushed over WS
            reply = client.post(
                f"/api/hotline/tickets/{ticket_id}/reply",
                json={"body": "Hi Thames! Replying live from InternLine."},
            )
            assert reply.status_code == 200
            reply_data = reply.json()
            assert reply_data["message"]["sender_role"] == "hr"
            assert reply_data["telegram_relayed"] is False
            assert "TELEGRAM_BOT_TOKEN" in (reply_data["status_notice"] or "")

            hr_ws_event = ws.receive_json()
            assert hr_ws_event["type"] == "message.created"
            assert hr_ws_event["payload"]["message"]["sender_role"] == "hr"

        # 7. Resolve thread
        resolved = client.patch(
            f"/api/hotline/tickets/{ticket_id}",
            json={"status": "resolved"},
        )
        assert resolved.status_code == 200
        assert resolved.json()["status"] == "resolved"

        # 8. User sends /stop -> PDPA blocks further HR replies
        stop_res = client.post(
            "/api/telegram/webhook",
            json={
                "message": {
                    "message_id": 20,
                    "chat": {"id": 555001},
                    "text": "/stop",
                }
            },
            headers={"X-Telegram-Bot-Api-Secret-Token": "test-secret"},
        )
        assert stop_res.status_code == 200

        blocked = client.post(
            f"/api/hotline/tickets/{ticket_id}/reply",
            json={"body": "Should be blocked"},
        )
        assert blocked.status_code == 403
        assert "PDPA" in blocked.json()["detail"]

    # 9. Verify production tables (alumni, hotline_tickets, messages) were NEVER written to!
    engine = create_async_engine(db_url)
    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession)
    async with session_factory() as session:
        alumni_count = (await session.execute(select(func.count()).select_from(Alumni))).scalar_one()
        tickets_count = (await session.execute(select(func.count()).select_from(HotlineTicket))).scalar_one()
        prod_msgs_count = (await session.execute(select(func.count()).select_from(Message))).scalar_one()
        temp_msgs_count = (await session.execute(select(func.count()).select_from(Message2))).scalar_one()

        assert alumni_count == 0
        assert tickets_count == 0
        assert prod_msgs_count == 0
        assert temp_msgs_count == 2

    await engine.dispose()
    await db_manager.dispose()
    get_settings.cache_clear()


@pytest.mark.asyncio
async def test_alumni_import_remains_intact(monkeypatch, tmp_path):
    db_file = tmp_path / "alumni_import.db"
    db_url = f"sqlite+aiosqlite:///{db_file.as_posix()}"

    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "")
    get_settings.cache_clear()

    app = create_app()
    with TestClient(app) as client:
        imp = client.post(
            "/api/alumni/import",
            json={
                "records": [
                    {
                        "full_name": "Aisha Binte Rahman",
                        "phone": "+65 9142 3810",
                        "institution": "Polytechnic",
                        "department": "Digital & AI",
                    },
                    {
                        "full_name": "Bad Landline",
                        "phone": "61234567",
                    },
                ]
            },
        )
        assert imp.status_code == 200
        assert imp.json()["imported"] == 1
        assert imp.json()["skipped_invalid"] == 1

        rows = client.get("/api/alumni").json()
        assert len(rows) == 1
        assert rows[0]["phone_masked"] == "+65 9*** 3810"
        assert rows[0]["phone_normalized"] is None

    await db_manager.dispose()
    get_settings.cache_clear()
