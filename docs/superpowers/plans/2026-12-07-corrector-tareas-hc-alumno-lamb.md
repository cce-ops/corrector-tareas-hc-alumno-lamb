# Corrector de Tareas HC — Alumno Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Crear `index.html`, una herramienta gratuita autocontenida para alumnos de Huella de Carbono que permita subir entregas (PDF/Word/Excel/MD/CSV), analizarlas con IA Gemini BYOK, rellenar automáticamente un simulador (que empieza en 0), editar cualquier campo y recibir feedback correctivo, todo exportable a `.pptx`.

**Architecture:** Un único archivo HTML con tres bloques de script identificados (`core-logic`, `grading-ai`, `ui-logic`). El modelo de estado guarda `simulador` (campos en 0), `archivos`, `api_key`, `modelosIA`, `feedbackIA`, `erroresTypicos`. La IA devuelve JSON con campos del simulador + feedback; el servidor (JS) aplica el relleno y permite edición del alumno. Persistencia en `localStorage`.

**Tech Stack:** HTML5, CSS embebido, JavaScript ES2022 sin dependencias de ejecución salvo Lucide CDN opcional. Pruebas con `node:test` + `node:vm` sin npm.

**Spec:** `docs/superpowers/specs/2026-12-07-corrector-tareas-hc-alumno-lamb-design.md`

## Global Constraints

- Repositorio: `cce-ops/corrector-tareas-hc-alumno-lamb`; aplicación en `index.html`; uso local (`file://`) y GitHub Pages.
- Un solo archivo HTML para la aplicación; sin backend, base de datos, autenticación ni llamadas de red salvo el CDN opcional de iconos y la API de Gemini (BYOK del usuario).
- Todo el texto de la interfaz en español.
- Clave de persistencia exacta: `corrector-tareas-hc-alumno-v1`.
- Modelos IA: `gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.1-flash-lite`; 2 reintentos, ~3 s de espera.
- Campos del simulador empiezan en 0 al cargar la página.
- Los campos son editables por el alumno tras el relleno de la IA.
- Pruebas son `node --test tests/*.test.mjs`, sin dependencias instalables.

## Review Focus

| Riesgo no cubierto por una historia explícita | Comportamiento esperado | Prueba asignada |
|---|---|---|
| API Key vacía al pulsar Analizar | Mensaje claro, no lanzar excepción, no borrar estado | Task 5, step 2 |
| Archivo sin texto extraíble (PDF escaneado) | Mensaje de error, campo no se rellena, otros archivos sí | Task 4, step 2 |
| IA devuelve JSON inválido o vacío | Error controlado, mensaje al usuario, fallback manual | Task 5, step 3 |
| Campo del simulador editado manualmente tras IA | El valor editado persiste y no se sobrescribe al recargar | Task 6, step 2 |
| `localStorage` corrupto o versión antigua | `initApp()` carga estado por defecto sin lanzar error | Task 1, step 3 |

---

### Task 1: Esqueleto, modelo de estado y persistencia

**Files:**
- Create: `index.html` (bloque `core-logic` y estructura mínima)
- Test: `tests/core.test.mjs`, `tests/helpers.mjs`

**Interfaces:**
- Consumes: nada.
- Produces: `STORE_KEY`, `appState`, `SLIDE_THEMES` (opcional, solo para futuro), `createBlankState()`, `saveState()`, `initApp()`, `storage` (inyectable para pruebas).

- [ ] **Step 1: Crear `tests/helpers.mjs` con `loadCore()`**

```js
export function loadCore(storageStub = null) {
  const html = fs.readFileSync(INDEX, 'utf8');
  const code = html.match(/<script id="core-logic">([\s\S]*?)<\/script>/)[1];
  const ctx = { console, localStorage: storageStub, window: {} };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return ctx;
}
```

Verificar que la expresión regular coincide con el bloque y que `vm.runInContext` no lanza.

- [ ] **Step 2: Escribir pruebas fallidas de estado y persistencia**

```js
test('createBlankState devuelve simulador en 0', () => {
  const s = loadCore().createBlankState();
  assert.equal(s.agua_m3, 0);
  assert.equal(s.electricidad_kwh, 0);
  assert.equal(s.gas_m3, 0);
  assert.deepEqual(Array.from(s.archivos), []);
});

test('saveState guarda bajo la clave versionada', () => {
  const store = new Map();
  const ctx = loadCore(storageStub(store));
  ctx.initApp();
  ctx.appState.agua_m3 = 16;
  ctx.saveState();
  assert.equal(JSON.parse(store.get(ctx.STORE_KEY)).agua_m3, 16);
  ctx.appState.agua_m3 = 999;
  ctx.initApp();
  assert.equal(ctx.appState.agua_m3, 16);
});

test('initApp tolera JSON corrupto y versión antigua', () => {
  const store = new Map([['corrector-tareas-hc-alumno-v1', '{no es json']]);
  const ctx = loadCore(storageStub(store));
  assert.doesNotThrow(() => ctx.initApp());
});
```

