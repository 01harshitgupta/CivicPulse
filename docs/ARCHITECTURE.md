# CivicPulse System Architecture

> Every Voice Matters. Every Issue Gets a Voice.

## High-Level Overview

```
                         ┌─────────────────────────────────────────┐
                         │         Twilio Voice Network            │
                         │  (Incoming PSTN Call + ConversationRelay)│
                         └──────────────┬──────────────────────────┘
                                        │ POST /api/voice/incoming (X-Twilio-Signature)
                                        │ WSS  /ws/voice (setup/prompt/dtmf/interrupt)
                                        ▼
┌───────────────────┐    ┌─────────────────────────────────────────┐
│ Next.js Web App   │◄──►│   CivicPulse Backend (Express + ws)     │
│ - Landing Page    │REST│ - Auth & RBAC (Supabase / Local JWT)    │
│ - Admin Dashboard │    │ - Voice AI Orchestrator (EN / HI)       │
│ - Leaflet Map     │WS  │ - Tool Executor (6 validated DB tools)  │
│ - Voice Simulator │◄──►│ - AI Provider (Gemini/Ollama/Rules)     │
└───────────────────┘    └──────────────┬──────────────────────────┘
                                        │
                         ┌──────────────┴──────────────────────────┐
                         │       Repository Abstraction            │
                         ├────────────────────┬────────────────────┤
                         │ PostgreSQL /       │ Local Persistent   │
                         │ Supabase (pg + RLS)│ Demo Store (₹0)    │
                         └────────────────────┴────────────────────┘
```

## Relational Schema (12 Tables)

```mermaid
erDiagram
  organizations ||--o{ cities : manages
  organizations ||--o{ users : employs
  organizations ||--o{ departments : configures
  organizations ||--o{ citizens : serves
  organizations ||--o{ complaints : tracks
  organizations ||--o{ call_sessions : logs
  organizations ||--o{ issue_clusters : detects
  organizations ||--o{ audit_logs : records
  cities ||--o{ complaints : locates
  cities ||--o{ departments : scopes
  citizens ||--o{ complaints : files
  citizens ||--o{ call_sessions : initiates
  departments ||--o{ complaints : assigned_to
  departments ||--o{ assignments : receives
  complaints ||--o{ assignments : routed_via
  complaints ||--o{ complaint_status_history : transitions
  call_sessions ||--o{ conversation_messages : contains
  call_sessions ||--o| complaints : creates
  issue_clusters ||--o{ complaints : groups
```

## Voice AI Tool-Calling Guarantees

The Voice AI agent strictly uses validated backend tools backed by the database:

1. `create_complaint()` — validates category, location, description, runs duplicate detection & urgency scoring, assigns ticket ID.
2. `get_complaint()` — looks up real complaint status by ticket ID; never invents status.
3. `search_similar_complaints()` — detects nearby/similar reports via Jaccard + Haversine similarity.
4. `get_department()` — fetches active configured department metadata and SLA hours.
5. `assign_department()` — routes ticket to configured department and records assignment entry.
6. `update_complaint_status()` — **AI Guardrail**: explicitly rejects transitions to `resolved` or `rejected`. Only authorized human administrators may close complaints.

## Emergency Safety Guardrail

If a caller describes a life-safety emergency (fire, gas leak, live wire shock, building collapse, drowning, medical emergency), the orchestrator immediately:
- Flags the session as `escalated_emergency`.
- Advises the caller to contact regional emergency services (e.g., `112` in India, `911` in US, `999` in UK).
- Never pretends to dispatch police, fire, or ambulance services.
