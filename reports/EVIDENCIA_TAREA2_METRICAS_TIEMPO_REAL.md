# Evidencia Técnica — Tarea 2: Entorno de Métricas Automatizado en Tiempo Real

- **Fecha de verificación:** 2026-12-06T04:59:46.779Z
- **Base de datos separada:** `PostgreSQL 16` (`bd_metricas_sqa`)
- **Monitor Web en vivo (SSE):** `http://localhost:3001`
- **Latencia de propagación ClickUp → Webhook/BD → SSE → Navegador:** **1131 ms**

## 1. Conexión directa para Power BI Desktop (Rol: Líder de Métricas)

| Parámetro | Valor |
| :--- | :--- |
| **Servidor** | `localhost:5432` |
| **Base de datos** | `bd_metricas_sqa` |
| **Usuario** | `sqa_admin` |
| **Vistas SQL analíticas** | `v_kpi_resumen_ejecutivo`, `v_avance_por_rol`, `v_defectos_trazabilidad`, `v_procesos_gestion_sqa`, `v_auditoria_ia` |

## 2. Prueba en Vivo de Actualización Automática (`[DEF-UI-01]`)

| Indicador | Antes (`pendiente`) | Durante cierre (`cerrado`) | Restaurado |
| :--- | :---: | :---: | :---: |
| Defectos abiertos | 4 | 3 | 4 |
| Defectos cerrados | 0 | 1 | 0 |
| MTTR (horas) | 0.00 | 0.42 | 0.00 |

## 3. Instantánea de KPIs SQA en PostgreSQL

- **Avance Iteración 2:** 5.00% (1/20 tareas)
- **Avance Global (Iter. 1 + 2):** 72.46% (50/69 tareas)
- **Densidad de defectos:** 3.01 defectos / KLOC (4 defectos en 1.330 KLOC)
- **DRE (Eficiencia de Remoción):** 50.00%
- **Disponibilidad Docker / Latencia P95:** 100.00% / 4.08 ms
- **Tasa de Rechazo de IA (HITL):** 25.00% (1/4 propuestas)

## 4. Evidencias Visuales Generadas
- `reports/captura-monitor-antes.png`
- `reports/captura-monitor-despues.png`