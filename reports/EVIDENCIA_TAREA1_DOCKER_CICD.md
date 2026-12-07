# Evidencia Técnica — Tarea 1: Entorno Docker Escalable y Pipeline CI/CD (PlayPal)

- **Fecha de ejecución:** 2026-12-07T02:33:56.082Z
- **Punto de entrada balanceado:** `http://localhost:8080` (`playpal-nginx-lb`)

## 1. Escalabilidad Horizontal (Docker Compose + Nginx Dynamic DNS)

| Escenario | Peticiones | Réplicas distintas | Disponibilidad | Latencia prom. (ms) | P95 (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Clúster base (3 réplicas) | 30 | 5 | 100% | 7.77 | 14.65 |
| Escalado en caliente (5 réplicas) | 50 | 5 | 100% | 4.76 | 6.93 |
| Failover (caída de `5b137c1a54b2`) | 20 | 4 | 100% | 4.08 | 5.94 |
| Restauración (3 réplicas) | 15 | 3 | 100% | 5.44 | 11.54 |

### Distribución de carga verificada (5 réplicas)
```json
{
  "5b137c1a54b2": 10,
  "677cde52270c": 10,
  "f50de4b6f199": 10,
  "bae788eab482": 10,
  "a7bc9f88f3af": 10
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
