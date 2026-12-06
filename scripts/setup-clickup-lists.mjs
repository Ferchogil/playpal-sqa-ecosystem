import { loadDotEnv } from './lib/env.mjs';

const ROOT_DIR = process.cwd();
loadDotEnv(ROOT_DIR);

const CLICKUP_API = 'https://api.clickup.com/api/v2';
const TOKEN = process.env.CLICKUP_API_TOKEN;
const FOLDER_ID = process.env.CLICKUP_FOLDER_ID || '901711734565';
const TAREA1_ID = process.env.CLICKUP_TASK_ID || '1dfej6fxre9';

if (!TOKEN || TOKEN === 'pk_replace_me') {
  console.error('Falta CLICKUP_API_TOKEN válido en .env o entorno.');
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
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const err = new Error(`ClickUp API ${res.status} en ${endpoint}: ${JSON.stringify(json)}`);
    err.status = res.status;
    throw err;
  }
  return json;
}

const LIST_A_NAME = 'Lista A - Artefactos y Base Auditada';
const LIST_B_NAME = 'Lista B - Registro de Defectos y Hallazgos';

const BASELINE_ITEMS = [
  {
    name: '[HU-01..02] Registro, Inicio de Sesión y Perfil de Usuario',
    description: 'Línea base Sprint 1 (ERS / PlayPal Webapp): autenticación de Usuarios y Proveedores en /login.',
    priority: 2,
  },
  {
    name: '[HU-03..05] Gestión de Sedes y Canchas (Rol Proveedor)',
    description: 'Línea base Sprint 1 (ERS / PlayPal Webapp): alta y consulta de complejos deportivos y canchas (/my-venues).',
    priority: 2,
  },
  {
    name: '[HU-06..08] Catálogo, Filtros de Búsqueda y Reserva de Canchas (Regla 12h)',
    description: 'Línea base Sprint 1 (ERS / PlayPal Webapp): búsqueda (/browse), visualización de reservas (/my-reservations) y regla mínima de 12 horas.',
    priority: 2,
  },
  {
    name: '[RNF-2.1.1] Eficiencia de Desempeño y Escalabilidad Horizontal',
    description: 'Requisito no funcional refactorizado en Fase Estática: soporte de réplicas detrás de balanceador Nginx bajo tráfico concurrente.',
    priority: 2,
  },
  {
    name: '[RNF-2.2.1] Capacidad de Interacción y Usabilidad Frontend',
    description: 'Requisito no funcional de interfaz web React 19 + Tailwind CSS v4 y animaciones visuales.',
    priority: 3,
  },
  {
    name: '[RNF-2.3.1] Fiabilidad, Disponibilidad y Tolerancia a Fallos (Failover)',
    description: 'Disponibilidad continua ante caída de contenedores con recuperación automática mediante proxy_next_upstream y healthchecks.',
    priority: 2,
  },
  {
    name: '[RNF-2.4.1] Seguridad, Autenticación JWT y Control de Acceso por Rol',
    description: 'Control de acceso por rol (UserExclusiveRoute / ProviderExclusiveRoute) y autenticación JWT definida en DAS v1.3.',
    priority: 1,
  },
  {
    name: '[DAS-v1.3] Conformidad Arquitectónica (React SPA + Backend Hexagonal)',
    description: 'Correspondencia entre el Documento de Arquitectura del Software v1.3 y el repositorio auditado de PlayPal.',
    priority: 2,
  },
];

