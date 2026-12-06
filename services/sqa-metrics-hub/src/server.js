import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import pg from 'pg';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.METRICS_HUB_PORT || 3001);
const POLL_MS = Number(process.env.CLICKUP_POLL_MS || 10000);

const CLICKUP_API = 'https://api.clickup.com/api/v2';
const CLICKUP_TOKEN = process.env.CLICKUP_API_TOKEN || '';
const PROJECT_LIST_ID = process.env.CLICKUP_PROJECT_LIST_ID || '901717564664';
const LIST_A_ID = process.env.CLICKUP_LIST_A_ID || '1600290000006238';
const LIST_B_ID = process.env.CLICKUP_LIST_B_ID || '1600290000006239';

const pool = new Pool({
  host: process.env.PGHOST || 'sqa-metrics-db',
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'bd_metricas_sqa',
  user: process.env.PGUSER || 'sqa_admin',
  password: process.env.PGPASSWORD || 'sqa_playpal_2026',
});

const app = express();
app.use(cors());
app.use(
  express.json({
    limit: '2mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.static(path.join(__dirname, '..', 'public')));

const sseClients = new Set();
let lastSyncAt = null;
let lastSyncStatus = 'INITIALIZING';
let isSyncing = false;

function hasClickUpToken() {
  return Boolean(CLICKUP_TOKEN && CLICKUP_TOKEN !== 'pk_replace_me');
}

function toIsoOrNull(msVal) {
  if (!msVal) return null;
  const num = Number(msVal);
  if (!Number.isFinite(num) || num <= 0) return null;
  return new Date(num).toISOString();
}

function classifyRole(assigneeName) {
  const n = (assigneeName || '').toLowerCase();
  if (n.includes('germ')) return 'Líder General';
  if (n.includes('fernando')) return 'DevOps';
  if (n.includes('carlos')) return 'Analista / Tester';
  if (n.includes('leonardo')) return 'Líder de Métricas';
  if (n.includes('alejandro')) return 'Escriba / Auditor';
  return 'Equipo SQA';
}

function classifyProcess(taskName) {
  const n = (taskName || '').toLowerCase();
  if (
    n.includes('planific') ||
    n.includes('kickoff') ||
    n.includes('cronograma') ||
    n.includes('estrategia') ||
    n.includes('catálogo') ||
    n.includes('instrumentos') ||
    n.includes('modelo de medición')
  ) {
    return 'Planificación';
  }
  if (n.includes('dirección') || n.includes('coordinación') || n.includes('supervisión') || n.includes('entrega')) {
    return 'Dirección';
  }
  if (
    n.includes('monitoreo') ||
    n.includes('métricas') ||
    n.includes('dashboard') ||
    n.includes('visualización') ||
    n.includes('tendencias')
  ) {
    return 'Monitoreo';
  }
  if (
    n.includes('control') ||
    n.includes('seguimiento') ||
    n.includes('cierre') ||
    n.includes('defectos') ||
    n.includes('permisos') ||
    n.includes('gobernanza')
  ) {
    return 'Control';
  }
  if (
    n.includes('evaluación') ||
    n.includes('autoevaluación') ||
    n.includes('auditoría') ||
    n.includes('conclusiones') ||
    n.includes('revisión') ||
    n.includes('ensamblaje') ||
    n.includes('rechazo')
  ) {
    return 'Evaluación';
  }
  return 'Ejecución';
}

function detectIteration(task) {
  const createdMs = Number(task.date_created || 0);
  const cutoffMs = Date.parse('2026-11-15T00:00:00Z');
  return createdMs > 0 && createdMs < cutoffMs ? 1 : 2;
}

function extractCode(name, fallbackId) {
  const match = String(name || '').match(/\[([^\]]+)\]/);
  return match ? match[1].trim() : fallbackId;
}

function extractSeverity(description, priorityObj) {
  const desc = String(description || '');
  const m = desc.match(/Severidad:\s*(Crítico|Alto|Medio|Bajo)/i);
  if (m) return m[1];
  const p = String(priorityObj?.priority || '').toLowerCase();
  if (p === 'urgent') return 'Crítico';
  if (p === 'high') return 'Alto';
  if (p === 'low') return 'Bajo';
  return 'Medio';
}

function extractPhase(name) {
  const n = String(name || '').toUpperCase();
  if (n.includes('CI-ESLINT') || n.includes('ESLINT')) return 'ESTATICA_CODIGO';
  if (n.includes('DEF-ARQ') || n.includes('HAL-')) return 'ESTATICA_DOC';
  return 'DINAMICA';
}

function extractLinkedBaselineCode(description, name) {
  const combined = `${description || ''} ${name || ''}`;
  const matches = [...combined.matchAll(/\[(HU-[^\]]+|RNF-[^\]]+|DAS-[^\]]+)\]/g)];
  return matches.length > 0 ? matches[0][1] : null;
}

