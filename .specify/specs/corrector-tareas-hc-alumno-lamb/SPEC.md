# SPEC: Corrector de Tareas HC — Alumno

- **Slug:** corrector-tareas-hc-alumno-lamb
- **Versión:** 1.0
- **Fecha:** 2026-12-07

## Objetivo

Herramienta gratuita, autocontenida (`index.html`) para alumnos de Huella de Carbono que permita subir entregas (PDF/Word/Excel/MD/CSV), analizarlas con IA Gemini BYOK, rellenar automáticamente un simulador (que empieza en 0), editar los valores manualmente y recibir feedback correctivo. Desplegable en GitHub Pages, sin backend.

## Criterios de Aceptación

| ID | Criterio |
|----|----------|
| AC-1 | Un único `index.html` autocontenido, sin servidor, usable en local y GitHub Pages. |
| AC-2 | Dos pestañas de tarea: Inventario Ambiental (Fase 1) y Huella de Carbono (Fase 2). |
| AC-3 | Recuadros de reglas 01-04: periodo/anualización, fuentes propias, reparto proporcional, unidades exactas. |
| AC-4 | Zona de subida de archivos PDF, Word, Excel, MD y CSV. |
| AC-5 | Simulador con campos que empiezan en 0 al cargar la página. |
| AC-6 | IA con BYOK Gemini que rellena automáticamente los campos tras analizar archivos. |
| AC-7 | El alumno puede editar cualquier campo del simulador tras el relleno de la IA. |
| AC-8 | Feedback correctivo constructivo (ej. "Tu consumo es muy bajo, ¿seguro que es anual?"). |
| AC-9 | Cadena de modelos: gemini-4-hydrogen, gemini-3.8-flash, gemini-3.6-flash, gemini-3.1-flash-lite; 2 reintentos. |
| AC-10 | Estado persistente en `localStorage` (clave `corrector-tareas-hc-alumno-v1`). |
| AC-11 | Exportación `.pptx` con un resumen de los datos del simulador. |
| AC-12 | README con uso, IA BYOK, publicación en GitHub Pages y licencia GPL-3.0. |

## No objetivos

Backend, base de datos, autenticación, LTI/Atenea, llamadas a IA por servidor, colaboración multiusuario.
