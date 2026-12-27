# CivicPulse

**Every Voice Matters. Every Issue Gets a Voice.**

> Global voice-first civic intelligence platform built for the **International Twilio Voice AI Hackathon** — transforming natural citizen phone conversations into structured, deduplicated, department-routed civic action.

---

## Key Highlights

- **Genuine Twilio Voice & ConversationRelay Integration** — `POST /api/voice/incoming` with `X-Twilio-Signature` validation returning TwiML `<Connect><ConversationRelay>` connected to a live dual-protocol WebSocket server (`/ws/voice`).
- **Interactive Browser Voice AI Simulator** — Zero-cost live WebSocket voice demo (Web Speech API STT/TTS + text fallback + quick scenarios) displaying real-time conversation state and **live backend tool executions** against the database.
- **6 Validated Database-Backed Voice AI Tools**:
  - `create_complaint()`
  - `get_complaint()`
  - `search_similar_complaints()`
  - `get_department()`
  - `assign_department()`
  - `update_complaint_status()` *(enforces human-in-the-loop: AI cannot mark tickets `resolved` or `rejected`)*
- **Multilingual & Safety-First** — English and Hindi/Hinglish out of the box with auto script detection. Life-safety emergencies escalate immediately to the configured regional emergency number (`112`, `911`, `999`, etc.) and never fabricate dispatch.
- **Full Admin Dashboard (8 Pages)** — Overview, Complaint Management (search/filter/sort/pagination/history/audit trail), Interactive Leaflet + OpenStreetMap Map (clustering, category markers, legend), Departments, Privacy-Masked Citizens, AI Insights Playground, Recharts Analytics, and Regional Settings.
- **₹0 Local-First Architecture** — Runs out of the box with zero paid API keys. Seamlessly upgrades to **Supabase PostgreSQL**, **Twilio Voice**, and **free-tier Gemini / local Ollama**.

---

## Repository Structure

```
civicpulse/
  apps/
    web/                 # Next.js 14 + React + TypeScript + Tailwind + Recharts + Leaflet
    server/              # Node.js + Express + TypeScript + ws + Twilio SDK + Zod
      tests/             # Vitest unit & integration suite
  packages/
    shared/              # Shared TypeScript types, Zod schemas, rules, utilities
  supabase/
    migrations/          # Complete 12-table PostgreSQL schema with FKs, indexes & RLS
    seed.sql             # Demonstration seed configuration
  docs/
    ARCHITECTURE.md      # System & ER diagrams + Voice AI guardrails
    API.md               # REST & WebSocket API reference
    SETUP_TWILIO_SUPABASE.md
  scripts/
    dev.mjs              # Concurrent dev launcher
    verify-e2e.mjs       # Live API smoke test
  .env.example
```

---

## Quick Start (₹0 Local Demo Mode)

```bash
# 1. Install workspace dependencies
npm install

# 2. (Optional) Copy environment template
cp .env.example .env

# 3. Build shared types & run test suite
npm test

# 4. Launch backend (port 4000) and frontend (port 3000) together
npm run dev
```

Open:
- Landing Page: `http://localhost:3000`
- Interactive Voice AI Simulator: `http://localhost:3000/voice-demo`
- Admin Dashboard Login: `http://localhost:3000/login` (use **Demo Admin** or **Demo Operator** button)
- Backend Health Check: `http://localhost:4000/api/health`

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start backend (`:4000`) and Next.js frontend (`:3000`) |
| `npm run build` | Compile shared package, Express server, and Next.js production build |
| `npm run typecheck` | Run TypeScript checks across all workspaces |
| `npm test` | Run Vitest automated test suite |
| `npm run seed` | Reset local demo database to clean seeded records |
| `npm run verify:e2e` | Run API smoke checks against a running server |

---

## Security & Transparency Principles

- **Never fabricates live data**: Sample datasets and coordinates are explicitly flagged with `isDemo = true` and UI banners. Real voice complaints never invent GPS coordinates.
- **Privacy by design**: Caller phone numbers are HMAC-SHA256 hashed at rest and masked in UI responses.
- **No paid services required**: Everything works locally at ₹0; instructions to attach free-tier Supabase PostgreSQL, Twilio ConversationRelay, and Gemini are in [`docs/SETUP_TWILIO_SUPABASE.md`](./docs/SETUP_TWILIO_SUPABASE.md).

---

## Documentation

- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)
- [`docs/API.md`](./docs/API.md)
- [`docs/SETUP_TWILIO_SUPABASE.md`](./docs/SETUP_TWILIO_SUPABASE.md)
