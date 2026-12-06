# Evidencia Técnica — Tarea 5: Autoevaluación del Ecosistema Tecnológico (ISO/IEC 25010 + IA)

- **Fecha de evaluación y medición empírica:** 2026-12-06
- **Resumen ejecutivo para el cuerpo del PACS (≤ 30 páginas):** `docs/self-evaluation/RESUMEN_AUTOEVALUACION_PACS.md`
- **Matriz operacionalizada completa para el Anexo:** `docs/self-evaluation/ANEXO_MATRIZ_COMPLETA_ISO25010_IA.md`
- **Script de recolección empírica:** `scripts/collect-ecosystem-metrics.mjs` (`npm run eval:collect`)

## Resultados Sintéticos
- **Calificación Global del Ecosistema (ISO/IEC 25010 + IA):** **4.7 / 5.0 (93.3 %)**
- **Huella real del clúster en ejecución (6 contenedores):** **121.31 MiB** RAM total (`0.77 %` del host)
- **Escalabilidad y Failover:** 5/5 réplicas activas (P95 `4.08 ms`), **100.00 %** disponibilidad ante caída de contenedor
- **Tiempo real (ClickUp → PostgreSQL → SSE → Navegador):** **1,131 ms**
- **Gobernanza y Calidad de IA:** **100 %** bloqueo determinista de archivos/líneas inexistentes (`UT-MCP-01..04`) y **25.00 %** tasa de rechazo medida en `bd_metricas_sqa` (`3/12` propuestas)
