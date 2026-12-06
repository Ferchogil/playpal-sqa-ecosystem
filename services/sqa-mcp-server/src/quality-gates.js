import fs from 'node:fs';
import path from 'node:path';

export const VALID_ISO25010_CHARACTERISTICS = [
  'Adecuación funcional',
  'Eficiencia de desempeño',
  'Compatibilidad',
  'Capacidad de interacción',
  'Fiabilidad',
  'Seguridad',
  'Mantenibilidad',
  'Flexibilidad',
];

export const VALID_ISO29119_TECHNIQUES = [
  'Partición de Equivalencia',
  'Análisis de Valores Límite',
  'Tabla de Decisión',
  'Transición de Estados',
  'Prueba de Carga y Escalabilidad',
  'Inspección Estática / AST',
];

export const VALID_BASELINE_CODES = [
  'HU-01..02',
  'HU-03..05',
  'HU-06..08',
  'RNF-2.1.1',
  'RNF-2.2.1',
  'RNF-2.3.1',
  'RNF-2.4.1',
  'DAS-v1.3',
];

export const VALID_SEVERITIES = ['Crítico', 'Alto', 'Medio', 'Bajo'];

/**
 * Verifica determinísticamente que un archivo y línea referenciados por un agente existan
 * físicamente dentro del SUT PlayPal (evitando alucinaciones y path traversal).
 */
export function validateSutFileAndLine(webappRoot, relativeFilePath, lineNumber) {
  if (!relativeFilePath || typeof relativeFilePath !== 'string') {
    return {
      valid: false,
      verdict: 'RECHAZADA_ALUCINACION',
      reason: 'Ruta de archivo faltante o inválida.',
    };
  }

  const rootResolved = path.resolve(webappRoot);
  const targetResolved = path.resolve(rootResolved, relativeFilePath);

  if (
    targetResolved !== rootResolved &&
    !targetResolved.startsWith(rootResolved + path.sep)
  ) {
    return {
      valid: false,
      verdict: 'RECHAZADA_REGLA',
      reason: `Ruta fuera del perímetro permitido del SUT: ${relativeFilePath}`,
    };
  }

  if (!fs.existsSync(targetResolved) || !fs.statSync(targetResolved).isFile()) {
    return {
      valid: false,
      verdict: 'RECHAZADA_ALUCINACION',
      reason: `Archivo inexistente en el repositorio real de PlayPal: ${relativeFilePath}`,
    };
  }

  const content = fs.readFileSync(targetResolved, 'utf8');
  const totalLines = content.split(/\r?\n/).length;

  if (lineNumber !== undefined && lineNumber !== null) {
    const line = Number(lineNumber);
    if (!Number.isInteger(line) || line < 1 || line > totalLines) {
      return {
        valid: false,
        verdict: 'RECHAZADA_ALUCINACION',
        reason: `Línea ${lineNumber} fuera de rango para ${relativeFilePath} (total: ${totalLines} líneas).`,
      };
    }
  }

  return {
    valid: true,
    verdict: 'ACEPTADA',
    reason: '',
    totalLines,
  };
}

export function validateTestCaseProposal(webappRoot, proposal) {
  const { characteristic, technique, baselineCode, targetFile, lineNumber } = proposal || {};

  if (!VALID_ISO25010_CHARACTERISTICS.includes(characteristic)) {
    return {
      valid: false,
      verdict: 'RECHAZADA_REGLA',
      reason: `Característica ISO/IEC 25010 inválida: "${characteristic}".`,
    };
  }

  if (!VALID_ISO29119_TECHNIQUES.includes(technique)) {
    return {
      valid: false,
      verdict: 'RECHAZADA_REGLA',
      reason: `Técnica de prueba ISO/IEC/IEEE 29119 inválida: "${technique}".`,
    };
  }

  if (!VALID_BASELINE_CODES.includes(baselineCode)) {
    return {
      valid: false,
      verdict: 'RECHAZADA_REGLA',
      reason: `Código de trazabilidad inexistente en Lista A: "${baselineCode}".`,
    };
  }

  return validateSutFileAndLine(webappRoot, targetFile, lineNumber);
}

export function validateDefectProposal(webappRoot, proposal) {
  const { code, severity, linkedBaselineCode, targetFile, lineNumber } = proposal || {};

  if (!code || !/^\[?[A-Z]+-[A-Z0-9-]+\]?$/.test(String(code).trim())) {
    return {
      valid: false,
      verdict: 'RECHAZADA_REGLA',
      reason: `Formato de código de defecto inválido: "${code}".`,
    };
  }

  if (!VALID_SEVERITIES.includes(severity)) {
    return {
      valid: false,
      verdict: 'RECHAZADA_REGLA',
      reason: `Severidad inválida: "${severity}". Permitidas: ${VALID_SEVERITIES.join(', ')}.`,
    };
  }

  if (!VALID_BASELINE_CODES.includes(linkedBaselineCode)) {
    return {
      valid: false,
      verdict: 'RECHAZADA_REGLA',
      reason: `Código de línea base inválido para Lista A: "${linkedBaselineCode}".`,
    };
  }

  if (targetFile) {
    return validateSutFileAndLine(webappRoot, targetFile, lineNumber);
  }

  return { valid: true, verdict: 'ACEPTADA', reason: '' };
}