const INITIAL_DEFECTS = [
  {
    name: '[DEF-ARQ-01] Ausencia de implementación Backend Spring Boot y guardas de ruta prometidas en DAS v1.3',
    description:
      'Severidad: Crítico | Trazabilidad: [DAS-v1.3], [RNF-2.4.1]\n' +
      'Hallazgo verificado en el repositorio PlayPal-Webapp-main: únicamente contiene el Frontend React SPA con datos mock en pantalla, sin código Backend Spring Boot ni guardas UserExclusiveRoute/ProviderExclusiveRoute en App.jsx (incluye además ruta anidada mal formada /my-venues:id).',
    priority: 1,
  },
  {
    name: '[DEF-UI-01] Comilla doble residual sin cerrar en VenueCard.jsx ("Numero de Canchas:)',
    description:
      'Severidad: Bajo | Trazabilidad: [HU-03..05]\n' +
      'Detectado automáticamente por prueba unitaria UT-02 (Vitest + React Testing Library) en apps/playpal-webapp/src/components/common/VenueCard.jsx línea 11: texto renderizado con comilla doble inicial residual.',
    priority: 3,
  },
  {
    name: '[DEF-UI-02] Expresión aritmética inválida (NaN) en animationDelay de AnimatedPieces.jsx',
    description:
      'Severidad: Bajo | Trazabilidad: [RNF-2.2.1]\n' +
      "Detectado automáticamente por prueba unitaria UT-05 (Vitest) en apps/playpal-webapp/src/components/common/AnimatedPieces.jsx línea 14: expresión `offset / + 's'` omite el divisor numérico y produce NaN en animationDelay.",
    priority: 3,
  },
];

async function ensureList(existingLists, name, content, customStatuses = null) {
  const found = existingLists.find((l) => l.name === name);
  if (found) {
    console.log(`Lista existente reutilizada: ${found.name} (id=${found.id})`);
    return found;
  }

  if (customStatuses) {
    try {
      const created = await clickupFetch(`/folder/${FOLDER_ID}/list`, {
        method: 'POST',
        body: JSON.stringify({
          name,
          content,
          override_statuses: true,
          statuses: customStatuses,
        }),
      });
      console.log(`Lista creada con estados personalizados: ${created.name} (id=${created.id})`);
      return created;
    } catch (err) {
      console.warn(`No se pudieron aplicar estados personalizados en ${name} (${err.message}); creando con estados del espacio...`);
    }
  }

  const created = await clickupFetch(`/folder/${FOLDER_ID}/list`, {
    method: 'POST',
    body: JSON.stringify({ name, content }),
  });
  console.log(`Lista creada: ${created.name} (id=${created.id})`);
  return created;
}

async function seedIfEmpty(listId, listLabel, items) {
  const { tasks = [] } = await clickupFetch(`/list/${listId}/task?include_closed=true`);
  if (tasks.length > 0) {
    console.log(`${listLabel} ya contiene ${tasks.length} tarea(s); se omite carga inicial.`);
    return tasks.length;
  }
  for (const item of items) {
    const created = await clickupFetch(`/list/${listId}/task`, {
      method: 'POST',
      body: JSON.stringify(item),
    });
    console.log(`  + [${listLabel}] Creada: ${created.name} (id=${created.id})`);
  }
  return items.length;
}

async function main() {
  const { lists = [] } = await clickupFetch(`/folder/${FOLDER_ID}/list?archived=false`);

  const listA = await ensureList(
    lists,
    LIST_A_NAME,
    'Ítems de línea base auditados de PlayPal (HUs, RNFs y componentes DAS v1.3) para trazabilidad bidireccional.'
  );

  const listB = await ensureList(
    lists,
    LIST_B_NAME,
    'Registro centralizado de defectos, hallazgos de inspección y fallas del pipeline CI/CD SQA.',
    [
      { status: 'abierto', type: 'open', color: '#d33d44', orderindex: 0 },
      { status: 'en corrección', type: 'custom', color: '#f9d900', orderindex: 1 },
      { status: 'en re-verificación', type: 'custom', color: '#5f55ee', orderindex: 2 },
      { status: 'cerrado', type: 'closed', color: '#008844', orderindex: 3 },
    ]
  );

  await seedIfEmpty(listA.id, 'Lista A', BASELINE_ITEMS);
  await seedIfEmpty(listB.id, 'Lista B', INITIAL_DEFECTS);

  const updatedTask = await clickupFetch(`/task/${TAREA1_ID}`, {
    method: 'PUT',
    body: JSON.stringify({ status: 'en curso' }),
  });
  console.log(`Estado de Tarea 1 (${updatedTask.id}) actualizado a: ${updatedTask.status?.status}`);
  console.log(`\nCLICKUP_LIST_A_ID=${listA.id}`);
  console.log(`CLICKUP_LIST_B_ID=${listB.id}`);
}

main().catch((err) => {
  console.error('Error en setup-clickup-lists:', err.message);
  process.exit(1);
});