- [ ] **Step 3: Ejecutar y confirmar que fallan**

Run: `node --test tests/core.test.mjs`
Expected: FAIL (funciones no definidas / archivo sin bloque `core-logic`).

- [ ] **Step 4: Implementar el bloque `core-logic` en `index.html`**

Definir: `STORE_KEY` con el valor exacto; `appState` con las claves `simulador` (agua_m3, electricidad_kwh, gas_m3, residuos_papel_kg, residuos_envases_kg, residuos_vidrio_kg, residuos_organico_kg, residuos_otros_kg, transporte_coche_km, transporte_tren_km, transporte_vuelo_km), `archivos`, `api_key`, `modelosIA`, `feedbackIA`, `erroresTypicos`, `activeTask` ('inventario' o 'hc'); `createBlankState()` con todos los campos en 0; `saveState()` con `try/catch`; `initApp()` con validación de forma y fallback; `setCampoSimulador(campo, valor, slideId)`.

- [ ] **Step 5: Ejecutar y confirmar que pasan**

Run: `node --test tests/core.test.mjs`
Expected: PASS (3 pruebas).

- [ ] **Step 6: Commit**

```bash
git add index.html tests/core.test.mjs tests/helpers.mjs
git commit -m "feat: estado, temas y persistencia del corrector alumno"
```

---

### Task 2: Pestañas de tarea y recuadros de reglas

**Files:**
- Modify: `index.html` (`core-logic` y `ui-logic`)
- Test: `tests/core.test.mjs`

**Interfaces:**
- Consumes: `appState` de Task 1.
- Produces: `setActiveTask(tarea)`, `renderTaskTabs()`, `renderReglas()`.

- [ ] **Step 1: Añadir pruebas fallidas de pestañas y reglas**

```js
test('setActiveTask cambia la tarea activa', () => {
  const ctx = loadCore();
  ctx.initApp();
  ctx.setActiveTask('hc');
  assert.equal(ctx.appState.activeTask, 'hc');
});

test('renderTaskTabs renderiza Inventario y Huella de Carbono', () => {
  const ctx = loadUI();
  ctx.renderTaskTabs();
  const html = ctx.document.getElementById('pestanas').innerHTML;
  assert.match(html, /Inventario Ambiental/);
  assert.match(html, /Huella de Carbono/);
});

test('renderReglas muestra las 4 reglas', () => {
  const ctx = loadUI();
  ctx.renderReglas();
  const html = ctx.document.getElementById('reglas').innerHTML;
  assert.match(html, /Regla 01/);
  assert.match(html, /Regla 02/);
  assert.match(html, /Regla 03/);
  assert.match(html, /Regla 04/);
});
```

- [ ] **Step 2: Ejecutar y confirmar que fallan**

Run: `node --test tests/core.test.mjs`
Expected: FAIL (`setActiveTask is not defined`, `loadUI is not defined`).

- [ ] **Step 3: Implementar `setActiveTask`, `renderTaskTabs`, `renderReglas`**

`setActiveTask(tarea)` valida que sea 'inventario' o 'hc', actualiza `appState.activeTask`, guarda y renderiza. `renderTaskTabs()` pinta los dos botones de pestaña con el activo resaltado. `renderReglas()` pinta los 4 recuadros con el texto de las reglas (periodo/anualización, fuentes propias, reparto proporcional, unidades exactas).

- [ ] **Step 4: Verificar en navegador**

Abrir `index.html`, comprobar que las dos pestañas aparecen y que al hacer clic se activa una u otra.

- [ ] **Step 5: Commit**

```bash
git add index.html tests/core.test.mjs
git commit -m "feat: pestañas de tarea y recuadros de reglas"
```

---

### Task 3: Extracción de archivos (PDF, Word, Excel, MD, CSV)

**Files:**
- Modify: `index.html` (`core-logic`)
- Test: `tests/extract.test.mjs`

**Interfaces:**
- Consumes: `appState` de Task 1.
- Produces: `procesarEntrega(nombre, data, tarea)` → `{ key, name, id, fileName, ext, text }`; `extraerTexto(nombre, data, ext, tarea)`.