async function clickupGetAllTasks(listId) {
  const tasks = [];
  let page = 0;
  while (true) {
    const res = await fetch(`${CLICKUP_API}/list/${listId}/task?include_closed=true&page=${page}`, {
      headers: { Authorization: CLICKUP_TOKEN },
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`ClickUp GET list ${listId} (${res.status}): ${txt}`);
    }
    const data = await res.json();
    const batch = data.tasks || [];
    tasks.push(...batch);
    if (data.last_page || batch.length === 0) break;
    page++;
  }
  return tasks;
}

async function initDatabaseWithRetry() {
  const schemaPath = path.join(__dirname, '..', 'sql', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  for (let attempt = 1; attempt <= 15; attempt++) {
    try {
      await pool.query('SELECT 1');
      await pool.query(schemaSql);
      await seedInitialGovernanceIfEmpty();
      console.log('Base de datos PostgreSQL bd_metricas_sqa lista.');
      return;
    } catch (err) {
      console.warn(`Esperando PostgreSQL (intento ${attempt}/15): ${err.message}`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error('No se pudo conectar a PostgreSQL bd_metricas_sqa.');
}

async function seedInitialGovernanceIfEmpty() {
  const { rows } = await pool.query('SELECT COUNT(*)::INT AS cnt FROM ai_governance_logs');
  if (rows[0].cnt > 0) return;

  const initialLogs = [
    [
      'Planificación',
      'Gemini-Gems-DevOps',
      'hitl_manual',
      'AP2_Ecosistema_Tecnologico_v1.0',
      'Propuesta de protocolo de gobernanza IA y matrices de chequeo ISO 29148/42010',
      'ACEPTADA_CON_AJUSTE',
      false,
      '',
      'DevOps',
    ],
    [
      'Ejecución',
      'PlayPal-SUT-Reviewer',
      'clickup_sync',
      'PlayPal-Webapp-main',
      'Asunción preliminar de carpetas Backend Spring Boot (auth, branch, reservation) no presentes en el ZIP',
      'RECHAZADA_ALUCINACION',
      true,
      'Verificado contra árbol de archivos real: el repo solo contiene Frontend React/Vite',
      'DevOps',
    ],
    [
      'Ejecución',
      'CI-ESLint-Audit',
      'eslint_runner',
      'apps/playpal-webapp/src',
      'Detección determinista de 9 errores y 7 warnings sin alterar código auditado del SUT',
      'ACEPTADA',
      false,
      '',
      'DevOps',
    ],
    [
      'Control',
      'ClickUp-Traceability-Agent',
      'setup_clickup_lists',
      'Lista A / Lista B',
      'Mapeo bidireccional inicial de 8 ítems de línea base y 3 defectos verificados',
      'ACEPTADA',
      false,
      '',
      'Analista / Tester',
    ],
  ];

  for (const row of initialLogs) {
    await pool.query(
      `INSERT INTO ai_governance_logs
        (sqa_process, agent_name, mcp_tool, artifact_ref, proposal_summary, verdict, is_rejected, rejection_reason, reviewer_role)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      row
    );
  }
}

async function buildDashboardPayload() {
  const [kpisRes, rolesRes, procRes, defectsRes, ciRes, aiSummaryRes, aiLogsRes, eventsRes] = await Promise.all([
    pool.query('SELECT * FROM v_kpi_resumen_ejecutivo LIMIT 1'),
    pool.query('SELECT * FROM v_avance_por_rol'),
    pool.query('SELECT * FROM v_procesos_gestion_sqa'),
    pool.query('SELECT * FROM v_defectos_trazabilidad'),
    pool.query('SELECT * FROM ci_pipeline_runs ORDER BY created_at DESC, id DESC LIMIT 10'),
    pool.query('SELECT * FROM v_auditoria_ia'),
    pool.query('SELECT * FROM ai_governance_logs ORDER BY created_at DESC, id DESC LIMIT 15'),
    pool.query('SELECT * FROM realtime_events ORDER BY created_at DESC, id DESC LIMIT 20'),
  ]);

  return {
    generatedAt: new Date().toISOString(),
    lastSyncAt,
    lastSyncStatus,
    clickupConnected: hasClickUpToken(),
    kpis: kpisRes.rows[0] || {},
    avancePorRol: rolesRes.rows,
    procesosSqa: procRes.rows,
    defectos: defectsRes.rows,
    ciRuns: ciRes.rows,
    auditoriaIa: aiSummaryRes.rows,
    recentLogsIa: aiLogsRes.rows,
    recentEvents: eventsRes.rows,
  };
}

function broadcastSse(eventName, data) {
  const msg = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(msg);
    } catch {
      sseClients.delete(res);
    }
  }
}

async function syncFromClickUp(triggerSource = 'MANUAL_SYNC') {
  if (!hasClickUpToken()) {
    lastSyncStatus = 'NO_TOKEN';
    return { skipped: true, reason: 'CLICKUP_API_TOKEN no configurado' };
  }
  if (isSyncing) {
    return { skipped: true, reason: 'Sincronización ya en curso' };
  }

  isSyncing = true;
  let changesDetected = 0;

  try {
    const [projectTasks, listAItems, listBDefects] = await Promise.all([
      clickupGetAllTasks(PROJECT_LIST_ID),
      clickupGetAllTasks(LIST_A_ID),
      clickupGetAllTasks(LIST_B_ID),
    ]);

    const prevTasksRes = await pool.query('SELECT task_id, status FROM clickup_tasks');
    const prevTasks = new Map(prevTasksRes.rows.map((r) => [r.task_id, r.status]));

    const prevDefectsRes = await pool.query('SELECT defect_id, status FROM sqa_defects');
    const prevDefects = new Map(prevDefectsRes.rows.map((r) => [r.defect_id, r.status]));

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      for (const t of projectTasks) {
        const statusStr = String(t.status?.status || 'pendiente').toLowerCase();
        const isCompleted = statusStr === 'completado' || t.status?.type === 'closed';
        const assigneeName = (t.assignees && t.assignees[0]?.username) || 'Sin asignar';
        const roleSqa = classifyRole(assigneeName);
        const sqaProcess = classifyProcess(t.name);
        const iteration = detectIteration(t);
        const priority = String(t.priority?.priority || 'normal');

        const prevStatus = prevTasks.get(t.id);
        if (prevTasks.size > 0 && prevStatus !== statusStr) {
          changesDetected++;
          await client.query(
            `INSERT INTO realtime_events (event_source, event_type, entity_id, summary, payload)
             VALUES ($1, $2, $3, $4, $5::jsonb)`,
            [
              triggerSource,
              prevStatus ? 'TASK_STATUS_CHANGED' : 'TASK_CREATED',
              t.id,
              `Tarea "${t.name}" (${roleSqa}): ${prevStatus || 'nueva'} → ${statusStr}`,
              JSON.stringify({ taskId: t.id, from: prevStatus || null, to: statusStr, roleSqa }),
            ]
          );
        }

        await client.query(
          `INSERT INTO clickup_tasks
            (task_id, list_id, name, status, is_completed, priority, assignee_name, role_sqa, sqa_process, iteration, date_created, date_updated, date_closed, due_date, synced_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW())
           ON CONFLICT (task_id) DO UPDATE SET
            name = EXCLUDED.name,
            status = EXCLUDED.status,
            is_completed = EXCLUDED.is_completed,
            priority = EXCLUDED.priority,
            assignee_name = EXCLUDED.assignee_name,
            role_sqa = EXCLUDED.role_sqa,
            sqa_process = EXCLUDED.sqa_process,
            iteration = EXCLUDED.iteration,
            date_updated = EXCLUDED.date_updated,
            date_closed = EXCLUDED.date_closed,
            due_date = EXCLUDED.due_date,
            synced_at = NOW()`,
          [
            t.id,
            PROJECT_LIST_ID,
            t.name,
            statusStr,
            isCompleted,
            priority,
            assigneeName,
            roleSqa,
            sqaProcess,
            iteration,
            toIsoOrNull(t.date_created),
            toIsoOrNull(t.date_updated),
            toIsoOrNull(t.date_closed),
            toIsoOrNull(t.due_date),
          ]
        );
      }

      for (const item of listAItems) {
        const code = extractCode(item.name, item.id);
        const statusStr = String(item.status?.status || 'pendiente').toLowerCase();
        await client.query(
          `INSERT INTO baseline_items (item_id, code, name, status, synced_at)
           VALUES ($1, $2, $3, $4, NOW())
           ON CONFLICT (item_id) DO UPDATE SET
            code = EXCLUDED.code,
            name = EXCLUDED.name,
            status = EXCLUDED.status,
            synced_at = NOW()`,
          [item.id, code, item.name, statusStr]
        );
      }

      for (const d of listBDefects) {
        const code = extractCode(d.name, d.id);
        const statusStr = String(d.status?.status || 'abierto').toLowerCase();
        const isClosed = statusStr === 'cerrado' || statusStr === 'completado' || d.status?.type === 'closed';
        const severity = extractSeverity(d.description, d.priority);
        const phase = extractPhase(d.name);
        const linkedCode = extractLinkedBaselineCode(d.description, d.name);

        const createdMs = Number(d.date_created || Date.now());
        const closedMs = d.date_closed ? Number(d.date_closed) : isClosed ? Number(d.date_updated || Date.now()) : null;
        const resolutionHours =
          isClosed && closedMs
            ? Math.max(0.01, Math.round(((closedMs - createdMs) / 3600000) * 100) / 100)
            : null;

        const prevStatus = prevDefects.get(d.id);
        if (prevDefects.size > 0 && prevStatus !== statusStr) {
          changesDetected++;
          await client.query(
            `INSERT INTO realtime_events (event_source, event_type, entity_id, summary, payload)
             VALUES ($1, $2, $3, $4, $5::jsonb)`,
            [
              triggerSource,
              prevStatus ? 'DEFECT_STATUS_CHANGED' : 'DEFECT_CREATED',
              d.id,
              `Defecto [${code}]: ${prevStatus || 'nuevo'} → ${statusStr}`,
              JSON.stringify({ defectId: d.id, code, from: prevStatus || null, to: statusStr }),
            ]
          );
        }

        await client.query(
          `INSERT INTO sqa_defects
            (defect_id, code, name, description, status, is_closed, severity, detection_phase, linked_baseline_code, date_created, date_updated, date_closed, resolution_hours, synced_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,NOW())
           ON CONFLICT (defect_id) DO UPDATE SET
            code = EXCLUDED.code,
            name = EXCLUDED.name,
            description = EXCLUDED.description,
            status = EXCLUDED.status,
            is_closed = EXCLUDED.is_closed,
            severity = EXCLUDED.severity,
            detection_phase = EXCLUDED.detection_phase,
            linked_baseline_code = EXCLUDED.linked_baseline_code,
            date_updated = EXCLUDED.date_updated,
            date_closed = EXCLUDED.date_closed,
            resolution_hours = EXCLUDED.resolution_hours,
            synced_at = NOW()`,
          [
            d.id,
            code,
            d.name,
            d.description || '',
            statusStr,
            isClosed,
            severity,
            phase,
            linkedCode,
            toIsoOrNull(d.date_created) || new Date().toISOString(),
            toIsoOrNull(d.date_updated) || new Date().toISOString(),
            toIsoOrNull(closedMs),
            resolutionHours,
          ]
        );
      }

      if (prevTasks.size === 0) {
        await client.query(
          `INSERT INTO realtime_events (event_source, event_type, entity_id, summary, payload)
           VALUES ($1, 'INITIAL_SYNC', 'clickup_all', $2, $3::jsonb)`,
          [
            triggerSource,
            `Sincronización inicial completada: ${projectTasks.length} tareas, ${listAItems.length} ítems Lista A, ${listBDefects.length} defectos Lista B`,
            JSON.stringify({
              tasks: projectTasks.length,
              baselineItems: listAItems.length,
              defects: listBDefects.length,
            }),
          ]
        );
        changesDetected++;
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    lastSyncAt = new Date().toISOString();
    lastSyncStatus = 'OK';

    if (changesDetected > 0 || triggerSource !== 'AUTO_POLL') {
      const dashboard = await buildDashboardPayload();
      broadcastSse('metrics_update', {
        reason: triggerSource,
        changesDetected,
        timestamp: lastSyncAt,
        dashboard,
      });
    }

    return {
      ok: true,
      triggerSource,
      changesDetected,
      counts: {
        tasks: projectTasks.length,
        baselineItems: listAItems.length,
        defects: listBDefects.length,
      },
      lastSyncAt,
    };
  } catch (err) {
    lastSyncStatus = `ERROR: ${err.message}`;
    console.error('Error sincronizando ClickUp:', err.message);
    return { ok: false, error: err.message };
  } finally {
    isSyncing = false;
  }
}

app.get('/healthz', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'UP',
      service: 'sqa-metrics-hub',
      database: 'connected',
      clickupConnected: hasClickUpToken(),
      lastSyncAt,
      lastSyncStatus,
    });
  } catch (err) {
    res.status(500).json({ status: 'DOWN', error: err.message });
  }
});

app.get('/api/metrics/dashboard', async (_req, res) => {
  try {
    const payload = await buildDashboardPayload();
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  sseClients.add(res);
  try {
    const snapshot = await buildDashboardPayload();
    res.write(`event: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`);
  } catch (err) {
    res.write(`event: error\ndata: ${JSON.stringify({ message: err.message })}\n\n`);
  }

  const heartbeat = setInterval(() => {
    try {
      res.write(`: ping ${Date.now()}\n\n`);
    } catch {
      clearInterval(heartbeat);
      sseClients.delete(res);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
});

app.post('/api/sync/clickup', async (_req, res) => {
  const result = await syncFromClickUp('MANUAL_SYNC');
  res.json(result);
});

app.post('/api/webhooks/clickup', async (req, res) => {
  const secret = process.env.CLICKUP_WEBHOOK_SECRET || '';
  if (secret) {
    const sig = req.headers['x-signature'];
    const expected = crypto.createHmac('sha256', secret).update(req.rawBody || '').digest('hex');
    if (sig !== expected) {
      return res.status(401).json({ error: 'Firma HMAC de webhook inválida' });
    }
  }

  const eventName = req.body?.event || 'webhook_ping';
  const taskId = req.body?.task_id || '';
  await pool.query(
    `INSERT INTO realtime_events (event_source, event_type, entity_id, summary, payload)
     VALUES ('CLICKUP_WEBHOOK', $1, $2, $3, $4::jsonb)`,
    [
      eventName,
      taskId,
      `Webhook ClickUp recibido (${eventName}${taskId ? ` · ${taskId}` : ''})`,
      JSON.stringify(req.body || {}),
    ]
  );

  const syncResult = await syncFromClickUp('CLICKUP_WEBHOOK');
  res.json({ ok: true, webhookEvent: eventName, syncResult });
});

app.post('/api/webhooks/ci-run', async (req, res) => {
  try {
    const b = req.body || {};
    const { rows } = await pool.query(
      `INSERT INTO ci_pipeline_runs
        (run_source, branch, commit_sha, sut_loc, eslint_errors, eslint_warnings, quality_gate, unit_total, unit_passed, e2e_total, e2e_passed, docker_replicas_max, availability_pct, p95_latency_ms, failover_passed)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       RETURNING *`,
      [
        b.runSource || 'CI_CD',
        b.branch || 'main',
        b.commitSha || 'local',
        Number(b.sutLoc || 1188),
        Number(b.eslintErrors || 0),
        Number(b.eslintWarnings || 0),
        b.qualityGate || 'UNKNOWN',
        Number(b.unitTotal || 0),
        Number(b.unitPassed || 0),
        Number(b.e2eTotal || 0),
        Number(b.e2ePassed || 0),
        Number(b.dockerReplicasMax || 3),
        Number(b.availabilityPct ?? 100),
        Number(b.p95LatencyMs || 0),
        b.failoverPassed !== false,
      ]
    );

    await pool.query(
      `INSERT INTO realtime_events (event_source, event_type, entity_id, summary, payload)
       VALUES ('CI_CD_PIPELINE', 'CI_RUN_REPORTED', $1, $2, $3::jsonb)`,
      [
        String(rows[0].id),
        `Pipeline ${rows[0].run_source} (${rows[0].commit_sha}): Unit ${rows[0].unit_passed}/${rows[0].unit_total}, E2E ${rows[0].e2e_passed}/${rows[0].e2e_total}, Disp. ${rows[0].availability_pct}%`,
        JSON.stringify(rows[0]),
      ]
    );

    const dashboard = await buildDashboardPayload();
    broadcastSse('metrics_update', {
      reason: 'CI_RUN_REPORTED',
      timestamp: new Date().toISOString(),
      dashboard,
    });

    res.status(201).json({ ok: true, run: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ai-governance/log', async (req, res) => {
  try {
    const b = req.body || {};
    const allowedVerdicts = ['ACEPTADA', 'ACEPTADA_CON_AJUSTE', 'RECHAZADA_ALUCINACION', 'RECHAZADA_REGLA'];
    if (!b.sqaProcess || !b.agentName || !b.artifactRef || !b.proposalSummary || !allowedVerdicts.includes(b.verdict)) {
      return res.status(400).json({ error: 'Campos obligatorios inválidos para ai_governance_logs' });
    }
    const isRejected = b.verdict.startsWith('RECHAZADA');

    const { rows } = await pool.query(
      `INSERT INTO ai_governance_logs
        (sqa_process, agent_name, mcp_tool, artifact_ref, proposal_summary, verdict, is_rejected, rejection_reason, reviewer_role)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [
        b.sqaProcess,
        b.agentName,
        b.mcpTool || 'mcp_agent',
        b.artifactRef,
        b.proposalSummary,
        b.verdict,
        isRejected,
        b.rejectionReason || '',
        b.reviewerRole || 'Escriba / Auditor',
      ]
    );

    await pool.query(
      `INSERT INTO realtime_events (event_source, event_type, entity_id, summary, payload)
       VALUES ('AI_GOVERNANCE', 'AI_VERDICT_LOGGED', $1, $2, $3::jsonb)`,
      [
        String(rows[0].id),
        `Gobernanza IA [${rows[0].verdict}] en ${rows[0].sqa_process} (${rows[0].agent_name})`,
        JSON.stringify(rows[0]),
      ]
    );

    const dashboard = await buildDashboardPayload();
    broadcastSse('metrics_update', {
      reason: 'AI_VERDICT_LOGGED',
      timestamp: new Date().toISOString(),
      dashboard,
    });

    res.status(201).json({ ok: true, log: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function start() {
  await initDatabaseWithRetry();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SQA Metrics Hub escuchando en http://0.0.0.0:${PORT}`);
  });

  await syncFromClickUp('STARTUP_SYNC');
  if (POLL_MS > 0) {
    setInterval(() => {
      syncFromClickUp('AUTO_POLL');
    }, POLL_MS);
  }
}

start().catch((err) => {
  console.error('Fallo fatal iniciando SQA Metrics Hub:', err);
  process.exit(1);
});
