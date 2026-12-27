import { spawn } from 'node:child_process';

console.log('[CivicPulse] Starting backend (port 4000) and frontend (port 3000)...');

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const server = spawn(npmCmd, ['run', 'dev:server'], { stdio: 'inherit', shell: isWin });
const web = spawn(npmCmd, ['run', 'dev:web'], { stdio: 'inherit', shell: isWin });

const shutdown = () => {
  server.kill('SIGINT');
  web.kill('SIGINT');
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
