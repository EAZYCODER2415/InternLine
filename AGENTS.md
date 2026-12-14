# AGENTS.md — InternBridge

Guidance for AI coding agents working in the **InternBridge** (`intern-bridge`) repository.

## 1. Project Overview

- **Repository / Project Name:** `intern-bridge` (`InternBridge`)
- **Brand & Working Pilot Title:** InternBridge
- **Mission:** Bridge 600+ former JC, Polytechnic, and ITE interns from HR phone-number rosters (`+65`) into an active, verified Telegram alumni community via a hybrid outreach pipeline, conversational questionnaire, two-way HR hotline, and controlled group onboarding.
- **Core Constraint:** HR's source roster contains Singapore mobile numbers (`+65`) without Telegram usernames or `chat_id`s, and the Telegram Bot API forbids bots from initiating DMs to users who have not first interacted with the bot.
- **Fork-Friendly Architecture Rule:** Use **InternBridge** (`intern-bridge`) as the default brand across the repository, UI, and documentation so anyone can fork and adopt it cleanly. Keep organization-specific copy, bot handles (e.g. `@internbridge_bot`), department lists, colors, and group identifiers isolated in configuration/environment variables and theme tokens so downstream forks can white-label the system without touching core logic.

## 2. Target Users & Core Flows

1. **Ex-Intern (Primary End User — Ages 17–24, JC / Poly / ITE Alumni):**
   - Receives a personalized deep-link (`https://t.me/<bot>?start=<onboarding_token>`) via SMS, WhatsApp, or email.
   - Taps **Start** in Telegram, reviews the PDPA notice (with `/stop` opt-out), and binds their Telegram `chat_id` and `@username` to their HR record.
   - Completes a 4–5 step inline-button career prospect questionnaire (education/NS status, graduation timeline, preferred department, full-time/internship interest).
   - Can escalate questions to HR via `/ask` or "Chat with HR" hotline mode without seeing personal HR phone numbers.
   - Receives a single-use, expiring Telegram group invite link upon verified survey completion.
2. **HR Administrator / Bot Operator (Secondary User):**
   - Uploads `.csv` / `.xlsx` alumni rosters, monitors real-time linkage and survey metrics, filters prospects by institution and status, replies to active hotline threads from a unified web inbox, and manages group invites.

## 3. Core Tech Stack

| Layer | Technology | Responsibility |
| --- | --- | --- |
| **Bot Runtime & Webhook Engine** | Python 3.11+ (`python-telegram-bot` v21+ or `aiogram` 3) | Async conversational FSM, inline keyboards (`InlineKeyboardMarkup`), hotline message relay, Telegram Bot API calls (`setWebhook`, `createChatInviteLink`). |
| **Backend REST & Realtime API** | FastAPI + Uvicorn | HR Admin Dashboard API, WebSockets/SSE for live hotline chat, CSV/XLSX roster ingestion (`pandas` / `openpyxl`), token generation, Telegram webhook callbacks. |
| **Database** | PostgreSQL (Neon serverless or self-hosted enterprise Postgres) | Normalized `alumni`, `messages`, `hotline_tickets`, survey responses, and onboarding token state with strict RBAC. |
| **HR Admin Frontend** | React + Vite + Tailwind CSS | Minimal enterprise SaaS dashboard; Stage 1 uses SheetJS / PapaParse for client-side `.xlsx`/`.csv` roster parsing. |
| **Deployment Targets** | Render / Railway (Backend + Bot) & Vercel (Frontend), or internal cloud/on-premise containers | Keep deployments container-friendly and configurable via environment variables. |

### Workspace Layout & Verification Commands (Stages 1 & 2 Scaffolded)

- `frontend/` — React 19 + Vite + TypeScript + Tailwind CSS v4 HR Admin Dashboard & Telegram-Style Hotline Chat (`xlsx`, `papaparse`, `lucide-react`, `vitest`).
  - Brand & API config: `frontend/src/config/brand.ts` and `frontend/.env.example` (`VITE_APP_NAME`, `VITE_BOT_USERNAME`, `VITE_TOKEN_PREFIX`, `VITE_API_BASE_URL`).
  - Navigation & Chat UI: `SidebarNav.tsx` (slide-in drawer toggled by the `IB` icon: `Dashboard`, `Chat`, plus `Settings` / `Login / Signup` placeholders), `ChatPage.tsx` (Telegram-style two-way chat for user-initiated conversations only, with graceful offline/degraded status banners).
  - Commands:
    - Install: `npm --prefix frontend install`
    - Dev server: `npm --prefix frontend run dev`
    - Unit tests: `npm --prefix frontend test`
    - Typecheck & build: `npm --prefix frontend run build`
