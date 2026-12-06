# Arquitectura Formal del Ecosistema Tecnológico y Agéntico SQA — PlayPal

**Autor:** Fernando José Gil Soares (Rol DevOps — Equipo T6 P14, UCAB 2026-2)  
**Estándares de referencia:** ISO/IEC/IEEE 42010:2022, UML 2.5, Modelo C4, IEEE 730, ISO/IEC 25010 e ISO/IEC/IEEE 15289  

---

## SECCIÓN 1 — SÍNTESIS PARA EL CUERPO DEL PACS (TEXTO LISTO PARA INTEGRAR ≤ 30 PÁGINAS)

Para dar soporte integral a la Fase Dinámica y superar las limitaciones manuales identificadas en la Iteración 1 (dependencia de hojas de cálculo y sincronización manual), el ecosistema tecnológico de SQA para **PlayPal** evolucionó hacia una **arquitectura desacoplada, contenerizada y orientada a eventos en tiempo real**, gobernada mediante el protocolo estándar **MCP (Model Context Protocol)**.

La arquitectura se articula en cuatro planos integrados (ver **Figura A — C4 Nivel 2: Contenedores** y **Figura B — UML 2.5: Componentes Agénticos MCP**):

1. **Plano de Despliegue Escalable del SUT (Docker + Nginx):** El sistema auditado (`apps/playpal-webapp`, React 19 + Vite 6 + Tailwind v4) se empaqueta mediante un `Dockerfile` multi-stage sin alterar su código fuente original —preservando íntegros los hallazgos estáticos y dinámicos— y se despliega en **3 a 5 réplicas horizontales** detrás del balanceador inverso `playpal-nginx-lb` (`:8080`) con resolución DNS dinámica (`127.0.0.11`) y tolerancia a fallos (`proxy_next_upstream`).
2. **Plano de Verificación Continua (CI/CD + Suite SQA):** Cada cambio en GitHub (`Ferchogil/playpal-sqa-ecosystem`) dispara el pipeline `.github/workflows/ci-sqa.yml`, ejecutando análisis estático (ESLint y perfil opcional SonarQube Community), pruebas unitarias (Vitest + React Testing Library), pruebas de escalabilidad y failover en Docker, pruebas E2E en navegador (Playwright) y publicación automática hacia ClickUp y PostgreSQL.
3. **Plano de Datos y Monitoreo en Tiempo Real (PostgreSQL + SSE):** En cumplimiento de la directriz docente, se eliminó el uso de hojas de cálculo como panel de métricas. Los datos residen en una **base de datos separada** (`sqa-metrics-db`, PostgreSQL 16, esquema `bd_metricas_sqa` con 6 tablas y 5 vistas analíticas ISO/IEC 15939), alimentada automáticamente por `sqa-metrics-hub` (`:3001`) vía webhooks y Delta-Sync cada 10 s desde ClickUp (`QA T6`, `Lista A` y `Lista B`), exponiendo actualización push vía **Server-Sent Events (SSE)** y conexión SQL directa para **Power BI Desktop**.
4. **Plano Agéntico Gobernado (Servidor MCP + Compuertas Anti-Alucinación):** El servidor `playpal-sqa-mcp` (`@modelcontextprotocol/sdk` sobre `stdio`) expone **6 herramientas especializadas**, **3 recursos de anclaje real** y **3 prompts gobernados**, asistiendo explícitamente a los **6 procesos de gestión SQA** bajo compuertas deterministas (`quality-gates.js`) y supervisión *Human-in-the-Loop (HITL)* que bloquean archivos o requisitos alucinados y registran la **tasa de rechazo de IA** para auditoría.

### Soporte Explícito a los 6 Procesos de Gestión SQA

| Proceso de Gestión SQA | Responsable(s) | Herramienta MCP / Integración en el Ecosistema | Evidencia / Indicador Generado |
| :--- | :--- | :--- | :--- |
| **1. Planificación** | Líder General · Tester | `sqa_plan_test_cases_29119` + `Lista A` (ClickUp) | Casuística ISO 29119 validada contra archivos reales del SUT y `Lista A` |
| **2. Dirección** | Líder General | `sqa_direct_team_workload` + vista `v_avance_por_rol` | Balance de carga y cuellos de botella por rol en Iteración 2 |
| **3. Ejecución** | Todos los roles | `sqa_execute_automated_suite` + `ci-sqa.yml` + Docker LB | Resultados ESLint, Vitest (9/9), Playwright (4/4), escalado 3→5 y failover |
| **4. Monitoreo** | Líder General · Métricas | `sqa_monitor_realtime_kpis` + `sqa-metrics-hub` (SSE) + Power BI | KPIs en vivo en `:3001` y vistas SQL `:5432` sin hojas de cálculo |
| **5. Control** | Líder General · Tester | `sqa_control_report_defect` + webhooks ClickUp `Lista B` | Tickets trazables sin duplicados y recálculo automático de MTTR/densidad |
| **6. Evaluación** | Escriba / Auditor | `sqa_evaluate_ai_governance` + vista `v_auditoria_ia` | Dictamen auditable de **tasa de rechazo y alucinaciones de IA** |

