# Adaptación LTI 1.1 del Corrector de Tareas HC — Alumno

- **Fecha:** 2026-12-07
- **Tipo:** arquitectónico (nuevo subsistema LTI + port de HTML a FastAPI)
- **Repo:** `cce-ops/corrector-tareas-hc-alumno-lamb`

## 1. Contexto y objetivo

El corrector para alumnos está hoy como un HTML único estático con IA BYOK. Se quiere **integrarlo en Atenea como actividad LTI 1.1**, manteniendo el modelo BYOK: cada alumno pega su propia API Key de Gemini en la interfaz; el servidor no guarda claves ni las usa.

Se adopta la misma arquitectura que los otros 11 repos migrados (`corrector-tareas-hc-lamb`, `validador-ingenieria-lamb`, etc.): FastAPI + Jinja2 + SQLite + LTI 1.1.

## 2. No objetivos

- Quitar el BYOK ni usar tokens de LAMB (sería un segundo paso).
- Enviar notas a Atenea mediante LTI outcomes: la herramienta es de **feedback formativo**, no califica. El módulo `outcomes.py` se conserva por plantilla pero no se invoca.
- Cambiar la lógica de análisis/extracción: se porta tal cual desde el HTML.

## 3. Arquitectura

### 3.1 Estructura de archivos (copia de la base LTI)

```
app/
├── main.py              # incluye routers
├── config.py            # configuración desde .env
├── db.py                # SQLite
├── sessions.py          # resolve_session(token)
├── settings_store.py    # LAMB/LTI guardados en BD (configurables en /admin)
├── lti/
│   ├── validation.py    # validación OAuth LTI 1.1
│   └── outcomes.py      # presente pero sin uso
├── routers/
│   ├── admin.py         # consola /admin
│   ├── lti_launch.py    # lanzamiento LTI y modo demo
│   └── tools.py         # página de la herramienta
├── static/
│   ├── style.css        # portado del HTML
│   └── corrector.js     # portado del bloque core-logic + ui-logic
└── templates/
    ├── base.html
    ├── corrector.html   # marcado del HTML actual
    └── setup.html, waiting.html, admin*.html (de la base)
```

### 3.2 Rutas

| Ruta | Función |
|---|---|
| `GET /demo/corrector` | Vista previa sin LMS, sesión `demo` |
| `GET /tools/corrector` | Lanzamiento real desde Atenea (sesión LTI) |
| `GET /admin` | Configuración de URL/key LAMB y consumer key/secret LTI |
| `POST /demo/*` | Endpoints auxiliares (si hiciera falta; la IA se llama desde el cliente) |

### 3.3 Persistencia

- Igual que los otros repos: SQLite en `data/tool.db`, sesiones por `token` con `SESSION_HOURS`.
- El **estado del alumno** (tarea activa, archivos, valores del simulador, feedback) sigue en `localStorage` del navegador con la clave `corrector-tareas-hc-alumno-v1`. La BD solo guarda la sesión LTI, no los datos del alumno ni la API Key.

### 3.4 Configuración

- `.env` con `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `PUBLIC_BASE_URL`, `TOOL_DB_PATH`, `SESSION_HOURS`, `ADMIN_SESSION_HOURS`.
- LAMB API base/key y LTI consumer key/secret se introducen en `/admin` y se guardan en BD (pre-sembrado opcional desde variables de entorno).
- Esta app **no usa LAMB API** (no hay chat), pero se mantiene el campo por homogeneidad con la plantilla.

### 3.5 Port del cliente

- Los bloques `core-logic`, `ui-logic` y los estilos del `index.html` se trasladan a `app/static/corrector.js` y `app/static/style.css`.
- La plantilla `corrector.html` contiene el mismo marcado que el HTML actual; recibe `session_token` para las rutas demo/tools.
- La llamada a Gemini sigue siendo **directa desde el navegador** con la key que pega el alumno; no pasa por el servidor.

## 4. Criterios de aceptación

| AC | Criterio |
|----|----------|
| AC-1 | La app arranca con `uvicorn app.main:app` y responde `/demo/corrector`. |
| AC-2 | `/tools/corrector` valida el lanzamiento LTI 1.1 y crea sesión. |
| AC-3 | `/admin` permite configurar LTI consumer key/secret y LAMB URL/key. |
| AC-4 | La UI conserva las dos pestañas, reglas, subida, tooltips, simulador y feedback del HTML actual. |
| AC-5 | El estado del alumno sigue en `localStorage` (clave `corrector-tareas-hc-alumno-v1`). |
| AC-6 | La IA sigue siendo BYOK desde el navegador; el servidor no guarda claves. |
| AC-7 | Las pruebas existentes (36) siguen pasando adaptadas a la nueva estructura. |
| AC-8 | README actualizado con arranque FastAPI, `/demo`, `/tools` y despliegue. |

## 5. Riesgos

- El port de JS a estático puede perder funciones si no se copian todos los bloques: mitigado ejecutando la suite adaptada.
- La validación LTI debe usar la misma `PUBLIC_BASE_URL` que Atenea: se documenta en `.env.example`.
- El feedback es formativo: no se envían notas aunque el módulo outcomes exista.
