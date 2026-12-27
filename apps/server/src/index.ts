import http from 'node:http';
import { createApp } from './app.js';
import { env, isTwilioConfigured } from './config/env.js';
import { getRepository } from './db/index.js';
import { getActiveAiProviderLabel } from './services/ai/provider.js';
import { attachVoiceWebSocketServer } from './services/voice/ws-handler.js';

async function bootstrap() {
  const repo = await getRepository();
  const app = createApp();
  const server = http.createServer(app);
  attachVoiceWebSocketServer(server);

  server.listen(env.SERVER_PORT, () => {
    console.log(
      JSON.stringify({
        service: 'civicpulse-server',
        status: 'listening',
        port: env.SERVER_PORT,
        databaseMode: repo.mode,
        aiProvider: getActiveAiProviderLabel(),
        twilioConfigured: isTwilioConfigured,
        voiceWsPath: '/ws/voice',
        demoMode: env.ENABLE_DEMO_MODE,
        timestamp: new Date().toISOString(),
      })
    );
  });

  const shutdown = async () => {
    server.close();
    await repo.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[CivicPulse Server] Startup failed:', err);
  process.exit(1);
});