> **Figuras recomendadas para incluir en el cuerpo del PACS:**  
> - `docs/architecture/rendered/02_c4_contenedores_ecosistema.png`  
> - `docs/architecture/rendered/03_uml_componentes_agentico_mcp.png`

---

## SECCIÓN 2 — DESCRIPCIÓN ARQUITECTÓNICA COMPLETA PARA ANEXO (ISO/IEC/IEEE 42010)

### 2.1 Interesados (Stakeholders) y Preocupaciones (Concerns)

| Interesado (Rol) | Preocupación Arquitectónica Principal | Vistas que Responden al Interés |
| :--- | :--- | :--- |
| **Líder General (Germán Moreno)** | Visibilidad continua de los 6 procesos SQA, avance vs. plan y control de hitos | C4 Contexto, C4 Contenedores, UML Componentes MCP |
| **DevOps (Fernando Gil)** | Escalabilidad horizontal, failover, CI/CD reproducible, seguridad de secretos y gobernanza MCP | C4 Contenedores, UML Despliegue, UML Secuencia |
| **Analista y Tester (Carlos Greham)** | Entorno estable detrás de Nginx, trazabilidad de casos y gestión de defectos en `Lista B` | C4 Contenedores, UML Despliegue, UML Secuencia |
| **Líder de Métricas (Leonardo Lezama)** | Integridad referencial en PostgreSQL, disponibilidad de vistas SQL para Power BI y frescura SSE | C4 Contenedores, UML Secuencia |
| **Escriba y Auditor (Alejandro Márquez)** | Auditabilidad de salidas de IA, medición de tasa de rechazo y trazabilidad normativa | UML Componentes MCP, UML Secuencia |

### 2.2 Inventario Técnico de Contenedores, Puertos y Protocolos

| Componente | Tecnología / Imagen | Puerto | Protocolo | Responsabilidad |
| :--- | :--- | :---: | :--- | :--- |
| `playpal-nginx-lb` | `nginx:1.27-alpine` | `8080 → 80` | HTTP/1.1 | Balanceo round-robin DNS dinámico, failover y `/lb-status` |
| `playpal-webapp` (x3..x5) | `node:22-alpine` → `nginx:1.27-alpine` | `8080` (interno) | HTTP/1.1 | Servicio del frontend PlayPal SPA, `/healthz` y `X-PlayPal-Replica` |
| `playpal-sqa-metrics-db` | `postgres:16-alpine` | `5432 → 5432` | TCP / SQL | Almacenamiento separado `bd_metricas_sqa` (6 tablas, 5 vistas) |
| `playpal-sqa-metrics-hub` | `Node.js 22 + Express` | `3001 → 3001` | HTTP / SSE | Conector ClickUp, webhooks, API gobernanza IA y monitor en vivo |
| `playpal-sqa-mcp` | `@modelcontextprotocol/sdk` | Proceso local | JSON-RPC 2.0 (`stdio`) | Orquestación agéntica de 6 herramientas + compuertas anti-alucinación |
| `sonarqube` + `sonarqube-db` | `sonarqube:community` + `postgres:16` | `9000 → 9000` | HTTP | Perfil opcional (`--profile sonarqube`) para análisis estático profundo |

---

### 2.3 Catálogo de las 5 Vistas Modeladas

#### Vista 1 — C4 Nivel 1: Contexto del Ecosistema
- **Fuentes:** [`01_c4_contexto_ecosistema.puml`](plantuml/01_c4_contexto_ecosistema.puml) · [`01_c4_contexto_ecosistema.mmd`](mermaid/01_c4_contexto_ecosistema.mmd)
- **Renderizados:** [`01_c4_contexto_ecosistema.png`](rendered/01_c4_contexto_ecosistema.png) · [`01_c4_contexto_ecosistema.svg`](rendered/01_c4_contexto_ecosistema.svg)

