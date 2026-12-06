# Anexo — Matriz Completa de Autoevaluación del Ecosistema Tecnológico y Agéntico (ISO/IEC 25010 e IA)

**Proyecto:** Aseguramiento de la Calidad del Software — PlayPal (Equipo T6 P14, UCAB 2026-2)  
**Responsable:** Fernando José Gil Soares (DevOps)  
**Estándares:** ISO/IEC 25010, ISO/IEC 25059:2023, ISO/IEC TR 24028:2020, ISO/IEC 42001:2023 e ISO/IEC 15939:2017  

---

## Sección A — Escala de Medición y Línea Base Empírica del Entorno

### Escala de Valoración (1 a 5)
- **5 (Óptimo):** Cumple al 100 % los umbrales con evidencia automatizada continua en local y CI/CD.
- **4 (Satisfactorio):** Cumple los umbrales operativos con limitaciones documentadas y no bloqueantes.
- **3 (Aceptable):** Operación funcional parcial o dependiente de pasos manuales puntuales.
- **2 / 1 (Deficiente):** Incumplimiento de umbrales o ausencia de evidencia verificable.

### Métricas Empíricas Recolectadas en Vivo (`2026-12-06T13:29:41Z`, `npm run eval:collect`)

| Contenedor en Ejecución | Imagen | Uso de RAM Real | CPU % | PIDs | Estado |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `playpal-nginx-lb` | `nginx:1.27-alpine` (`74.5 MB`) | `10.89 MiB` | `0.00%` | 13 | Healthy |
| `playpal-webapp-1` | `playpal-sqa-ecosystem-playpal-webapp` (`74.1 MB`) | `11.04 MiB` | `0.00%` | 13 | Healthy |
| `playpal-webapp-2` | `playpal-sqa-ecosystem-playpal-webapp` (`74.1 MB`) | `12.25 MiB` | `0.08%` | 13 | Healthy |
| `playpal-webapp-3` | `playpal-sqa-ecosystem-playpal-webapp` (`74.1 MB`) | `10.68 MiB` | `0.00%` | 13 | Healthy |
| `playpal-sqa-metrics-db` | `postgres:16-alpine` (`420 MB`) | `39.72 MiB` | `0.39%` | 7 | Healthy |
| `playpal-sqa-metrics-hub` | `playpal-sqa-ecosystem-sqa-metrics-hub` (`261 MB`) | `36.73 MiB` | `0.17%` | 11 | Healthy |
| **Total Clúster Activo (6 contenedores)** | — | **`121.31 MiB` (`0.77 %` de 15.55 GiB)** | **`0.64%`** | **70** | **100 % Healthy** |

---

## Sección B — Matriz Operacionalizada ISO/IEC 25010 (Calidad de Producto del Ecosistema)

