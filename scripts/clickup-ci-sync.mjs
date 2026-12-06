import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { loadDotEnv, readJsonIfExists } from './lib/env.mjs';

const ROOT_DIR = process.cwd();
loadDotEnv(ROOT_DIR);

const REPORTS_DIR = path.join(ROOT_DIR, 'reports');
fs.mkdirSync(REPORTS_DIR, { recursive: true });
const CLICKUP_API = 'https://api.clickup.com/api/v2';

function hasValidToken() {
  const token = process.env.CLICKUP_API_TOKEN || '';
  return Boolean(token && token !== 'pk_replace_me');
}

async function clickupFetch(endpoint, options = {}) {
  const token = process.env.CLICKUP_API_TOKEN;
  const res = await fetch(`${CLICKUP_API}${endpoint}`, {
    ...options,
    headers: {
      Authorization: token,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    throw new Error(`ClickUp API ${res.status} en ${endpoint}: ${JSON.stringify(json)}`);
  }
  return json;
}

async function discoverWorkspace() {
  if (!hasValidToken()) {
    console.error('Debes configurar CLICKUP_API_TOKEN (en .env o variable de entorno) para ejecutar --discover.');
    process.exit(1);
  }
  const targetSpace = (process.env.CLICKUP_SPACE_NAME || 'QA T6').toLowerCase();
  const { teams = [] } = await clickupFetch('/team');

  console.log(`=== Descubrimiento ClickUp API v2 ===`);
  for (const team of teams) {
    console.log(`Team: ${team.name} (id=${team.id})`);
    const { spaces = [] } = await clickupFetch(`/team/${team.id}/space?archived=false`);
    for (const space of spaces) {
      const marker = space.name.toLowerCase().includes(targetSpace) ? ' <-- OBJETIVO' : '';
      console.log(`  Space: ${space.name} (id=${space.id})${marker}`);
      const { folders = [] } = await clickupFetch(`/space/${space.id}/folder?archived=false`);
      const { lists: folderless = [] } = await clickupFetch(`/space/${space.id}/list?archived=false`);
      const allLists = [
        ...folderless.map((l) => ({ ...l, folder: '(sin carpeta)' })),
        ...folders.flatMap((f) => (f.lists || []).map((l) => ({ ...l, folder: f.name }))),
      ];
      for (const list of allLists) {
        console.log(`    List: [${list.folder}] ${list.name} (id=${list.id})`);
        const { tasks = [] } = await clickupFetch(`/list/${list.id}/task?include_closed=true`);
        for (const task of tasks) {
          const assignees = (task.assignees || []).map((a) => a.username || a.email).join(', ') || 'Sin asignar';
          console.log(`      Task: ${task.name} (id=${task.id}, status=${task.status?.status}, assignees=${assignees})`);
        }
      }
    }
  }
}

function getGitContext() {
  if (process.env.GITHUB_SHA) {
    return {
      branch: process.env.GITHUB_REF_NAME || 'main',
      commit: process.env.GITHUB_SHA.slice(0, 7),
      source: 'GitHub Actions',
    };
  }
  try {
    const branch = execSync('git rev-parse --abbrev-ref HEAD', { cwd: ROOT_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const commit = execSync('git rev-parse --short HEAD', { cwd: ROOT_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return { branch, commit, source: 'Local CLI' };
  } catch {
    return { branch: 'local', commit: 'uncommitted', source: 'Local CLI' };
  }
}

function buildCommentMarkdown(gitCtx, eslint, vitest, scaling, playwright) {
  const lines = [
    `🤖 **Reporte Automático Pipeline CI/CD SQA — PlayPal**`,
    `- **Origen:** ${gitCtx.source} | **Rama:** \`${gitCtx.branch}\` | **Commit:** \`${gitCtx.commit}\``,
    `- **Fecha:** ${new Date().toISOString()}`,
    '',
  ];

  if (eslint) {
    lines.push(`- **Análisis Estático (ESLint):** \`${eslint.qualityGateStatus}\` (${eslint.totalErrors} errores, ${eslint.totalWarnings} warnings en ${eslint.filesScanned} archivos)`);
  }
  if (vitest) {
    lines.push(`- **Pruebas Unitarias (Vitest):** ${vitest.numPassedTests}/${vitest.numTotalTests} aprobadas`);
  }
  if (scaling) {
    lines.push(
      `- **Escalado Docker (3 → 5 réplicas):** ${scaling.scaled5Replicas.uniqueReplicasCount} réplicas activas, ${scaling.scaled5Replicas.availabilityPct}% disponibilidad (P95: ${scaling.scaled5Replicas.p95LatencyMs} ms)`,
      `- **Failover Nginx:** ${scaling.failoverTest.availabilityPct}% disponibilidad tras detener réplica \`${scaling.failoverTest.stoppedContainerId}\``
    );
  }
  if (playwright?.stats) {
    const { expected = 0, unexpected = 0 } = playwright.stats;
    lines.push(`- **Pruebas E2E (Playwright):** ${expected} aprobadas, ${unexpected} fallidas`);
  }

  return lines.join('\n');
}

async function syncPipeline() {
  const eslint = readJsonIfExists(path.join(REPORTS_DIR, 'eslint-summary.json'));
  const vitest = readJsonIfExists(path.join(REPORTS_DIR, 'vitest-report.json'));
  const scaling = readJsonIfExists(path.join(REPORTS_DIR, 'scaling-evidence.json'));
  const playwright = readJsonIfExists(path.join(REPORTS_DIR, 'playwright-report.json'));
  const gitCtx = getGitContext();

  const commentText = buildCommentMarkdown(gitCtx, eslint, vitest, scaling, playwright);
  const defectCandidate = eslint && eslint.totalErrors > 0
    ? {
        name: `[CI-ESLint] ${eslint.totalErrors} errores estáticos detectados en PlayPal Webapp`,
        description: `Generado automáticamente por el pipeline CI/CD (${gitCtx.source}, commit ${gitCtx.commit}).\nQuality Gate: ${eslint.qualityGateStatus}\nArchivos afectados: ${eslint.findingsByFile.map((f) => `${f.file} (${f.errors}E/${f.warnings}W)`).join(', ')}`,
        priority: 2,
      }
    : null;

  const evidence = {
    timestamp: new Date().toISOString(),
    mode: hasValidToken() ? 'LIVE' : 'DRY_RUN',
    gitContext: gitCtx,
    taskCommentPosted: false,
    defectCreated: false,
    commentPayload: { comment_text: commentText, notify_all: false },
    defectCandidate,
  };

  if (!hasValidToken()) {
    evidence.reason = 'CLICKUP_API_TOKEN no configurado o con valor de ejemplo; ejecución simulada en modo DRY_RUN.';
    fs.writeFileSync(path.join(REPORTS_DIR, 'clickup-sync-evidence.json'), JSON.stringify(evidence, null, 2), 'utf8');
    console.log('=== Integración ClickUp (Modo DRY_RUN) ===');
    console.log(commentText);
    console.log('Evidencia guardada en reports/clickup-sync-evidence.json');
    return;
  }

  const taskId = process.env.CLICKUP_TASK_ID;
  if (taskId) {
    const commentRes = await clickupFetch(`/task/${taskId}/comment`, {
      method: 'POST',
      body: JSON.stringify(evidence.commentPayload),
    });
    evidence.taskCommentPosted = true;
    evidence.clickupCommentId = commentRes.id;
    console.log(`Comentario publicado en ClickUp tarea ${taskId} (commentId=${commentRes.id}).`);
  }

  const listBId = process.env.CLICKUP_LIST_B_ID;
  if (listBId && process.env.AUTO_CREATE_DEFECTS === 'true' && defectCandidate) {
    const existing = await clickupFetch(`/list/${listBId}/task?include_closed=true`);
    const alreadyExists = (existing.tasks || []).some((t) => t.name.includes('[CI-ESLint]'));
    if (!alreadyExists) {
      const created = await clickupFetch(`/list/${listBId}/task`, {
        method: 'POST',
        body: JSON.stringify(defectCandidate),
      });
      evidence.defectCreated = true;
      evidence.createdDefectId = created.id;
      console.log(`Hallazgo creado en Lista B (${listBId}): ${created.id}`);
    } else {
      evidence.defectSkippedReason = 'Ya existe un ticket [CI-ESLint] en Lista B.';
      console.log(evidence.defectSkippedReason);
    }
  }

  fs.writeFileSync(path.join(REPORTS_DIR, 'clickup-sync-evidence.json'), JSON.stringify(evidence, null, 2), 'utf8');
}

if (process.argv.includes('--discover')) {
  discoverWorkspace().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
} else {
  syncPipeline().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