- `backend/` — `uv`-managed Python 3.11+ FastAPI REST/WebSocket API, SQLAlchemy 2.0 async + Alembic PostgreSQL/Neon migrations, and standalone `python-telegram-bot` v21+ runtime.
  - Env template: `backend/.env.example` (`DATABASE_URL`, `BOT_DATABASE_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `HR_ADMIN_CHAT_ID`, `CORS_ORIGINS`, `INTERNAL_EVENT_SECRET`).
  - Least-privilege DB role SQL: `backend/sql/create_bot_role.sql` (`telegram_bot_role` granted only `SELECT`, `INSERT`, `UPDATE`).
  - Commands:
    - Install: `uv sync --directory backend`
    - Run migrations (Neon/Postgres): `uv run --directory backend alembic upgrade head`
    - Start FastAPI + WebSocket server: `uv run --directory backend uvicorn app.main:app --host 0.0.0.0 --port 8000`
    - Start standalone polling bot worker: `uv run --directory backend python -m bot.runner`
    - Run tests: `uv run --directory backend pytest -v`

> **Note:** Update this section as Stage 3 (scheduled outreach dispatcher & questionnaire FSM) and Stage 4 (controlled group onboarding) are added.

## 4. 4-Stage Vertical-Slice Roadmap

Build and verify one vertical slice at a time. Avoid prematurely coupling unbuilt stages, while keeping clean interfaces so later stages plug in smoothly.

1. **Stage 1 — Cohort Ingestion & Analytics Dashboard (Frontend MVP):**
   - React + Vite + Tailwind CSS with client-side `.xlsx` / `.csv` parsing (SheetJS / PapaParse).
   - Empty-state upload dropzone transitioning into the cohort analytics dashboard (`Total Cohort`, `Linked on TG` progress bar, `Notification / Hotline Requests`, `Survey Completion Rate`).
   - Masked phone numbers (`+65 9*** 1234`) and deterministic `onboarding_token` deep-link preview/generation.
2. **Stage 2 — Telegram Bot & Real-Time HR Hotline Web Chat:**
   - Standalone Python bot runtime + FastAPI backend + PostgreSQL (`alumni`, `messages`, `hotline_tickets`) + React live chat UI via WebSockets or SSE.
   - Bidirectional hotline relay allowing HR to inspect active threads and reply to ex-interns through the bot identity.
3. **Stage 3 — Scheduled Outreach Connector & Questionnaire FSM:**
   - Connects the Stage 1 alumni roster to the Stage 2 backend (`pandas` / `openpyxl` ingestion, `+65` normalization, deduplication).
   - Scheduled, rate-limited outreach dispatch (configurable batch sizes and daily send limits; SSIR-registered Sender ID requirement for Singapore SMS).
   - Automated PDPA consent prompt + `/stop` opt-out on `/start`, followed by an inline-button conversational FSM capturing education/NS status, graduation date, preferred department (configurable per organization), and full-time/internship interest.
4. **Stage 4 — Controlled Community Group Onboarding:**
   - Leak-proof Telegram group onboarding using `createChatInviteLink` with `member_limit=1` and expiration timers, issued **only** after identity binding and survey completion.

## 5. End-to-End Lifecycle & Integration Rules

- **Phone Normalization & Deduplication:** Normalize Singapore mobile numbers to `+65` format and deduplicate records on roster ingestion.
- **Token Handshake:** Generate a unique, single-use `onboarding_token` per roster record. `/start <token>` must validate token state, bind `telegram_chat_id` and `telegram_username`, invalidate/consume the token, and mark the record `Linked`.
- **Rate-Limited Outreach Dispatch:** Never blast all 600+ contacts simultaneously. Support configurable batch sizes, scheduling, and daily sending caps. For Singapore SMS, require a corporate Sender ID registered under **Singapore's SMS Sender ID Registry (SSIR)** to prevent telco `Likely-SCAM` warnings/filtering.
- **Controlled Group Invites:** Never reuse static group invite links. Always call `createChatInviteLink` with `member_limit=1` and a bounded expiry, gated on verified identity + completed survey.

## 6. UI/UX Design System

Follow a clean, utilitarian enterprise SaaS aesthetic inspired by Linear and modern operations dashboards: crisp `1px` borders, generous whitespace, high-contrast typography, and zero visual clutter.

- **Typography:** `Inter` for UI/body text; `JetBrains Mono` for phone numbers, tokens, and technical identifiers.
- **Color Tokens:**
  - Canvas background: `#F8FAFC` (Cool Slate Off-White)
  - Elevated surfaces / cards: `#FFFFFF` (Pure White)
  - Borders / dividers (`1px`): `#E2E8F0`
  - Brand primary: `#5B2C83` / `#6D28D9` (InternBridge Purple/Violet — configurable via theme tokens)
  - Urgent escalation accent: `#DC2626` (Alert Red)
  - Semantic status pills:
    - `#10B981` (Emerald) — `Linked & Surveyed`
    - `#F59E0B` (Amber) — `Pending Handshake`
    - `#2563EB` (Blue) — `Active Hotline Ticket`
- **Dashboard Layout (Asymmetric Split-View):**
  - **Top KPI & Filter Bar:** Real-time metrics (`Total Cohort`, `% Linked on Telegram`, `Surveys Completed`, `Open Hotline Threads`) with instant filters by institution (`JC`, `Polytechnic`, `ITE`) and status.
  - **Left Roster Table (60% width):** Searchable list showing Name, Masked Phone (`+65 9*** 1234`), Institution, Department, Survey Status, and quick actions (`Copy Deep-Link`, `Send Group Invite`).
  - **Right Hotline & Profile Drawer (40% width):** Selected intern's questionnaire responses on top; live two-way Telegram thread below for real-time HR replies.
- **Telegram Bot UX (Mobile):** Zero-jargon prompts, large tappable inline buttons to avoid free-text fatigue, and a persistent `[Talk to HR]` / `[Join Alumni Group]` menu.

## 7. Privacy, PDPA & Security Requirements

Treat privacy and security as non-negotiable defaults across every stage:

- **Singapore PDPA Consent & Opt-Out:** Display an explicit privacy notice and opt-out mechanism (`/stop`) on the `/start` screen before collecting survey responses or issuing group invitations. Respect opt-out flags across all outreach and messaging paths.
- **PII Masking:** Mask phone numbers (e.g. `+65 9*** 1234` or `+65 **** 1234`) by default in standard dashboard tables and views. Never expose HR staff personal phone numbers to ex-interns.
- **Least-Privilege Database Access:** Run the Telegram bot runtime under a dedicated restricted PostgreSQL role (`telegram_bot_role`) granted only `SELECT`, `INSERT`, and `UPDATE` on required tables—never superuser/admin credentials or destructive DDL/bulk-delete privileges.
- **Data Minimization & Retention:** Persist only structured survey fields and active hotline threads; do not store raw Telegram chat logs indefinitely.
- **Secrets & Test Data Hygiene:** Never commit `.env` files, bot tokens, database URLs, SMS API keys, or real HR spreadsheets containing PII. Use synthetic/anonymized mock data for local development, screenshots, and automated tests.

## 8. Open Discovery Items (Keep Configurable)

The following operational choices are pending confirmation from HR—design these boundaries via config, schema-driven definitions, or adapters rather than hardcoding assumptions:

1. **Roster Schema:** Exact `.xlsx` / `.csv` / HRIS column headers (e.g. Full Name, Phone Number, Email, Institution, Internship Period, Assigned Department) — support flexible column mapping during ingestion.
2. **First-Touch Outreach Channel:** SMS, WhatsApp Business API, or Email — abstract behind a swappable outreach dispatcher interface.
3. **Questionnaire Schema:** Final 4–6 survey questions and whether resume/CV upload is included — define survey steps declaratively rather than hardcoding state transitions deeply in handlers.
4. **Hotline Routing:** Web dashboard only vs. also mirroring to a private HR Telegram group/topic — make Telegram admin-group mirroring optional via config.
5. **Hosting Environment:** Managed cloud (Vercel + Render/Railway + Neon) vs. internal cloud/on-premise containers — avoid vendor lock-in and support containerized deployment via standard env vars.

## 9. Agent Working Conventions

- **Keep changes scoped:** Match the active implementation stage; do not introduce backend infrastructure during a Stage 1 frontend-only task unless explicitly requested.
- **Prefer explicit schemas and validation:** Validate uploaded rosters, webhook payloads, phone formats, and token transitions strictly at system boundaries.
- **Verify before finishing:** Run typechecks, linters, builds, and unit/integration tests relevant to the modified layer once tooling is present.
- **Maintain documentation:** Whenever new services, directories, environment variables, or scripts are added, update this `AGENTS.md` and keep an `.env.example` in sync.
