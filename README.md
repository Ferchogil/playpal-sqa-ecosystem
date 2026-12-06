# PlayPal SQA Ecosystem — Infraestructura Docker Escalable y Pipeline CI/CD

Ecosistema DevOps y de Aseguramiento de la Calidad del Software (SQA) para el sistema **PlayPal** (`apps/playpal-webapp`, React 19 + Vite 6 + Tailwind CSS v4), implementado por el rol DevOps (Fernando José Gil Soares — Equipo T6 P14, UCAB 2026-2).

## Estructura del Repositorio

- `apps/playpal-webapp/`: Código fuente original del SUT sin alteraciones (preservando hallazgos reales de auditoría).
- `Dockerfile` & `infra/webapp/default.conf`: Imagen multi-stage (`node:22-alpine` → `nginx:1.27-alpine`) con endpoint `/healthz` y cabecera `X-PlayPal-Replica` por contenedor.
- `infra/nginx/nginx.conf`: Balanceador de carga Nginx con resolución DNS dinámica (`127.0.0.11 valid=2s`), `proxy_next_upstream` y endpoints `/lb-health` y `/lb-status`.
- `docker-compose.yml`: Clúster escalable (`playpal-webapp` x3 por defecto + `playpal-nginx-lb` en puerto `8080`) y perfil opcional `sonarqube` (`SonarQube Community + PostgreSQL 16`).
- `tests/unit/` & `tests/e2e/`: Pruebas unitarias (Vitest + React Testing Library) y E2E contra el balanceador (Playwright).
- `scripts/`: Scripts de auditoría ESLint (`run-eslint-audit.mjs`), prueba de escalado/failover (`verify-scaling.mjs`) e integración con ClickUp API v2 (`clickup-ci-sync.mjs`).
- `.github/workflows/ci-sqa.yml`: Pipeline CI/CD completo en GitHub Actions.

## Uso Rápido

### 1. Instalar dependencias
```bash
npm run install:all
```

### 2. Desplegar el clúster Docker con 3 réplicas detrás de Nginx
```bash
docker compose up -d --build --scale playpal-webapp=3
docker compose ps
```
Accede en el navegador a `http://localhost:8080`, `http://localhost:8080/lb-health` y `http://localhost:8080/lb-status`.

### 3. Escalar horizontalmente en caliente (ej. a 5 réplicas)
```bash
docker compose up -d --scale playpal-webapp=5 --no-recreate
```

### 4. Levantar SonarQube Community (opcional para inspección estática avanzada)
```bash
docker compose --profile sonarqube up -d
```
Disponible en `http://localhost:9000`.

### 5. Ejecutar la suite SQA completa y verificación de escalado/failover
```bash
npm run audit:eslint
npm run test:unit
npm run verify:scaling
npm run test:e2e
```

### 6. Integración con ClickUp API v2 y GitHub Actions
1. Copia `.env.example` a `.env` y coloca tu token `CLICKUP_API_TOKEN=pk_...`.
2. Descubre los IDs exactos de tu espacio `QA T6` (`Lista A`, `Lista B` y tareas):
   ```bash
   npm run clickup:discover
   ```
3. Completa `CLICKUP_TASK_ID` y `CLICKUP_LIST_B_ID` en `.env` (para local) y configúralos en GitHub:
   - **Secret:** `CLICKUP_API_TOKEN`
   - **Variables:** `CLICKUP_TASK_ID`, `CLICKUP_LIST_B_ID`, `AUTO_CREATE_DEFECTS`
4. Ejecuta la sincronización manual o automática desde GitHub Actions:
   ```bash
   npm run clickup:sync
   ```

## Índice Maestro de Entregables (5 Tareas DevOps — Equipo T6 P14)

| Tarea | Entregable Principal | Ruta / Acceso |
| :--- | :--- | :--- |
| **1. Docker Escalable & CI/CD** | `Dockerfile`, `docker-compose.yml`, Nginx LB y GitHub Actions | [`.github/workflows/ci-sqa.yml`](.github/workflows/ci-sqa.yml) · [`reports/EVIDENCIA_TAREA1_DOCKER_CICD.md`](reports/EVIDENCIA_TAREA1_DOCKER_CICD.md) |
| **2. Métricas Automatizadas** | BD PostgreSQL (`bd_metricas_sqa`), webhooks ClickUp y Monitor SSE (`:3001`) | [`infra/db/init/01_schema_metricas_sqa.sql`](infra/db/init/01_schema_metricas_sqa.sql) · [`reports/EVIDENCIA_TAREA2_METRICAS_TIEMPO_REAL.md`](reports/EVIDENCIA_TAREA2_METRICAS_TIEMPO_REAL.md) |
| **3. Integración Agéntica MCP** | Servidor MCP oficial (6 procesos SQA) + compuertas anti-alucinación | [`mcp_config.json`](mcp_config.json) · [`services/sqa-mcp-server/src/index.js`](services/sqa-mcp-server/src/index.js) · [`reports/EVIDENCIA_TAREA3_MCP_AGENTICO.md`](reports/EVIDENCIA_TAREA3_MCP_AGENTICO.md) |
| **4. Arquitectura UML y C4** | 5 diagramas UML 2.5 / C4 (PlantUML, Mermaid, PNG/SVG) bajo ISO 42010 | [`docs/architecture/ARQUITECTURA_ECOSISTEMA_UML_C4.md`](docs/architecture/ARQUITECTURA_ECOSISTEMA_UML_C4.md) · [`docs/architecture/rendered/`](docs/architecture/rendered/) |
| **5. Autoevaluación ISO 25010 + IA** | Resumen PACS + Matriz operacionalizada Anexo + recolección empírica | [`docs/self-evaluation/RESUMEN_AUTOEVALUACION_PACS.md`](docs/self-evaluation/RESUMEN_AUTOEVALUACION_PACS.md) · [`docs/self-evaluation/ANEXO_MATRIZ_COMPLETA_ISO25010_IA.md`](docs/self-evaluation/ANEXO_MATRIZ_COMPLETA_ISO25010_IA.md) |

