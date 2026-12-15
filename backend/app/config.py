from functools import lru_cache
from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = Field(default="InternLine", alias="APP_NAME")
    app_env: str = Field(default="production", alias="APP_ENV")
    bot_username: str = Field(default="internline_bot", alias="BOT_USERNAME")
    token_prefix: str = Field(default="il_", alias="TOKEN_PREFIX")

    database_url: str = Field(default="", alias="DATABASE_URL")
    bot_database_url: str = Field(default="", alias="BOT_DATABASE_URL")

    telegram_bot_token: str = Field(default="", alias="TELEGRAM_BOT_TOKEN")
    telegram_webhook_secret: str = Field(default="", alias="TELEGRAM_WEBHOOK_SECRET")
    webhook_base_url: str = Field(
        default="",
        validation_alias=AliasChoices("WEBHOOK_BASE_URL", "RENDER_EXTERNAL_URL"),
    )
    hr_admin_chat_id: str = Field(default="", alias="HR_ADMIN_CHAT_ID")

    cors_origins: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173",
        validation_alias=AliasChoices(
            "CORS_ORIGINS",
            "CORS_ORIGIN",
            "ALLOWED_ORIGINS",
            "FRONTEND_URL",
        ),
    )
    cors_origin_regex: str = Field(
        default="",
        alias="CORS_ORIGIN_REGEX",
    )

    internal_event_secret: str = Field(
        default="change-me-in-production",
        alias="INTERNAL_EVENT_SECRET",
    )
    backend_internal_url: str = Field(
        default="http://127.0.0.1:8000",
        alias="BACKEND_INTERNAL_URL",
    )
    hr_sender_label: str = Field(default="HR Team", alias="HR_SENDER_LABEL")

    @property
    def cors_origin_list(self) -> list[str]:
        origins: list[str] = []
        for raw in self.cors_origins.split(","):
            cleaned = raw.strip().strip('"').strip("'").rstrip("/")
            if cleaned:
                origins.append(cleaned)
        return origins

    @property
    def clean_bot_username(self) -> str:
        return self.bot_username.strip().lstrip("@") or "internline_bot"

    @property
    def effective_bot_database_url(self) -> str:
        return (self.bot_database_url or self.database_url).strip()


@lru_cache
def get_settings() -> Settings:
    return Settings()
