import fs from 'node:fs';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { chromium } from '@playwright/test';
import { loadDotEnv } from './lib/env.mjs';

const ROOT_DIR = process.cwd();
loadDotEnv(ROOT_DIR);

const CI_SMOKE = process.argv.includes('--ci-smoke');
const HUB_URL = (process.env.METRICS_HUB_URL || 'http://localhost:3001').replace(/\/$/, '');
const REPORTS_DIR = path.join(ROOT_DIR, 'reports');
fs.mkdirSync(REPORTS_DIR, { recursive: true });

const CLICKUP_API = 'https://api.clickup.com/api/v2';
const TOKEN = process.env.CLICKUP_API_TOKEN || '';
const TAREA3_ID = process.env.CLICKUP_TASK_TAREA3_ID || '1dfej6fxreb';

function parseToolText(result) {
  const txt = result?.content?.[0]?.text || '{}';
  try {
    return JSON.parse(txt);
  } catch {
    return { raw: txt };
  }
}

async function openSseCounter() {
  const controller = new AbortController();
  try {
    const res = await fetch(`${HUB_URL}/api/stream`, { signal: controller.signal });
    if (!res.ok || !res.body) return { getCount: () => 0, close: () => {} };
    let updateEvents = 0;
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    const pump = (async () => {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split('\n\n');
          buffer = chunks.pop() || '';
          for (const c of chunks) {
            if (c.includes('event: metrics_update')) updateEvents++;
          }
        }
      } catch {
        // closed cleanly
      }
    })();

    return {
      getCount: () => updateEvents,
      close: () => {
        controller.abort();
        return pump;
      },
    };
  } catch {
    return { getCount: () => 0, close: () => {} };
  }
}

