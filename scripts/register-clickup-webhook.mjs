import { loadDotEnv } from './lib/env.mjs';

loadDotEnv(process.cwd());

const CLICKUP_API = 'https://api.clickup.com/api/v2';
const TOKEN = process.env.CLICKUP_API_TOKEN;
const TEAM_ID = process.env.CLICKUP_TEAM_ID || '90171580670';
const PUBLIC_URL = (process.env.PUBLIC_WEBHOOK_URL || '').replace(/\/$/, '');

if (!TOKEN || TOKEN === 'pk_replace_me') {
  console.error('CLICKUP_API_TOKEN requerido.');
  process.exit(1);
}

async function clickupFetch(endpoint, options = {}) {
  const res = await fetch(`${CLICKUP_API}${endpoint}`, {
    ...options,
    headers: {
      Authorization: TOKEN,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`ClickUp API ${res.status}: ${JSON.stringify(data)}`);
  return data;
}

async function main() {
  const { webhooks = [] } = await clickupFetch(`/team/${TEAM_ID}/webhook`);
  console.log(`Webhooks activos en Team ${TEAM_ID}: ${webhooks.length}`);
  for (const w of webhooks) {
    console.log(`  - ${w.id} | ${w.endpoint} | health=${w.health?.status}`);
  }

  if (!PUBLIC_URL) {
    console.log(
      '\nNota: PUBLIC_WEBHOOK_URL no está definido en .env (en local ClickUp Cloud no puede alcanzar localhost directamente).'
    );
    console.log(
      'El sistema usa Delta-Sync automático cada 10s + receptor POST /api/webhooks/clickup listo para ngrok/Cloudflare Tunnel/VPS.'
    );
    return;
  }

  const endpoint = `${PUBLIC_URL}/api/webhooks/clickup`;
  const existing = webhooks.find((w) => w.endpoint === endpoint);
  if (existing) {
    console.log(`Webhook ya registrado: ${existing.id} -> ${endpoint}`);
    return;
  }

  const created = await clickupFetch(`/team/${TEAM_ID}/webhook`, {
    method: 'POST',
    body: JSON.stringify({
      endpoint,
      events: ['taskCreated', 'taskUpdated', 'taskStatusUpdated', 'taskDeleted', 'taskCommentPosted'],
      space_id: Number(process.env.CLICKUP_SPACE_ID || 90177837115),
    }),
  });
  console.log(`Webhook registrado en ClickUp: id=${created.id} -> ${endpoint}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
