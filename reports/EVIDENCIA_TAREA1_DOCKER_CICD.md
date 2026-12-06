# Evidencia Técnica — Tarea 1: Entorno Docker Escalable y Pipeline CI/CD (PlayPal)

- **Fecha de ejecución:** 2026-12-06T03:41:18.031Z
- **Punto de entrada balanceado:** `http://localhost:8080` (`playpal-nginx-lb`)

## 1. Escalabilidad Horizontal (Docker Compose + Nginx Dynamic DNS)

| Escenario | Peticiones | Réplicas distintas | Disponibilidad | Latencia prom. (ms) | P95 (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Clúster base (3 réplicas) | 30 | 3 | 100% | 4.22 | 5.7 |
| Escalado en caliente (5 réplicas) | 50 | 5 | 100% | 3.38 | 4.08 |
| Failover (caída de `bcc6d0e383e7`) | 20 | 4 | 100% | 3.62 | 5.36 |
| Restauración (3 réplicas) | 15 | 3 | 100% | 3.68 | 5.51 |

### Distribución de carga verificada (5 réplicas)
```json
{
  "23fb8abb8265": 10,
  "bcc6d0e383e7": 10,
  "05aa0ff2ce70": 10,
  "074dc81a1680": 10,
  "260054ce8b7f": 10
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
- **Total:** 5 | **Pasaron:** 5 | **Fallaron:** 0
