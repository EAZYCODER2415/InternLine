-- Least-Privilege PostgreSQL Role for InternLine Telegram Bot Runtime
-- Run this once as your Neon/PostgreSQL database owner after applying Alembic migrations.
-- Replaces 'CHANGE_ME_STRONG_PASSWORD' with a strong generated password before executing.

DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'telegram_bot_role') THEN
        CREATE ROLE telegram_bot_role LOGIN PASSWORD 'CHANGE_ME_STRONG_PASSWORD';
    END IF;
END
$$;

-- Restrict schema access: no DDL creation rights, no superuser privileges
REVOKE CREATE ON SCHEMA public FROM telegram_bot_role;
GRANT USAGE ON SCHEMA public TO telegram_bot_role;

-- Strictly SELECT, INSERT, UPDATE on required Stage 2 tables (no DELETE or TRUNCATE)
REVOKE ALL PRIVILEGES ON TABLE alumni, hotline_tickets, messages, messages2 FROM telegram_bot_role;
GRANT SELECT, INSERT, UPDATE ON TABLE alumni, hotline_tickets, messages, messages2 TO telegram_bot_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO telegram_bot_role;