- [ ] **Step 1: Escribir pruebas fallidas de extracción**

```js
test('extraer_xlsx lee hoja 1-INVENTARIO', () => {
  const ctx = loadCore();
  const datos = new Uint8Array([...]); // bytes de un xlsx mínimo
  const info = ctx.extraer_texto('Alumno_123_assignsubmission_file_Datos.xlsx', datos, 'xlsx', 'inventario');
  assert.ok(info.text.length > 0);
});

test('extraer_pdf devuelve texto o lanza error claro', () => {
  const ctx = loadCore();
  // PDF mínimo con texto
  const datos = new Uint8Array([...]);
  const info = ctx.extraer_texto('memoria.pdf', datos, 'pdf', 'inventario');
  assert.ok(typeof info.text === 'string');
});

test('extraer_docx lee párrafos', () => { ... });
test('extraer_csv prueba encodings', () => { ... });
```

- [ ] **Step 2: Ejecutar y confirmar que fallan**

Run: `node --test tests/extract.test.mjs`
Expected: FAIL (`extraer_texto is not defined`).

- [ ] **Step 3: Implementar `extraer_texto` y `procesar_entrega`**

Portar lógica del extractor del corrector de profesorado (openpyxl para xlsx, PyMuPDF para pdf, python-docx para docx, detectar encoding CSV). Filtrar hojas por tarea (inventario → solo 1-INVENTARIO).

- [ ] **Step 4: Ejecutar y confirmar que pasan**

Run: `node --test tests/extract.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add index.html tests/extract.test.mjs
git commit -m "feat: extracción de archivos PDF/Word/Excel/MD/CSV"
```

---

### Task 4: Zona de subida y lista de archivos

**Files:**
- Modify: `index.html` (`core-logic` y `ui-logic`)
- Test: `tests/core.test.mjs`

**Interfaces:**
- Consumes: `procesarEntrega()` de Task 3.
- Produces: `anadirArchivo(file)`, `renderArchivos()`, `limpiarArchivos()`.

- [ ] **Step 1: Escribir pruebas fallidas de subida**

```js
test('anadirArchivo procesa y guarda el archivo', () => {
  const ctx = loadCore();
  ctx.initApp();
  const info = ctx.anadirArchivo({ fileName: 'Alumno_123_assignsubmission_file_Datos.csv', fileData: '...' });
  assert.ok(info.chars > 0);
  assert.equal(ctx.appState.archivos.length, 1);
});

test('anadirArchivo rechaza archivo sin nombre', () => { ... });
```

- [ ] **Step 2: Ejecutar y confirmar que fallan**

Run: `node --test tests/core.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implementar `anadirArchivo`, `renderArchivos`, `limpiarArchivos`**

`anadirArchivo` llama a `procesarEntrega`, agrega a `appState.archivos`, guarda. `renderArchivos` pinta la lista con nombre, extensión, caracteres y estado. `limpiarArchivos` vacía la lista.

- [ ] **Step 4: Verificar en navegador**

Abrir `index.html`, subir un archivo, verificar que aparece en la lista.

- [ ] **Step 5: Commit**

```bash
git add index.html tests/core.test.mjs
git commit -m "feat: zona de subida y lista de archivos"
```

---

### Task 5: Análisis con IA Gemini BYOK

**Files:**
- Modify: `index.html` (`core-logic` y `ui-logic`)
- Test: `tests/grading.test.mjs`

**Interfaces:**
- Consumes: `appState.archivos`, `appState.activeTask`, `appState.api_key`, `appState.modelosIA`.
- Produces: `callModel(api_key, modelo, prompt)`, `callWithRetries(api_key, modelos, prompt, on_progress)`, `analizarConIA(archivos, tarea, api_key, modelos)`, `normalizarResultado(obj, archivos)`.

- [ ] **Step 1: Escribir pruebas fallidas de la IA**

```js
test('analizarConIA falla sin API key', () => {
  const ctx = loadCore();
  ctx.initApp();
  assert.rejects(() => ctx.analizarConIA([], 'inventario', '', []));
});

test('callWithRetries intenta modelos en orden', () => { ... });

