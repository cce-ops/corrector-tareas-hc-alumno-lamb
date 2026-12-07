import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INDEX = path.join(ROOT, 'index.html');

export function storageStub(map) {
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

export function loadCore(storage = null) {
  const html = fs.readFileSync(INDEX, 'utf8');
  const match = html.match(/<script id="core-logic">([\s\S]*?)<\/script>/);
  if (!match) throw new Error('Falta el bloque <script id="core-logic"> en index.html');
  const code = match[1];

  const wrapper = new Function(
    'console',
    'localStorage',
    'window',
    'Math',
    'JSON',
    'Date',
    'Number',
    'String',
    'Array',
    'Object',
    `
      ${code}
      return {
        STORE_KEY,
        appState,
        createBlankState,
        saveState,
        initApp,
        setCampoSimulador,
        setActiveTask,
        renderTaskTabs,
        renderReglas,
        extraer_texto,
        extraer_xlsx_simple,
        extraer_pdf_simple,
        extraer_docx_simple,
        parse_student,
        procesar_entrega,
        anadirArchivo,
        limpiarArchivos,
        renderArchivos,
        buildPrompt,
        callModel,
        callWithRetries,
        normalizarResultado,
        analizarConIA,
        aplicarResultadoIA,
        renderSimulador,
        renderFeedback,
        CAMPOS_SIMULADOR,
        exportPptx,
        crc32,
        buildZip,
      };
    `
  );

  const result = wrapper(
    console,
    storage || storageStub(new Map()),
    {},
    Math,
    JSON,
    Date,
    Number,
    String,
    Array,
    Object,
  );
  return result;
}

export function createMockDocument() {
  const elements = {};
  return {
    getElementById: (id) => {
      if (!elements[id]) {
        elements[id] = { innerHTML: '' };
      }
      return elements[id];
    },
  };
}

export function loadUI(storage = null) {
  const html = fs.readFileSync(INDEX, 'utf8');
  const match = html.match(/<script id="core-logic">([\s\S]*?)<\/script>/);
  if (!match) throw new Error('Falta el bloque <script id="core-logic"> en index.html');
  const code = match[1];

  const doc = createMockDocument();

  const wrapper = new Function(
    'console',
    'localStorage',
    'window',
    'document',
    'Math',
    'JSON',
    'Date',
    'Number',
    'String',
    'Array',
    'Object',
    `
      ${code}
      return {
        STORE_KEY,
        appState,
        createBlankState,
        saveState,
        initApp,
        setCampoSimulador,
        setActiveTask,
        renderTaskTabs,
        renderReglas,
        extraer_texto,
        extraer_xlsx_simple,
        extraer_pdf_simple,
        extraer_docx_simple,
        parse_student,
        procesar_entrega,
        anadirArchivo,
        limpiarArchivos,
        renderArchivos,
        buildPrompt,
        callModel,
        callWithRetries,
        normalizarResultado,
        analizarConIA,
        aplicarResultadoIA,
        renderSimulador,
        renderFeedback,
        CAMPOS_SIMULADOR,
        exportPptx,
        crc32,
        buildZip,
        document,
      };
    `
  );

  const result = wrapper(
    console,
    storage || storageStub(new Map()),
    {},
    doc,
    Math,
    JSON,
    Date,
    Number,
    String,
    Array,
    Object,
  );
  return result;
}

export { INDEX };
