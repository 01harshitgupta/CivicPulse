# Enabling Live Twilio Voice, Supabase PostgreSQL & Free-Tier Gemini

CivicPulse runs out-of-the-box at **₹0 cost** in local demo mode with:
- Clearly labelled persistent local JSON database (`apps/server/data/civicpulse.json`).
- Deterministic AI intelligence engine (zero API key needed).
- Interactive browser Voice AI Simulator over live WebSocket (`/ws/voice`).

Follow the steps below to switch any or all components to live external services.

## 1. Enable Supabase PostgreSQL (Free Tier)
1. Create a free project at https://supabase.com.
2. Open the **SQL Editor** and run `supabase/migrations/0001_initial_schema.sql`.
3. Optionally run `supabase/seed.sql` for sample metro configuration and departments.
4. Set these variables in `.env`:
   ```env
   DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres
   SUPABASE_URL=https://<ref>.supabase.co
   SUPABASE_ANON_KEY=<your-anon-key>
   SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
   ```
5. Restart the server. `/api/health` will report `"databaseMode": "postgresql"`.

## 2. Enable Twilio Voice & ConversationRelay
1. Configure a Twilio Voice-capable phone number.
2. Expose your local backend port `4000` using a free tunnel (e.g., Cloudflare Tunnel `cloudflared tunnel --url http://localhost:4000` or ngrok).
3. Set these variables in `.env`:
   ```env
   TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   TWILIO_PHONE_NUMBER=+1XXXXXXXXXX
   TWILIO_VALIDATE_SIGNATURE=true
   TWILIO_CONVERSATION_RELAY_WS_URL=wss://<your-tunnel-domain>/ws/voice
   PUBLIC_BASE_URL=https://<your-tunnel-domain>
   ```
4. In the Twilio Console → Phone Numbers → Voice Configuration:
   - **A call comes in (Webhook):** `POST https://<your-tunnel-domain>/api/voice/incoming`
   - **Call status changes:** `POST https://<your-tunnel-domain>/api/voice/status`
5. Call your Twilio number. Twilio opens a WebSocket to `/ws/voice` using ConversationRelay and speaks responses from the CivicPulse Voice AI Orchestrator.

> **Security Note:** Never disable `TWILIO_VALIDATE_SIGNATURE=true` in public deployments. CivicPulse verifies every webhook request using `twilio.validateRequest()`.

## 3. Enable Free-Tier Gemini AI (Optional)
1. Get a free-tier API key from Google AI Studio (https://aistudio.google.com).
2. Set in `.env`:
   ```env
   AI_PROVIDER=auto
   GEMINI_API_KEY=<your-gemini-key>
   GEMINI_MODEL=gemini-2.0-flash
   ```
3. Or run a completely local model with Ollama (`http://localhost:11434`):
   ```env
   AI_PROVIDER=ollama
   OLLAMA_MODEL=llama3.2
   ```
If neither is reachable, CivicPulse automatically falls back to its transparent deterministic rule engine.