| Característica | Subcaracterística | Indicador Operacional | Medición Real Obtenida | Meta / Umbral | Nivel | Evidencia en Repositorio | Limitación y Mejora Propuesta |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| **Adecuación funcional** | Completitud funcional | % de procesos SQA soportados (Planificación, Dirección, Ejecución, Monitoreo, Control, Evaluación) | **100 % (6/6)** herramientas MCP y vistas en `:3001` | 6/6 procesos | **5** | `services/sqa-mcp-server/src/index.js`, `v_procesos_gestion_sqa` | Extender con recolección directa de JMeter/ZAP al integrarse Backend Java |
| **Adecuación funcional** | Corrección funcional | Exactitud en sincronización ClickUp, cálculo de KPIs y detección sin alterar SUT | **69/69** tareas, **8/8** ítems `Lista A`, **5/5** defectos `Lista B`, **9/9** tests unitarios | 100 % consistencia | **5** | `reports/metrics-realtime-evidence.json`, `tests/unit/` | Depende de convención `[COD]` en títulos para enlazar automáticamente `Lista A` |
| **Adecuación funcional** | Pertinencia funcional | Adecuación a las necesidades de los 5 roles sin hojas de cálculo | **5/5** roles cubiertos (Docker/CI, BD+Power BI, MCP, Auditoría IA) | Sin Excel/Sheets | **5** | `infra/db/init/01_schema_metricas_sqa.sql`, `docs/architecture/` | Incorporar exportador PDF/CSV directo desde `:3001` para adjuntos rápidos |
| **Eficiencia de desempeño** | Comportamiento temporal | Latencia P95 en Nginx (5 réplicas) y propagación SSE ClickUp → UI | P95 **4.08 ms** (5 réplicas); SSE **1,131 ms** | P95 < 100 ms; SSE < 5 s | **5** | `reports/scaling-evidence.json`, `reports/metrics-realtime-evidence.json` | Medido en loopback local/runner; validar bajo WAN con usuarios remotos |
| **Eficiencia de desempeño** | Utilización de recursos | Consumo RAM total de los 6 contenedores y tamaño de imagen del SUT | **121.31 MiB** RAM total; imagen SUT **74.1 MB** | < 512 MiB RAM | **5** | `reports/ecosystem-empirical-metrics.json`, `Dockerfile` | Perfil opcional `sonarqube` requiere ~2 GiB adicionales al activarse |
| **Eficiencia de desempeño** | Capacidad | Balanceo equitativo bajo ráfagas concurrentes en escalado 3 → 5 | **50/50** peticiones distribuidas 10/10/10/10/10 (0 fallos) | 0 % errores | **5** | `scripts/verify-scaling.mjs` | Evaluar con pruebas de estrés sostenido (> 500 req/s) en Apache JMeter |
| **Compatibilidad** | Coexistencia | Aislamiento de puertos, redes y BD sin colisiones en local ni GitHub Runner | Red bridge `playpal-sqa-net`; BD en `5432` (local) / `5433` (CI) | 0 colisiones | **5** | `docker-compose.yml`, `.github/workflows/ci-sqa.yml` | Parametrización completa en `.env.example` |
| **Compatibilidad** | Interoperabilidad | Integración automática entre herramientas heterogéneas | **5 integraciones activas** (GitHub Actions, ClickUp API v2, PostgreSQL, SSE, MCP stdio) | ≥ 4 integraciones | **5** | `scripts/clickup-ci-sync.mjs`, `services/sqa-metrics-hub/src/server.js` | En redes tras NAT el webhook requiere túnel público; mitigado con Delta-Sync 10 s |
| **Capacidad de interacción** | Reconocibilidad y aprendibilidad | Claridad de estructura y documentación de arranque | `README.md` + guías UML/C4 + 6 tarjetas KPI semafóricas en `:3001` | Arranque ≤ 3 comandos | **5** | `README.md`, `services/sqa-metrics-hub/public/index.html` | Añadir tooltips explicativos con fórmulas ISO 15939 en cada KPI del monitor |
| **Capacidad de interacción** | Operabilidad | Actualización en vivo sin recarga y botón de sincronización manual | **11** eventos SSE empujados en vivo sin recargar navegador | 0 recargas manuales | **4** | `services/sqa-metrics-hub/public/app.js` | Agregar filtros interactivos por rol, severidad y fase en la tabla de defectos |
| **Capacidad de interacción** | Protección frente a errores | Idempotencia en creación de tickets y validación de payloads | `0` tickets duplicados `[CI-ESLint]` / `[DEF-NAV-01]`; HTTP 400 ante campos inválidos | 0 duplicados | **5** | `scripts/clickup-ci-sync.mjs`, `services/sqa-metrics-hub/src/server.js` | Añadir validación de esquema JSON formal con Zod en endpoints REST del Hub |
| **Fiabilidad** | Madurez / Disponibilidad | Tasa de disponibilidad durante operación normal y en pipeline CI/CD | **100.00 %** en local y **4/4** runs consecutivos exitosos en GitHub Actions | ≥ 99.5 % | **5** | `reports/EVIDENCIA_TAREA1_DOCKER_CICD.md`, GitHub Actions Runs | — |
| **Fiabilidad** | Tolerancia a fallos | Disponibilidad al detener abruptamente 1 contenedor réplica | **100.00 %** (20/20 peticiones exitosas con 4 réplicas restantes, P95 `5.36 ms`) | 0 peticiones perdidas | **4** | `scripts/verify-scaling.mjs` (`failoverTest`) | `playpal-nginx-lb` y `sqa-metrics-db` son instancia única (SPOF); escalar a HA en prod |
| **Fiabilidad** | Recuperabilidad | Healthchecks automáticos, `restart: unless-stopped` y restauración de réplicas | Restauración 5 → 3 réplicas validada; reintento automático BD (15 intentos) | Recuperación < 30 s | **4** | `docker-compose.yml`, `services/sqa-metrics-hub/src/server.js` | Agregar backups automáticos programados (`pg_dump`) del volumen `sqa_metrics_pgdata` |
| **Seguridad** | Confidencialidad e Integridad | Exclusión de secretos en Git y preservación intacta del SUT auditado | `.env` en `.gitignore` (**0** secretos expuestos); **0** ediciones al código `src/` del SUT | 0 fugas / 0 alteración SUT | **5** | `.gitignore`, `.env.example`, `git status` | Mover `CLICKUP_API_TOKEN` local hacia gestor de secretos del SO en despliegues multiusuario |
| **Seguridad** | Autenticidad y Trazabilidad | Verificación de webhooks HMAC y bitácora inmutable de eventos | Soporte `x-signature` HMAC-SHA256; tabla `realtime_events` + `X-PlayPal-Replica` | 100 % eventos trazados | **4** | `services/sqa-metrics-hub/src/server.js`, `infra/webapp/default.conf` | Activar TLS/HTTPS obligatorio y autenticación de usuario si el monitor `:3001` se publica en Internet |
| **Mantenibilidad** | Modularidad y Reusabilidad | Separación física de servicios, scripts y librerías compartidas | `apps/`, `infra/`, `services/sqa-metrics-hub/`, `services/sqa-mcp-server/`, `scripts/lib/env.mjs` | Bajo acoplamiento | **5** | Árbol del repositorio `playpal-sqa-ecosystem` | Extraer cliente ClickUp común a `scripts/lib/clickup.mjs` para reducir duplicidad entre scripts |
| **Mantenibilidad** | Analizabilidad y Capacidad de prueba | Cobertura automatizada de las herramientas SQA y observabilidad de logs | **9/9** pruebas Vitest (`UT-01..05`, `UT-MCP-01..04`) + **4/4** Playwright E2E + ESLint | 100 % suite verde | **5** | `tests/unit/`, `tests/e2e/`, `reports/` | Añadir pruebas de integración automatizadas específicas para rutas REST de `sqa-metrics-hub` |
| **Mantenibilidad** | Modificabilidad | Parametrización por variables de entorno y perfiles Compose | `LB_PORT`, `METRICS_DB_PORT`, `STRICT_QUALITY_GATE`, perfil `sonarqube` | 0 hardcoding de entorno | **5** | `.env.example`, `docker-compose.yml` | — |
| **Flexibilidad / Portabilidad** | Adaptabilidad y Escalabilidad | Escalado horizontal dinámico y compatibilidad multi-SO | Escalado en vivo `3 → 5 → 3` con DNS Docker; ejecución validada en Win11 y Ubuntu CI | Escalado sin downtime | **5** | `infra/nginx/nginx.conf`, `scripts/verify-scaling.mjs` | Compatible con Docker Swarm / Kubernetes mediante manifiestos equivalentes |
| **Flexibilidad / Portabilidad** | Instalabilidad | Reproducibilidad desde cero con contenedores y `npm run install:all` | Build limpio en `ubuntu-latest` en **1m38s–1m55s** incluyendo Docker + Playwright | < 5 min setup CI | **5** | `Dockerfile`, `.github/workflows/ci-sqa.yml` | Documentado requisito de WSL 2 en estaciones Windows 11 sin Docker previo |
| **Flexibilidad / Portabilidad** | Reemplazabilidad | Desacoplamiento de piezas (ClickUp, Power BI, agente MCP) | Vistas SQL estándar consumibles por Power BI/Grafana; servidor MCP estándar SDK 1.32.2 | Interfaces estándar | **5** | `mcp_config.json`, `01_schema_metricas_sqa.sql` | Permite migrar de ClickUp a Jira implementando un único adaptador en `sqa-metrics-hub` |

