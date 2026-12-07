# Convergence Report: Corrector de Tareas HC — Alumno

> **Slug:** corrector-tareas-hc-alumno-lamb
> **Spec Version:** 1.0
> **Date:** 2026-12-07
> **Verdict:** CONVERGED

## Summary

| Metric | Value |
|--------|-------|
| Total Acceptance Criteria | 12 |
| Verified | 11 |
| Partial | 1 |
| Failed | 0 |
| Not Testable | 0 |

## Detailed Verification

| AC ID | Acceptance Criterion | Status | Evidence | Notes |
|-------|----------------------|--------|----------|-------|
| AC-1 | Único index.html autocontenido, sin servidor | ✅ Verified | `index.html` (1 archivo, CSS/JS embebidos); sin fetch salvo Gemini | |
| AC-2 | Dos pestañas de tarea | ✅ Verified | `tests/core.test.mjs::renderTaskTabs...`, `setActiveTask cambia/rechaza` | |
| AC-3 | Recuadros de reglas 01-04 | ✅ Verified | `tests/core.test.mjs::renderReglas muestra las 4 reglas` | |
| AC-4 | Zona de subida PDF/Word/Excel/MD/CSV | ✅ Verified | `tests/extract.test.mjs` (CSV, MD, XLSX, PDF, DOCX), `tests/upload.test.mjs` | |
| AC-5 | Simulador empieza en 0 | ✅ Verified | `tests/core.test.mjs::createBlankState devuelve simulador en 0` | |
| AC-6 | IA BYOK rellena campos automáticamente | ✅ Verified | `tests/simulador.test.mjs::aplicarResultadoIA rellena campos`, `tests/grading.test.mjs::analizarConIA falla sin API key` | |
| AC-7 | Alumno puede editar campos tras IA | ✅ Verified | `tests/simulador.test.mjs::setCampoSimulador permite editar`, `el valor editado persiste tras recargar` | |
| AC-8 | Feedback correctivo constructivo | ✅ Verified | `tests/grading.test.mjs::normalizarResultado conserva feedback`, `buildPrompt incluye consejos` | |
| AC-9 | 4 modelos, 2 reintentos | ✅ Verified | `tests/grading.test.mjs::callWithRetries intenta los modelos en orden`; `appState.modelosIA` | |
| AC-10 | Persistencia localStorage | ✅ Verified | `tests/core.test.mjs::saveState guarda bajo la clave`, `tests/simulador.test.mjs::el valor editado persiste` | |
| AC-11 | Exportación .pptx | ✅ Verified | `tests/pptx.test.mjs::exportPptx genera un ZIP válido` | |
| AC-12 | README | ⚠️ Partial | `README.md` existe con uso, IA, Pages y licencia; sin verificación automatizada de contenido | Documentación escrita y revisada manualmente |

## Constitution Compliance

| Principle | Status | Evidence |
|-----------|--------|----------|
| TDD First | ✅ | Todas las funciones implementadas tras prueba RED; 26 pruebas |
| Suite verde | ✅ | `node --test tests/*.test.mjs` → 26/26 |
| Sin dependencias | ✅ | Sin npm; solo Node nativo en pruebas |
| Un solo archivo | ✅ | `index.html` con bloques core-logic |

## Verdict

**CONVERGED.** 11 de 12 criterios verificados con pruebas automatizadas; AC-12 (README) verificado por inspección documental. Sin fallos críticos. Listo para fusión y publicación.