async function main() {
  console.log(`=== Flujo Agéntico MCP End-to-End (${CI_SMOKE ? 'CI_SMOKE' : 'LIVE'}) ===`);

  const sse = await openSseCounter();

  const transport = new StdioClientTransport({
    command: 'node',
    args: ['services/sqa-mcp-server/src/index.js'],
    cwd: ROOT_DIR,
    env: {
      ...process.env,
      ...(CI_SMOKE ? { CLICKUP_API_TOKEN: '' } : {}),
    },
  });

  const client = new Client(
    { name: 'playpal-sqa-orchestrator', version: '1.0.0' },
    { capabilities: {} }
  );

  await client.connect(transport);

  const [{ tools }, { resources }, { prompts }] = await Promise.all([
    client.listTools(),
    client.listResources(),
    client.listPrompts(),
  ]);
  console.log(`1) Servidor MCP conectado: ${tools.length} herramientas, ${resources.length} recursos, ${prompts.length} prompts.`);

  if (tools.length !== 6 || resources.length !== 3 || prompts.length !== 3) {
    throw new Error(`Inventario MCP inesperado: tools=${tools.length}, resources=${resources.length}, prompts=${prompts.length}`);
  }

  // Leer recurso real del SUT para fundamentar las decisiones
  const manifestRes = await client.readResource({ uri: 'sqa://playpal/sut-manifest' });
  const manifest = JSON.parse(manifestRes.contents[0].text);
  console.log(`2) Recurso sqa://playpal/sut-manifest leído: ${manifest.totalFiles} archivos, ${manifest.totalLines} LOC.`);

  // Proceso 1: PLANIFICACIÓN (1 propuesta válida + 1 alucinación bloqueada)
  const planValid = parseToolText(
    await client.callTool({
      name: 'sqa_plan_test_cases_29119',
      arguments: {
        agentName: 'Tester-MCP-Agent',
        caseCode: 'TC-LOGIN-01',
        title: 'Alternancia de estado Sign in a Sign up en Login.jsx',
        characteristic: 'Capacidad de interacción',
        technique: 'Transición de Estados',
        baselineCode: 'HU-01..02',
        targetFile: 'src/screens/Login.jsx',
        lineNumber: 107,
      },
    })
  );

  const planHallucinated = parseToolText(
    await client.callTool({
      name: 'sqa_plan_test_cases_29119',
      arguments: {
        agentName: 'Tester-MCP-Agent',
        caseCode: 'TC-FAKE-99',
        title: 'Validar servicio Java inexistente BookingService',
        characteristic: 'Seguridad',
        technique: 'Partición de Equivalencia',
        baselineCode: 'HU-06..08',
        targetFile: 'src/backend/BookingService.java',
        lineNumber: 80,
      },
    })
  );
  console.log(`3) [Planificación] Válida=${planValid.verdict} | Alucinación=${planHallucinated.verdict}`);
  if (!planValid.accepted || planHallucinated.accepted) {
    throw new Error('Fallo en compuerta de Planificación MCP');
  }

  // Proceso 2: DIRECCIÓN
  const direction = parseToolText(
    await client.callTool({
      name: 'sqa_direct_team_workload',
      arguments: { agentName: 'Leader-MCP-Agent' },
    })
  );
  console.log(`4) [Dirección] Roles con carga activa analizados: ${direction.rolesSummary?.length || 0}`);

  // Proceso 3: EJECUCIÓN
  const execution = parseToolText(
    await client.callTool({
      name: 'sqa_execute_automated_suite',
      arguments: { agentName: 'DevOps-MCP-Agent' },
    })
  );
  console.log(`5) [Ejecución] LB reachable=${execution.loadBalancerReachable}, replica=${execution.replicaServed}`);

  // Proceso 4: CONTROL (1 alucinación bloqueada + 1 defecto real trazable a Lista A)
  const defectHallucinated = parseToolText(
    await client.callTool({
      name: 'sqa_control_report_defect',
      arguments: {
        agentName: 'Audit-MCP-Agent',
        code: 'DEF-FAKE-99',
        title: 'Error inexistente en CheckoutPayment.jsx',
        description: 'Propuesta sintética para validar compuerta anti-alucinaciones.',
        severity: 'Alto',
        linkedBaselineCode: 'HU-06..08',
        targetFile: 'src/screens/CheckoutPayment.jsx',
        lineNumber: 250,
        reviewerRole: 'Escriba / Auditor',
      },
    })
  );

  const defectReal = parseToolText(
    await client.callTool({
      name: 'sqa_control_report_defect',
      arguments: {
        agentName: 'Audit-MCP-Agent',
        code: 'DEF-NAV-01',
        title: 'Enlaces de navegación rotos (/home, /profile, /settings) en Sidebar.jsx sin rutas definidas en App.jsx',
        description:
          'Los enlaces <a href="/home">, <a href="/profile"> y <a href="/settings"> en Sidebar.jsx (líneas 26-41) apuntan a rutas no declaradas en BrowserRouter de App.jsx.',
        severity: 'Alto',
        linkedBaselineCode: 'RNF-2.2.1',
        targetFile: 'src/components/custom/Sidebar.jsx',
        lineNumber: 26,
        reviewerRole: 'Analista / Tester',
      },
    })
  );
  console.log(
    `6) [Control] Alucinación=${defectHallucinated.verdict} (bloqueada=${defectHallucinated.blockedClickUpCreation}) | Real=${defectReal.verdict} (ClickUp=${defectReal.clickupResult?.mode})`
  );
  if (defectHallucinated.accepted || !defectReal.accepted) {
    throw new Error('Fallo en compuerta de Control MCP');
  }

  // Proceso 5: MONITOREO
  const monitoring = parseToolText(
    await client.callTool({
      name: 'sqa_monitor_realtime_kpis',
      arguments: { agentName: 'Metrics-MCP-Agent' },
    })
  );
  console.log(`7) [Monitoreo] Sync OK=${monitoring.syncOk} | Defectos=${monitoring.kpis?.total_defectos}`);

  // Proceso 6: EVALUACIÓN
  const evaluation = parseToolText(
    await client.callTool({
      name: 'sqa_evaluate_ai_governance',
      arguments: { agentName: 'Auditor-MCP-Agent' },
    })
  );
  console.log(
    `8) [Evaluación] Tasa rechazo IA=${evaluation.kpis?.tasa_rechazo_ia_pct}% (${evaluation.kpis?.rechazos_ia}/${evaluation.kpis?.total_propuestas_ia})`
  );

  await client.close();
  await new Promise((r) => setTimeout(r, 800));
  const sseUpdatesReceived = sse.getCount();
  await sse.close();

  const evidence = {
    timestamp: new Date().toISOString(),
    mode: CI_SMOKE ? 'CI_SMOKE' : 'LIVE',
    mcpInventory: {
      tools: tools.map((t) => t.name),
      resources: resources.map((r) => r.uri),
      prompts: prompts.map((p) => p.name),
    },
    sutManifest: { totalFiles: manifest.totalFiles, totalLines: manifest.totalLines },
    sseUpdatesReceived,
    processes: {
      planificacion: { valid: planValid, hallucinated: planHallucinated },
      direccion: direction,
      ejecucion: execution,
      control: { hallucinated: defectHallucinated, real: defectReal },
      monitoreo: { syncOk: monitoring.syncOk, kpis: monitoring.kpis },
      evaluacion: evaluation,
    },
  };

  fs.writeFileSync(path.join(REPORTS_DIR, 'mcp-agentic-evidence.json'), JSON.stringify(evidence, null, 2), 'utf8');

  if (!CI_SMOKE) {
    const isLocalWin = process.platform === 'win32' && !process.env.CI;
    const browser = await chromium.launch(isLocalWin ? { channel: 'msedge', headless: true } : { headless: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    await page.goto(HUB_URL, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.getElementById('kpi-ia-val')?.textContent !== '--%');
    await page.screenshot({ path: path.join(REPORTS_DIR, 'captura-monitor-mcp-tiempo-real.png'), fullPage: true });
    await browser.close();

    writeMarkdownEvidence(evidence);

    if (TOKEN && TOKEN !== 'pk_replace_me') {
      const k = evaluation.kpis || {};
      const commentText = [
        `🤖 **Flujo Agéntico MCP Operativo en los 6 Procesos SQA (Tarea 3)**`,
        `- **Servidor MCP:** \`playpal-sqa-mcp\` (\`@modelcontextprotocol/sdk\` sobre stdio): **6 herramientas**, **3 recursos**, **3 prompts gobernados**.`,
        `- **Compuerta Anti-Alucinaciones:** 2 propuestas falsas bloqueadas (\`BookingService.java\` y \`CheckoutPayment.jsx\`) antes de afectar ClickUp.`,
        `- **Creación automática trazable en Lista B:** \`[DEF-NAV-01]\` verificado en \`Sidebar.jsx:26\` (trazado a \`RNF-2.2.1\`, estado ClickUp: \`${defectReal.clickupResult?.mode}\`).`,
        `- **Monitoreo SSE en vivo:** **${sseUpdatesReceived}** actualizaciones push recibidas en \`${HUB_URL}\`.`,
        `- **Evaluación IA (Auditor):** Tasa de rechazo actual **${k.tasa_rechazo_ia_pct}%** (**${k.rechazos_ia}** rechazos / **${k.total_propuestas_ia}** propuestas auditadas).`,
      ].join('\n');

      const res = await fetch(`${CLICKUP_API}/task/${TAREA3_ID}/comment`, {
        method: 'POST',
        headers: { Authorization: TOKEN, 'Content-Type': 'application/json' },
        body: JSON.stringify({ comment_text: commentText, notify_all: false }),
      });
      const resJson = await res.json();
      console.log(`9) Evidencia publicada en ClickUp Tarea 3 (${TAREA3_ID}, commentId=${resJson.id}).`);
    }
  }
}

function writeMarkdownEvidence(ev) {
  const k = ev.processes.evaluacion.kpis || {};
  const md = [
    '# Evidencia Técnica — Tarea 3: Integración Agéntica (MCP) y Actualización Automática de Monitores',
    '',
    `- **Fecha de ejecución:** ${ev.timestamp}`,
    `- **Servidor MCP:** \`services/sqa-mcp-server/src/index.js\` (\`mcp_config.json\`)`,
    `- **Actualizaciones SSE recibidas en tiempo real:** ${ev.sseUpdatesReceived}`,
    '',
    '## 1. Cobertura de los 6 Procesos de Gestión SQA vía MCP',
    '',
    '| Proceso SQA | Herramienta MCP | Resultado Verificado |',
    '| :--- | :--- | :--- |',
    `| 1. Planificación | \`sqa_plan_test_cases_29119\` | Caso válido (\`TC-LOGIN-01\`) \`${ev.processes.planificacion.valid.verdict}\`; archivo Java alucinado \`${ev.processes.planificacion.hallucinated.verdict}\` |`,
    `| 2. Dirección | \`sqa_direct_team_workload\` | Analizados ${ev.processes.direccion.rolesSummary?.length ?? 0} roles con tareas en Iteración 2 |`,
    `| 3. Ejecución | \`sqa_execute_automated_suite\` | Sonda LB: \`${ev.processes.ejecucion.loadBalancerReachable}\` (réplica \`${ev.processes.ejecucion.replicaServed}\`, ${ev.sutManifest.totalLines} LOC) |`,
    `| 4. Monitoreo | \`sqa_monitor_realtime_kpis\` | Sync ClickUp→PostgreSQL OK (\`${ev.processes.monitoreo.syncOk}\`), ${ev.processes.monitoreo.kpis?.total_defectos ?? '--'} defectos activos |`,
    `| 5. Control | \`sqa_control_report_defect\` | \`[DEF-FAKE-99]\` bloqueado (\`${ev.processes.control.hallucinated.verdict}\`); \`[DEF-NAV-01]\` en \`Sidebar.jsx:26\` -> \`${ev.processes.control.real.clickupResult?.mode}\` |`,
    `| 6. Evaluación | \`sqa_evaluate_ai_governance\` | Tasa de rechazo IA recalculada: **${k.tasa_rechazo_ia_pct}%** (${k.rechazos_ia}/${k.total_propuestas_ia}) |`,
    '',
    '## 2. Evidencia Visual Generada',
    '- `reports/captura-monitor-mcp-tiempo-real.png`',
  ];
  fs.writeFileSync(path.join(REPORTS_DIR, 'EVIDENCIA_TAREA3_MCP_AGENTICO.md'), md.join('\n'), 'utf8');
}

main().catch((err) => {
  console.error('Error en flujo agéntico MCP:', err.message);
  process.exit(1);
});