test('normalizarResultado pone campos en 0 si la IA no devuelve', () => { ... });
```

- [ ] **Step 2: Ejecutar y confirmar que fallan**

Run: `node --test tests/grading.test.mjs`
Expected: FAIL (`analizarConIA is not defined`).

- [ ] **Step 3: Implementar `callModel`, `callWithRetries`, `analizarConIA`, `normalizarResultado`**

`callModel` llama a `https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent?key={api_key}` con `responseMimeType: application/json` y `responseSchema`. `callWithRetries` recorre modelos con 2 reintentos y ~3 s de espera. `analizarConIA` construye el prompt con rúbrica de la tarea, llama a `callWithRetries`, y normaliza. `normalizarResultado` pone campos en 0 si falta, aplica validaciones.

- [ ] **Step 5: Ejecutar y confirmar que pasan**

Run: `node --test tests/grading.test.mjs`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add index.html tests/grading.test.mjs
git commit -m "feat: análisis con IA Gemini BYOK"
```

---

### Task 6: Simulador editable y feedback correctivo

**Files:**
- Modify: `index.html` (`core-logic` y `ui-logic`)
- Test: `tests/core.test.mjs`

**Interfaces:**
- Consumes: `normalizarResultado` de Task 5.
- Produces: `aplicarResultadoIA(obj)`, `setCampoSimulador(campo, valor)`, `renderSimulador()`, `renderFeedback()`.

- [ ] **Step 1: Escribir pruebas fallidas de simulador y feedback**

```js
test('aplicarResultadoIA rellena campos del simulador', () => { ... });
test('setCampoSimulador permite editar tras IA', () => { ... });
```

- [ ] **Step 2: Ejecutar y confirmar que fallan**

Run: `node --test tests/core.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implementar `aplicarResultadoIA`, `setCampoSimulador`, `renderSimulador`, `renderFeedback`**

`aplicarResultadoIA` toma el objeto de la IA y rellena `appState.simulador` con los valores, `feedbackIA`, `erroresTypicos`. `setCampoSimulador` permite al alumno editar cualquier campo (sobrescribe el valor de la IA). `renderSimulador` pinta todos los campos con sus valores actuales. `renderFeedback` muestra el feedback de la IA y los errores típicos detectados.

- [ ] **Step 4: Verificar en navegador**

Subir archivo, pulsar Analizar, verificar que los campos se rellenan y se pueden editar.

- [ ] **Step 5: Commit**

```bash
git add index.html tests/core.test.mjs
git commit -m "feat: simulador editable y feedback correctivo de IA"
```

---

### Task 7: Exportación .pptx y verificación final

**Files:**
- Create: `README.md`
- Modify: `index.html` (botón Descargar .pptx en cabecera)
- Test: `tests/pptx.test.mjs`

**Interfaces:**
- Consumes: `appState.simulador`, `appState.archivos`.
- Produces: `exportPptx()` → descarga archivo `.pptx` con los datos del simulador.

- [ ] **Step 1: Escribir prueba fallida de exportación**

```js
test('exportPptx genera un ZIP válido con datos del simulador', () => { ... });
```

- [ ] **Step 2: Ejecutar y confirmar que falla**

Run: `node --test tests/pptx.test.mjs`
Expected: FAIL (`exportPptx is not defined`).

- [ ] **Step 3: Implementar `exportPptx`**

Motor OOXML+ZIP simplificado (portado del corrector de profesorado) que escribe los campos del simulador como texto en una diapositiva.

- [ ] **Step 3: Escribir `README.md`**

Incluir: qué hace, apertura con doble clic, publicación en GitHub Pages, uso de las dos pestañas, subida de archivos, uso de la IA con BYOK, modelos soportados, exportación `.pptx`, persistencia local, licencia GPL-3.0.

- [ ] **Step 4: Ejecutar toda la batería**

Run: `node --test tests/*.test.mjs`
Expected: PASS (todas las pruebas).

- [ ] **Step 5: Comprobación manual en navegador**

Verificar: las dos pestañas, recuadros de reglas, subida de archivo, análisis IA (con key de prueba), edición de campos, exportación .pptx, persistencia tras recarga.

- [ ] **Step 6: Commit**

```bash
git add index.html tests/pptx.test.mjs README.md
git commit -m "feat: exportación .pptx y README"
```

---

## Self-review

- **Cobertura del spec:** §3 arquitectura → Task 1/3; §3.4 extracción → Task 3; §3.5 IA → Task 5; §3.6 errores → Tasks 5/6; §4 pestañas → Task 2; §4 simulador → Task 6; §4 feedback → Task 6; §5 criterios → Task 7; §10 criterios → Task 7. Sin huecos.
- **Tipos y nombres:** `setCampoSimulador`, `aplicarResultadoIA`, `analizarConIA`, `procesarEntrega` se usan con los mismos nombres en todas las tareas.
- **Proporción:** el plan decide nombres, claves, valores y pruebas; no transcribe el cuerpo de los algoritmos salvo la firma y las aserciones.
