import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { loadDotEnv, readJsonIfExists } from './lib/env.mjs';

const ROOT_DIR = process.cwd();
loadDotEnv(ROOT_DIR);

const HUB_URL = (process.env.METRICS_HUB_URL || 'http://localhost:3001').replace(/\/$/, '');
const REPORTS_DIR = path.join(ROOT_DIR, 'reports');
fs.mkdirSync(REPORTS_DIR, { recursive: true });

function parseJsonLines(cmd) {
  try {
    const out = execSync(cmd, { cwd: ROOT_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    if (!out) return [];
    return out.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line));
  } catch (err) {
    console.warn(`Advertencia ejecutando "${cmd}": ${err.message}`);
    return [];
  }
}

async function main() {
  console.log('=== Recolección Empírica de Métricas del Ecosistema SQA ===');

  const containerStats = parseJsonLines('docker stats --no-stream --format "{{json .}}"');
  const imagesRaw = parseJsonLines('docker image ls --format "{{json .}}"');
  const relevantImages = imagesRaw.filter((img) =>
    ['playpal-sqa-ecosystem-playpal-webapp', 'playpal-sqa-ecosystem-sqa-metrics-hub', 'nginx', 'postgres', 'node'].includes(
      img.Repository
    )
  );

  let dashboard = null;
  try {
    const res = await fetch(`${HUB_URL}/api/metrics/dashboard`);
    if (res.ok) dashboard = await res.json();
  } catch (err) {
    console.warn('No se pudo consultar sqa-metrics-hub:', err.message);
  }

  const eslint = readJsonIfExists(path.join(REPORTS_DIR, 'eslint-summary.json'));
  const vitest = readJsonIfExists(path.join(REPORTS_DIR, 'vitest-report.json'));
  const scaling = readJsonIfExists(path.join(REPORTS_DIR, 'scaling-evidence.json'));
  const metricsRt = readJsonIfExists(path.join(REPORTS_DIR, 'metrics-realtime-evidence.json'));
  const mcpEv = readJsonIfExists(path.join(REPORTS_DIR, 'mcp-agentic-evidence.json'));
  const playwright = readJsonIfExists(path.join(REPORTS_DIR, 'playwright-report.json'));

  const empirical = {
    timestamp: new Date().toISOString(),
    containers: containerStats.map((c) => ({
      name: c.Name,
      cpu: c.CPUPerc,
      memUsage: c.MemUsage,
      memPerc: c.MemPerc,
      pids: c.PIDs,
    })),
    images: relevantImages.map((i) => ({
      repository: i.Repository,
      tag: i.Tag,
      size: i.Size,
    })),
    liveKpis: dashboard?.kpis || null,
    liveProcessCoverage: dashboard?.procesosSqa || [],
    liveAiAudit: dashboard?.auditoriaIa || [],
    ciRunsCount: dashboard?.ciRuns?.length ?? 0,
    reportsSummary: {
      eslint: eslint
        ? {
            filesScanned: eslint.filesScanned,
            filesWithIssues: eslint.filesWithIssues,
            totalErrors: eslint.totalErrors,
            totalWarnings: eslint.totalWarnings,
            qualityGateStatus: eslint.qualityGateStatus,
          }
        : null,
      vitest: vitest
        ? {
            total: vitest.numTotalTests,
            passed: vitest.numPassedTests,
            failed: vitest.numFailedTests,
          }
        : null,
      playwright: playwright?.stats
        ? {
            expected: playwright.stats.expected,
            unexpected: playwright.stats.unexpected,
          }
        : null,
      scaling: scaling
        ? {
            baselineReplicas: scaling.baseline3Replicas.uniqueReplicasCount,
            baselineAvgMs: scaling.baseline3Replicas.avgLatencyMs,
            baselineP95Ms: scaling.baseline3Replicas.p95LatencyMs,
            scaledReplicas: scaling.scaled5Replicas.uniqueReplicasCount,
            scaledAvgMs: scaling.scaled5Replicas.avgLatencyMs,
            scaledP95Ms: scaling.scaled5Replicas.p95LatencyMs,
            failoverAvailabilityPct: scaling.failoverTest.availabilityPct,
            failoverP95Ms: scaling.failoverTest.p95LatencyMs,
          }
        : null,
      realtimeMetrics: metricsRt
        ? {
            ssePropagationMs: metricsRt.ssePropagationMs,
            mttrDuringClosureH: metricsRt.kpisDuringClosure?.mttr_horas,
          }
        : null,
      mcp: mcpEv
        ? {
            toolsCount: mcpEv.mcpInventory?.tools?.length,
            resourcesCount: mcpEv.mcpInventory?.resources?.length,
            promptsCount: mcpEv.mcpInventory?.prompts?.length,
            sutFiles: mcpEv.sutManifest?.totalFiles,
            sutLines: mcpEv.sutManifest?.totalLines,
            sseUpdatesReceived: mcpEv.sseUpdatesReceived,
          }
        : null,
    },
  };

  fs.writeFileSync(path.join(REPORTS_DIR, 'ecosystem-empirical-metrics.json'), JSON.stringify(empirical, null, 2), 'utf8');
  console.log(JSON.stringify(empirical, null, 2));
}

main().catch((err) => {
  console.error('Error recolectando métricas empíricas:', err.message);
  process.exit(1);
});
