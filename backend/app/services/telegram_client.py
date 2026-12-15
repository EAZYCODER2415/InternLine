from __future__ import annotations

from dataclasses import dataclass
import httpx

from app.config import Settings


@dataclass
class RelayResult:
    relayed: bool
    telegram_message_id: int | None
    status_notice: str | None = None


class TelegramRelayClient:
    """Resilient outbound Telegram Bot API relay that never crashes if token or network fails."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    @property
    def is_configured(self) -> bool:
        return bool(self._settings.telegram_bot_token.strip())

    async def send_message(self, chat_id: int, text: str) -> RelayResult:
        token = self._settings.telegram_bot_token.strip()
        if not token:
            return RelayResult(
                relayed=False,
                telegram_message_id=None,
                status_notice=(
                    "Reply saved to database, but TELEGRAM_BOT_TOKEN is not configured yet "
                    "so it was not sent to Telegram."
                ),
            )

        url = f"https://api.telegram.org/bot{token}/sendMessage"
        payload = {"chat_id": chat_id, "text": text}

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.post(url, json=payload)

            data = response.json()
            if response.status_code == 200 and data.get("ok"):
                msg_id = data.get("result", {}).get("message_id")
                return RelayResult(relayed=True, telegram_message_id=msg_id)

            description = data.get("description") or f"HTTP {response.status_code}"
            return RelayResult(
                relayed=False,
                telegram_message_id=None,
                status_notice=f"Reply saved, but Telegram API rejected delivery: {description}",
            )
        except Exception as exc:
            return RelayResult(
                relayed=False,
                telegram_message_id=None,
                status_notice=f"Reply saved, but Telegram API could not be reached ({exc.__class__.__name__}).",
            )

    async def register_webhook(
        self,
        base_url: str,
        secret_token: str = "",
    ) -> tuple[bool, str]:
        """
        Automatically registers the Telegram Bot API webhook on startup (using Render's
        built-in RENDER_EXTERNAL_URL or WEBHOOK_BASE_URL) so no manual setWebhook step is needed.
        """
        token = self._settings.telegram_bot_token.strip()
        clean_base = base_url.strip().rstrip("/")
        if not token or not clean_base:
            return False, "Webhook auto-registration skipped (missing token or base URL)."

        webhook_url = f"{clean_base}/api/telegram/webhook"
        payload: dict[str, str] = {"url": webhook_url}
        clean_secret = secret_token.strip()
        if clean_secret:
            payload["secret_token"] = clean_secret

        url = f"https://api.telegram.org/bot{token}/setWebhook"
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.post(url, json=payload)
            data = response.json()
            if response.status_code == 200 and data.get("ok"):
                return True, f"Webhook active at {webhook_url}"
            description = data.get("description") or f"HTTP {response.status_code}"
            return False, f"Telegram setWebhook failed: {description}"
        except Exception as exc:
            return False, f"Telegram setWebhook unreachable ({exc.__class__.__name__})"

    async def mirror_to_hr_admin_group(self, text: str) -> None:
        """Optional HR Telegram Admin Group notification (controlled via HR_ADMIN_CHAT_ID)."""
        admin_chat = self._settings.hr_admin_chat_id.strip()
        if not admin_chat or not self.is_configured:
            return
        try:
            await self.send_message(int(admin_chat), text)
        except ValueError:
            return
