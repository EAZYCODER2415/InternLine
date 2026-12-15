from __future__ import annotations

from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import db_manager
from app.routers import alumni, hotline, webhook
from app.schemas import HealthResponse, ServiceCheckStatus
from app.ws_manager import ws_manager

logger = logging.getLogger("internline.api")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    db_manager.configure(settings.database_url)
    if db_manager.is_configured:
        await db_manager.ensure_tables()
        ok, msg = await db_manager.check_connection()
        if ok:
            logger.info("InternLine API started — %s", msg)
        else:
            logger.warning("InternLine API started in degraded mode — %s", msg)
    else:
        logger.warning(
            "InternLine API started without DATABASE_URL configured. "
            "Health endpoint will report degraded status until Neon PostgreSQL is configured."
        )

    if not settings.telegram_bot_token.strip():
        logger.warning(
            "TELEGRAM_BOT_TOKEN is not set — inbound/outbound Telegram relay is paused until configured."
        )

    yield
    await db_manager.dispose()


def create_app() -> FastAPI:
    settings = get_settings()
    application = FastAPI(
        title=f"{settings.app_name} API",
        version="0.2.0",
        lifespan=lifespan,
    )

    cors_origins = settings.cors_origin_list
    cors_regex = settings.cors_origin_regex.strip() or None
    if "*" in cors_origins:
        cors_origins = []
        cors_regex = ".*"

    application.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins,
        allow_origin_regex=cors_regex,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(alumni.router)
    application.include_router(hotline.router)
    application.include_router(webhook.router)

    @application.api_route("/", methods=["GET", "HEAD"], tags=["system"])
    async def root() -> dict[str, str]:
        current = get_settings()
        return {
            "service": f"{current.app_name} API",
            "status": "running",
            "health": "/api/health",
        }

    @application.get("/api/health", response_model=HealthResponse, tags=["system"])
    async def health_check() -> HealthResponse:
        current = get_settings()
        db_ok, db_msg = await db_manager.check_connection()
        bot_configured = bool(current.telegram_bot_token.strip())
        bot_msg = (
            f"Telegram Bot @{current.clean_bot_username} token configured."
            if bot_configured
            else "TELEGRAM_BOT_TOKEN is not set yet. Set it in Render env vars to relay live Telegram chats."
        )
        overall = "ok" if (db_ok and bot_configured) else "degraded"
        return HealthResponse(
            status=overall,
            app_name=current.app_name,
            bot_username=current.clean_bot_username,
            cors_origins=current.cors_origin_list,
            database=ServiceCheckStatus(ok=db_ok, message=db_msg),
            telegram_bot=ServiceCheckStatus(ok=bot_configured, message=bot_msg),
        )

    @application.websocket("/ws/hotline")
    async def hotline_websocket(websocket: WebSocket) -> None:
        await ws_manager.connect(websocket)
        try:
            await websocket.send_json(
                {
                    "type": "system.connected",
                    "payload": {
                        "message": "Connected to InternLine live hotline stream.",
                        "database_configured": db_manager.is_configured,
                    },
                }
            )
            while True:
                # Keep socket alive and respond to lightweight client pings
                data = await websocket.receive_text()
                if data == "ping":
                    await websocket.send_text("pong")
        except WebSocketDisconnect:
            ws_manager.disconnect(websocket)
        except Exception:
            ws_manager.disconnect(websocket)

    return application


app = create_app()