---

## Sección C — Matriz Operacionalizada de Calidad y Gobernanza de Sistemas con IA

*(Basada en ISO/IEC 25059:2023, ISO/IEC TR 24028:2020 e ISO/IEC 42001:2023)*

| Dimensión de Calidad IA | Criterio Evaluado en el Ecosistema | Medición Real Verificada | Nivel (1–5) | Mecanismo Implementado | Limitación y Mejora |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **1. Gobernabilidad y Políticas (ISO 42001)** | Definición formal de reglas de uso de IA, estándares permitidos y roles responsables | **3** prompts gobernados + **1** recurso `sqa://playpal/governance-policy` activos | **5** | `AP2` sección 2.9 + servidor `playpal-sqa-mcp` codificando listas cerradas ISO 25010/29119/`Lista A` | Mantener actualización de `VALID_BASELINE_CODES` ante nuevos sprints de PlayPal |
| **2. Confiabilidad y Anti-Alucinaciones (ISO 25059 / TR 24028)** | Bloqueo determinista de rutas, clases o líneas inventadas antes de afectar ClickUp o PACS | **100 %** de alucinaciones bloqueadas (`4/4` tests `UT-MCP`, `2/2` sondas falsas en flujo E2E) | **5** | `validateSutFileAndLine`, `validateTestCaseProposal`, `validateDefectProposal` en `quality-gates.js` | Verifica sintaxis/existencia física y norma, no lógica semántica profunda de negocio |
| **3. Medición de Tasa de Rechazo (Auditoría)** | Registro cuantitativo auditable de propuestas aceptadas, ajustadas y rechazadas | **25.00 %** tasa de rechazo medida en vivo (**3** rechazos / **12** propuestas en `bd_metricas_sqa`) | **5** | Tabla `ai_governance_logs` + vista SQL `v_auditoria_ia` + panel en `:3001` | Clasifica 4 veredictos (`ACEPTADA`, `ACEPTADA_CON_AJUSTE`, `RECHAZADA_ALUCINACION`, `RECHAZADA_REGLA`) |
| **4. Controlabilidad y Human-in-the-Loop (HITL)** | Capacidad humana de supervisar, ajustar o rechazar salidas antes del cierre | **100 %** de acciones críticas condicionadas a compuerta y rol revisor (`reviewer_role`) | **5** | Campo obligatorio `reviewerRole` en `ai_governance_logs` y regla de cierre en ClickUp | Integrar botón de aprobación/rechazo directo en la UI web del monitor para el Auditor |
| **5. Transparencia y Trazabilidad (TR 24028)** | Vinculación de cada intervención agéntica con su herramienta MCP, artefacto y marca temporal | **12/12** registros trazados con `agent_name`, `mcp_tool`, `artifact_ref` y evento SSE | **5** | `sqa://playpal/sut-manifest`, `realtime_events` y comentarios automáticos en ClickUp | Conservar exportación JSON/Markdown en `reports/mcp-agentic-evidence.json` para anexos |
| **6. Mantenibilidad y Seguridad de Agentes (ISO 25059)** | Desacoplamiento por protocolo estándar y prevención de fugas/path traversal | Protocolo **JSON-RPC 2.0** (`@modelcontextprotocol/sdk` v1.32.2); validación `path.resolve` | **5** | `services/sqa-mcp-server/src/index.js` + `mcp_config.json` portable | En `stdio` local hereda permisos de usuario; usar contenedores aislados si se expone por HTTP/SSE |

