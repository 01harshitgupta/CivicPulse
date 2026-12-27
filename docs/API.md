# CivicPulse REST & WebSocket API Reference

Base URL (local default): `http://localhost:4000`

## Authentication
Send `Authorization: Bearer <token>` on protected routes.

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/health` | Public | Health check + active DB/AI/Twilio modes |
| `POST` | `/api/auth/register` | Public | Register user account |
| `POST` | `/api/auth/login` | Public | Sign in and obtain JWT |
| `POST` | `/api/auth/demo-login` | Public (if `ENABLE_DEMO_MODE=true`) | One-click local demo admin session |
| `GET` | `/api/auth/me` | Required | Current user profile & organization |
| `POST` | `/api/auth/logout` | Required | Record logout audit event |

## Complaints
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/complaints` | Required | List with search, filters, sorting, pagination |
| `POST` | `/api/complaints` | Operator+ | Create complaint with automatic AI analysis |
| `GET` | `/api/complaints/:id` | Required | Full detail with history, audit trail, related reports |
| `PATCH` | `/api/complaints/:id` | Operator+ | Update complaint, status transition, dept assignment |
| `DELETE` | `/api/complaints/:id` | Admin | Delete complaint and write audit log |

## Departments & Citizens
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/departments` | Required | List departments with live workload stats |
| `POST` | `/api/departments` | Admin | Create configurable department |
| `PATCH` | `/api/departments/:id` | Admin | Edit department config/categories/status |
| `GET` | `/api/citizens` | Required | Privacy-masked citizen directory |

## AI Insights & Analytics
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/ai/analyze` | Required | Classify text, extract info, score urgency, find duplicates |
| `GET` | `/api/ai/clusters` | Required | Geographic issue clusters & duplicate groups |
| `GET` | `/api/analytics/overview` | Required | KPI summary & recent complaints |
| `GET` | `/api/analytics/categories` | Required | Category distribution & percentages |
| `GET` | `/api/analytics/trends` | Required | Daily reported / in-progress / resolved series |
| `GET` | `/api/analytics/hotspots` | Required | Geographic complaint hotspot aggregates |

## Settings & Organization
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/settings` | Required | Organization config, cities, integration status |
| `PATCH` | `/api/settings/organization` | Admin | Update country, languages, emergency number, timezone |
| `POST` | `/api/settings/cities` | Admin | Add regional city preset |

## Voice AI (Twilio ConversationRelay + Web Simulator)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/voice/incoming` | Twilio Signature (when enabled) | TwiML webhook returning `<Connect><ConversationRelay url="..."/>` |
| `POST` | `/api/voice/status` | Twilio Signature (when enabled) | Call status callback updating `call_sessions` |
| `GET` | `/api/voice/sessions` | Required | Recent call sessions & transcripts |
| `POST` | `/api/voice/simulate` | Public (demo mode) / Required | REST fallback for simulator turn |
| `WS` | `/ws/voice` | Origin / CallSid | Bidirectional WebSocket handling both **Twilio ConversationRelay** (`setup`, `prompt`, `dtmf`, `interrupt`) and **CivicPulse Web Simulator** (`sim_init`, `sim_message`, `sim_end`) |
