import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadDotEnv } from './lib/env.mjs';

const ROOT_DIR = process.cwd();
loadDotEnv(ROOT_DIR);

const WEBAPP_DIR = path.join(ROOT_DIR, 'apps', 'playpal-webapp');
const REPORTS_DIR = path.join(ROOT_DIR, 'reports');
fs.mkdirSync(REPORTS_DIR, { recursive: true });

const eslintCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const result = spawnSync(eslintCmd, ['eslint', '.', '--format', 'json'], {
  cwd: WEBAPP_DIR,
  encoding: 'utf8',
  shell: process.platform === 'win32',
});

if (!result.stdout || !result.stdout.trim().startsWith('[')) {
  console.error('Error ejecutando ESLint:', result.stderr || result.error);
  process.exit(1);
}

const rawReportPath = path.join(REPORTS_DIR, 'eslint-report.json');
fs.writeFileSync(rawReportPath, result.stdout, 'utf8');

const files = JSON.parse(result.stdout);
let totalErrors = 0;
let totalWarnings = 0;
const findingsByFile = [];

for (const file of files) {
  totalErrors += file.errorCount;
  totalWarnings += file.warningCount;
  if (file.errorCount > 0 || file.warningCount > 0) {
    findingsByFile.push({
      file: path.relative(WEBAPP_DIR, file.filePath).replace(/\\/g, '/'),
      errors: file.errorCount,
      warnings: file.warningCount,
      rules: [...new Set(file.messages.map((m) => m.ruleId).filter(Boolean))],
      messages: file.messages.map((m) => ({
        line: m.line,
        column: m.column,
        severity: m.severity === 2 ? 'error' : 'warning',
        ruleId: m.ruleId,
        message: m.message,
      })),
    });
  }
}

const qualityGatePassed = totalErrors === 0;
const summary = {
  timestamp: new Date().toISOString(),
  tool: 'ESLint',
  target: 'apps/playpal-webapp',
  filesScanned: files.length,
  filesWithIssues: findingsByFile.length,
  totalErrors,
  totalWarnings,
  qualityGateStatus: qualityGatePassed ? 'PASSED' : 'FAILED_QUALITY_GATE',
  strictMode: process.env.STRICT_QUALITY_GATE === 'true',
  findingsByFile,
};

const summaryPath = path.join(REPORTS_DIR, 'eslint-summary.json');
fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf8');

console.log(`=== Auditoría Estática ESLint (PlayPal Webapp) ===`);
console.log(`Archivos analizados: ${summary.filesScanned}`);
console.log(`Archivos con hallazgos: ${summary.filesWithIssues}`);
console.log(`Errores: ${summary.totalErrors} | Warnings: ${summary.totalWarnings}`);
console.log(`Quality Gate: ${summary.qualityGateStatus}`);
for (const item of findingsByFile) {
  console.log(`  - ${item.file}: ${item.errors} error(es), ${item.warnings} warning(s) [${item.rules.join(', ')}]`);
}
console.log(`Reporte guardado en: reports/eslint-summary.json`);

if (process.env.STRICT_QUALITY_GATE === 'true' && !qualityGatePassed) {
  console.error('STRICT_QUALITY_GATE=true: abortando pipeline por errores de ESLint.');
  process.exit(1);
}
