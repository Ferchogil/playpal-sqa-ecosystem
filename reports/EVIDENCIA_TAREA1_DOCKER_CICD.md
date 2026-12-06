# Evidencia Técnica — Tarea 1: Entorno Docker Escalable y Pipeline CI/CD (PlayPal)

- **Fecha de ejecución:** 2026-12-06T18:53:28.810Z
- **Punto de entrada balanceado:** `http://localhost:8080` (`playpal-nginx-lb`)

## 1. Escalabilidad Horizontal (Docker Compose + Nginx Dynamic DNS)

| Escenario | Peticiones | Réplicas distintas | Disponibilidad | Latencia prom. (ms) | P95 (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Clúster base (3 réplicas) | 30 | 3 | 100% | 4.9 | 6.61 |
| Escalado en caliente (5 réplicas) | 50 | 5 | 100% | 4.26 | 6.61 |
| Failover (caída de `5b137c1a54b2`) | 20 | 4 | 100% | 3.89 | 5.36 |
| Restauración (3 réplicas) | 15 | 3 | 100% | 4.13 | 5.45 |

### Distribución de carga verificada (5 réplicas)
```json
{
  "bae788eab482": 10,
  "a7bc9f88f3af": 10,
  "5b137c1a54b2": 10,
  "bbb79481915e": 10,
  "1c6bd1ed7621": 10
}
```

## 2. Auditoría Estática del SUT (ESLint)
- **Estado Quality Gate:** `FAILED_QUALITY_GATE` (9 errores, 7 warnings en 21 archivos)
  - `src/components/custom/3dCanvasBalls.jsx`: 0 errores, 6 warnings (react-refresh/only-export-components, react-hooks/exhaustive-deps)
  - `src/components/custom/BallCanvas.jsx`: 1 errores, 1 warnings (react-hooks/exhaustive-deps, no-unused-vars)
  - `src/components/custom/SearchFilter.jsx`: 6 errores, 0 warnings (no-unused-vars)
  - `src/components/custom/Sidebar.jsx`: 1 errores, 0 warnings (no-unused-vars)
  - `src/screens/Login.jsx`: 1 errores, 0 warnings (no-unused-vars)

## 3. Pruebas Unitarias (Vitest + React Testing Library)
- **Total:** 9 | **Pasaron:** 9 | **Fallaron:** 0

## 4. Pruebas E2E contra el Balanceador (Playwright)
- **Pasaron:** 3 | **Fallaron:** 1 | **Omitidas:** 0