---

## Sección D — Comparativa Evolutiva: Iteración 1 vs. Iteración 2

| Aspecto del Ecosistema | Iteración 1 (Fase Estática) | Iteración 2 (Fase Dinámica y Agéntica) |
| :--- | :--- | :--- |
| **Almacenamiento y Dashboards de Métricas** | Hojas de cálculo en Google Sheets con riesgo de sobreescritura de fórmulas | Base de datos separada **PostgreSQL 16 (`bd_metricas_sqa`)** + Monitor **SSE (:3001)** + vistas para **Power BI** |
| **Sincronización con ClickUp** | Manual entre Google Sheets y ClickUp | Automatizada por **API REST v2, Webhooks y Delta-Sync 10 s** (`QA T6`, `Lista A`, `Lista B`) |
| **Despliegue y Pruebas del SUT** | Documental (sin ejecución de código) | Contenedor **Docker multi-stage** escalable (`3 → 5` réplicas) tras **Nginx LB**, CI/CD **GitHub Actions** y suite ESLint/Vitest/Playwright |
| **Uso de Inteligencia Artificial** | Chats manuales (Gemini/Claude/NotebookLM) registrados en enlaces | **Servidor MCP oficial** cubriendo los **6 procesos SQA** con compuertas deterministas y medición real de **tasa de rechazo (25.00 %)** |
| **Modelado Arquitectónico** | Infograma estático descriptivo (`AP2`) | **5 vistas formales en UML 2.5 y C4** (PlantUML, Mermaid, PNG/SVG) bajo **ISO/IEC/IEEE 42010** |
