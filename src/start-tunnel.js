const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { bin: cloudflaredBin, install: installCloudflared } = require('cloudflared');
const { loadEnv } = require('./env');

loadEnv();

const PORT = Number(process.env.PORT) || 3000;
const LOCAL_URL = `http://127.0.0.1:${PORT}`;
const TRY_CF_REGEX = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;

let serverProc = null;
let tunnelProc = null;
let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log('\n🛑 Encerrando servidor e Cloudflare Tunnel...');
  if (tunnelProc && !tunnelProc.killed) tunnelProc.kill();
  if (serverProc && !serverProc.killed) serverProc.kill();
  setTimeout(() => process.exit(exitCode), 250);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

async function waitForServer(timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${LOCAL_URL}/api/status`);
      if (res.ok) return true;
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

function startTunnel() {
  console.log('☁️  Iniciando Cloudflare Tunnel (HTTP/2)...');

  tunnelProc = spawn(cloudflaredBin, ['tunnel', '--protocol', 'http2', '--url', LOCAL_URL], {
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let urlPrinted = false;

  const handleOutput = (chunk) => {
    const text = chunk.toString();
    const match = text.match(TRY_CF_REGEX);
    if (match && !urlPrinted) {
      urlPrinted = true;
      const publicUrl = match[0];
      console.log('\n============================================================');
      console.log('🌐 LINK PÚBLICO (Cloudflare Tunnel):');
      console.log(`   ${publicUrl}`);
      console.log('');
      console.log('💻 LINK LOCAL:');
      console.log(`   http://localhost:${PORT}`);
      console.log('');
      console.log('Envie o link público para seus amigos! (Ctrl+C para encerrar)');
      console.log('============================================================\n');
    }
  };

  tunnelProc.stdout.on('data', handleOutput);
  tunnelProc.stderr.on('data', handleOutput);

  tunnelProc.on('error', (err) => {
    console.error('[Tunnel] Erro ao iniciar cloudflared:', err.message);
    shutdown(1);
  });

  tunnelProc.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`[Tunnel] Cloudflare Tunnel encerrou inesperadamente (código ${code}).`);
      shutdown(code || 1);
    }
  });
}

async function ensureCloudflared() {
  if (fs.existsSync(cloudflaredBin)) return;
  console.log('⬇️  Baixando binário do cloudflared (apenas na primeira execução)...');
  await installCloudflared(cloudflaredBin);
  console.log('✅ cloudflared instalado com sucesso.');
}

async function main() {
  await ensureCloudflared();

  serverProc = spawn(process.execPath, [path.join(__dirname, 'server.js')], {
    stdio: 'inherit',
    env: process.env
  });

  serverProc.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`[Server] Servidor encerrou (código ${code}).`);
      shutdown(code || 1);
    }
  });

  const ok = await waitForServer();
  if (!ok) {
    console.error(`❌ O servidor não respondeu em ${LOCAL_URL} dentro de 15s.`);
    shutdown(1);
    return;
  }

  startTunnel();
}

main();
