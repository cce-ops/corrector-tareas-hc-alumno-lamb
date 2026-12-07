# Corrector de Tareas HC — Alumno

Herramienta gratuita y autocontenida para alumnos de *Huella de Carbono y Economía Circular*. Permite subir tus entregas (PDF, Word, Excel, Markdown, CSV), analizarlas con IA (BYOK de Gemini) y rellenar automáticamente un simulador con tus datos reales, que puedes editar libremente. La IA también te da feedback correctivo para que compruebes tus resultados y tu lógica antes de entregar.

## Uso

Abre `index.html` con doble clic o publícalo en GitHub Pages. No hay backend ni instalación.

1. Elige la tarea en las pestañas: **Inventario Ambiental (Fase 1)** o **Huella de Carbono (Fase 2)**.
2. Lee los recuadros de reglas (periodo/anualización, fuentes propias, reparto proporcional, unidades exactas).
3. Sube tus archivos en la zona de subida (arrastra o selecciona; PDF, DOCX, XLSX/XLSM, CSV, TXT, MD).
4. Pega tu **API Key de Gemini** y pulsa **Analizar con IA**.
5. El simulador se rellena con los valores extraídos. **Puedes editar cualquier casilla** a mano.
6. Lee el feedback del tutor y los errores típicos detectados.
7. Descarga un `.pptx` con un resumen de tus datos si lo necesitas.

## IA (BYOK)

- Modelos en orden: `gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.1-flash-lite`.
- 2 reintentos por modelo, con espera antes de pasar al siguiente.
- La clave se guarda solo en la sesión local (`localStorage`) del navegador.

## Persistencia

El estado (tarea activa, archivos, valores del simulador, feedback) se guarda en `localStorage` bajo `corrector-tareas-hc-alumno-v1` y se restaura al recargar.

## Pruebas

```bash
node --test tests/*.test.mjs
```

Sin dependencias: las pruebas ejecutan el bloque `core-logic` del HTML con `node:test` y un DOM simulado.

## Publicación en GitHub Pages

1. Sube la rama `main` a `cce-ops/corrector-tareas-hc-alumno-lamb`.
2. En *Settings → Pages*, elige **Deploy from a branch**, rama `main`, carpeta `/`.

## Licencia

GPL-3.0.
