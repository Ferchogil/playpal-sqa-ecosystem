import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import {
  validateDefectProposal,
  validateTestCaseProposal,
} from '../../services/sqa-mcp-server/src/quality-gates.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEBAPP_ROOT = path.resolve(__dirname, '../../apps/playpal-webapp');

describe('Compuertas Deterministas Anti-Alucinaciones MCP (Tarea 3)', () => {
  it('UT-MCP-01: Acepta caso de prueba válido sobre Login.jsx con estándar ISO 29119 y Lista A', () => {
    const res = validateTestCaseProposal(WEBAPP_ROOT, {
      characteristic: 'Capacidad de interacción',
      technique: 'Transición de Estados',
      baselineCode: 'HU-01..02',
      targetFile: 'src/screens/Login.jsx',
      lineNumber: 107,
    });

    expect(res.valid).toBe(true);
    expect(res.verdict).toBe('ACEPTADA');
  });

  it('UT-MCP-02: Rechaza por alucinación archivo Java inexistente en el repo real', () => {
    const res = validateTestCaseProposal(WEBAPP_ROOT, {
      characteristic: 'Seguridad',
      technique: 'Partición de Equivalencia',
      baselineCode: 'RNF-2.4.1',
      targetFile: 'src/controllers/ReservationController.java',
      lineNumber: 42,
    });

    expect(res.valid).toBe(false);
    expect(res.verdict).toBe('RECHAZADA_ALUCINACION');
    expect(res.reason).toContain('Archivo inexistente');
  });

  it('UT-MCP-03: Rechaza por alucinación número de línea fuera de rango en App.jsx', () => {
    const res = validateTestCaseProposal(WEBAPP_ROOT, {
      characteristic: 'Adecuación funcional',
      technique: 'Tabla de Decisión',
      baselineCode: 'HU-03..05',
      targetFile: 'src/App.jsx',
      lineNumber: 999,
    });

    expect(res.valid).toBe(false);
    expect(res.verdict).toBe('RECHAZADA_ALUCINACION');
    expect(res.reason).toContain('fuera de rango');
  });

  it('UT-MCP-04: Rechaza por regla código de trazabilidad inexistente en Lista A', () => {
    const res = validateDefectProposal(WEBAPP_ROOT, {
      code: 'DEF-TEST-01',
      severity: 'Alto',
      linkedBaselineCode: 'HU-99',
      targetFile: 'src/components/custom/Sidebar.jsx',
      lineNumber: 26,
    });

    expect(res.valid).toBe(false);
    expect(res.verdict).toBe('RECHAZADA_REGLA');
    expect(res.reason).toContain('Lista A');
  });
});
