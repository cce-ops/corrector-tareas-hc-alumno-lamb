# Corrector de Tareas HC — Alumno (LAMB, LTI 1.1)

Herramienta de feedback formativo para alumnos de *Huella de Carbono y Economía Circular*. El alumno sube sus entregas (PDF, Word, Excel, Markdown, CSV), la IA con Gemini (BYOK) analiza los archivos, rellena el simulador y devuelve consejos correctivos.

## Cambio respecto a la versión HTML

Antes era un `index.html` suelto. Ahora es una app FastAPI integrada en Atenea mediante **LTI 1.1**, con el mismo patrón que el resto de herramientas LAMB. La lógica del cliente se ha portado a `app/static/corrector.js` y `app/static/ui.js`; el marcado está en `app/templates/corrector.html`.

**BYOK se mantiene**: el alumno pega su API Key de Gemini en la interfaz; la llamada a la API sale del navegador y el servidor nunca guarda claves.

## Arranque

```bash
cp .env.example .env
# rellena ADMIN_USERNAME, ADMIN_PASSWORD y PUBLIC_BASE_URL
set -a; . .env; set +a
python3 -m uvicorn app.main:app --host 127.0.0.1 --port 8080
```

## Rutas

| Ruta | Uso |
|------|-----|
| `/demo/corrector` | Prueba sin LMS (sesión demo) |
| `/tools/corrector` | Lanzamiento real desde Atenea (requiere sesión LTI) |
| `/lti/launch` | Endpoint LTI 1.1 (POST) |
| `/admin` | Consola de configuración (LTI consumer key/secret y LAMB) |
| `/healthz` | Comprobación de salud |

La herramienta es **formativa**: no envía notas al LMS. El módulo `app/lti/outcomes.py` existe por homogeneidad con la plantilla pero no se invoca.

## Configuración en Atenea

1. Registrar la herramienta como *External Tool LTI 1.1* con la URL `https://<dominio>/lti/launch`.
2. Configurar consumer key y secret en `/admin` de esta app (o pre-sembrarlos en `.env`).
3. `PUBLIC_BASE_URL` debe coincidir con la URL pública que ve Atenea (la firma OAuth se calcula sobre ella).

## Estado del alumno

Tarea activa, archivos, valores del simulador y feedback se guardan en `localStorage` del navegador bajo `corrector-tareas-hc-alumno-v1`. La base de datos SQLite solo guarda la sesión LTI, no datos del alumno ni claves.

## Pruebas

```bash
node --test tests/*.test.mjs     # lógica del cliente (37 pruebas)
python3 -m py_compile app/*.py app/lti/*.py app/routers/*.py
```

## Licencia

GPL-3.0.
