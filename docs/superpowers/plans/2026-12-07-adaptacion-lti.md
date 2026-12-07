# Adaptación LTI del Corrector HC — Alumno Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Portar el corrector de alumnos de HTML único a app FastAPI con LTI 1.1, manteniendo BYOK y todo el feedback.

**Architecture:** Copiar la base LTI de `corrector-tareas-hc-lamb`, trasladar JS/CSS del HTML a `app/static/`, marcar a Jinja2, y adaptar los 36 tests.

**Tech Stack:** Python 3.12, FastAPI, Jinja2, SQLite, LTI 1.1; `node:test` para el JS del cliente.

**Spec:** `docs/superpowers/specs/2026-12-07-adaptacion-lti-design.md`

## Global Constraints

- Repo: `cce-ops/corrector-tareas-hc-alumno-lamb`; rutas `/demo/corrector` y `/tools/corrector`.
- BYOK: la API Key de Gemini nunca pasa por el servidor.
- BD en `data/tool.db`; clave localStorage `corrector-tareas-hc-alumno-v1`.
- Sin envío de notas LTI (feedback formativo).

## Tareas

### Task 1: Base LTI y esqueleto FastAPI
- Copiar de `corrector-tareas-hc-lamb`: `app/config.py`, `db.py`, `sessions.py`, `settings_store.py`, `lti/`, `routers/admin.py`, `routers/lti_launch.py`, `main.py`, plantillas base/admin/setup/waiting, `.env.example`, `requirements.txt`.
- Ajustar nombres y `PUBLIC_BASE_URL` en `.env.example`.
- **Verificar:** `python3 -m py_compile app/*.py app/lti/*.py app/routers/*.py` y `uvicorn app.main:app` arranca; `/demo/corrector` responde 200 con plantilla mínima.

### Task 2: Port de JS y CSS
- Copiar los bloques `core-logic`, `ui-logic` y `<style>` del `index.html` a `app/static/corrector.js` y `app/static/style.css`, adaptando `helpers.mjs` para leer el JS estático.
- Los 36 tests deben pasar leyendo `app/static/corrector.js` en vez de `index.html`.
- **Verificar:** `node --test tests/*.test.mjs` → 36/36.

### Task 3: Plantilla Jinja2
- Crear `app/templates/corrector.html` con el marcado del HTML actual, extendiendo `base.html`, recibiendo `session_token`.
- Router `tools.py`: `GET /demo/corrector` y `GET /tools/corrector` renderizan la plantilla con sesión demo/LTI.
- **Verificar:** ambos devuelven 200 y contienen el marcado (pestañas, reglas, simulador).

### Task 4: Configuración admin y LTI real
- `/admin` configurable con consumer key/secret; validación OAuth en `/tools/corrector` idéntica a los otros repos.
- **Verificar:** `/admin` responde; variables de `.env` se leen; lanzamiento simulado crea sesión.

### Task 5: Verificación final y README
- Suite Python + JS en verde; arranque con uvicorn; flujo demo en navegador; `/tools/*` sin sesión muestra error claro.
- README con arranque, rutas y despliegue.
- **Verificar:** todo verde y documentado.
