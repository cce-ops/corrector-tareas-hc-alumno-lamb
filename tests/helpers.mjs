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

  // Envolver el código en una función que retorne todo lo necesario,
  // ejecutado en el contexto actual para evitar problemas de vm.runInContext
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

export { INDEX };