![C4 Nivel 1 - Contexto del Ecosistema](rendered/01_c4_contexto_ecosistema.png)

#### Vista 2 — C4 Nivel 2: Contenedores del Ecosistema
- **Fuentes:** [`02_c4_contenedores_ecosistema.puml`](plantuml/02_c4_contenedores_ecosistema.puml) · [`02_c4_contenedores_ecosistema.mmd`](mermaid/02_c4_contenedores_ecosistema.mmd)
- **Renderizados:** [`02_c4_contenedores_ecosistema.png`](rendered/02_c4_contenedores_ecosistema.png) · [`02_c4_contenedores_ecosistema.svg`](rendered/02_c4_contenedores_ecosistema.svg)

![C4 Nivel 2 - Contenedores del Ecosistema](rendered/02_c4_contenedores_ecosistema.png)

#### Vista 3 — UML 2.5: Componentes de la Arquitectura Agéntica MCP (6 Procesos SQA)
- **Fuentes:** [`03_uml_componentes_agentico_mcp.puml`](plantuml/03_uml_componentes_agentico_mcp.puml) · [`03_uml_componentes_agentico_mcp.mmd`](mermaid/03_uml_componentes_agentico_mcp.mmd)
- **Renderizados:** [`03_uml_componentes_agentico_mcp.png`](rendered/03_uml_componentes_agentico_mcp.png) · [`03_uml_componentes_agentico_mcp.svg`](rendered/03_uml_componentes_agentico_mcp.svg)

![UML 2.5 - Componentes Agénticos MCP](rendered/03_uml_componentes_agentico_mcp.png)

#### Vista 4 — UML 2.5: Despliegue de Infraestructura, CI/CD y ClickUp
- **Fuentes:** [`04_uml_despliegue_infraestructura.puml`](plantuml/04_uml_despliegue_infraestructura.puml) · [`04_uml_despliegue_infraestructura.mmd`](mermaid/04_uml_despliegue_infraestructura.mmd)
- **Renderizados:** [`04_uml_despliegue_infraestructura.png`](rendered/04_uml_despliegue_infraestructura.png) · [`04_uml_despliegue_infraestructura.svg`](rendered/04_uml_despliegue_infraestructura.svg)

![UML 2.5 - Despliegue de Infraestructura](rendered/04_uml_despliegue_infraestructura.png)

#### Vista 5 — UML 2.5: Secuencia del Flujo Agéntico MCP, Compuertas IA y SSE en Tiempo Real
- **Fuentes:** [`05_uml_secuencia_ciclo_sqa_sse.puml`](plantuml/05_uml_secuencia_ciclo_sqa_sse.puml) · [`05_uml_secuencia_ciclo_sqa_sse.mmd`](mermaid/05_uml_secuencia_ciclo_sqa_sse.mmd)
- **Renderizados:** [`05_uml_secuencia_ciclo_sqa_sse.png`](rendered/05_uml_secuencia_ciclo_sqa_sse.png) · [`05_uml_secuencia_ciclo_sqa_sse.svg`](rendered/05_uml_secuencia_ciclo_sqa_sse.svg)

![UML 2.5 - Secuencia Agéntica MCP y SSE](rendered/05_uml_secuencia_ciclo_sqa_sse.png)

---

### 2.4 Código Fuente Mermaid Embebido (Respaldo Portable)

```mermaid
flowchart LR
    subgraph PROC["6 Procesos de Gestión SQA"]
        P1["1. Planificación"]
        P2["2. Dirección"]
        P3["3. Ejecución"]
        P4["4. Monitoreo"]
        P5["5. Control"]
        P6["6. Evaluación"]
    end

    AG["Agente IA / IDE (mcp_config.json)"]
    HITL["Supervisión Humana (HITL)"]
    TOOLS["6 Herramientas MCP"]
    GATE["Compuerta Determinista (quality-gates.js)"]
    SUT["SUT PlayPal (apps/playpal-webapp/src)"]
    CU["ClickUp API v2 (Lista B)"]
    HUB["sqa-metrics-hub (:3001)"]
    DB[("PostgreSQL bd_metricas_sqa")]

    P1 & P2 & P3 & P4 & P5 & P6 --> AG
    HITL -.-> AG
    AG --> TOOLS --> GATE
    GATE --> SUT
    GATE -->|"Solo si ACEPTADA"| CU
    TOOLS --> HUB --> DB --> P6
```
