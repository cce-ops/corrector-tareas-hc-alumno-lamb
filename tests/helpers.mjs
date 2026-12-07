import fs from 'node:fs';
import zlib from 'node:zlib';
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

function functionNames(code) {
  const nombres = new Set();
  const re = /function\s+([A-Za-z_$][\w$]*)\s*\(/g;
  let m;
  while ((m = re.exec(code))) nombres.add(m[1]);
  const re2 = /async\s+function\s+([A-Za-z_$][\w$]*)\s*\(/g;
  while ((m = re2.exec(code))) nombres.add(m[1]);
  return Array.from(nombres);
}

function buildLoader(doc, storage) {
  const html = fs.readFileSync(INDEX, 'utf8');
  const match = html.match(/<script id="core-logic">([\s\S]*?)<\/script>/);
  if (!match) throw new Error('Falta el bloque <script id="core-logic"> en index.html');
  const code = match[1];
  const nombres = functionNames(code);
  const todas = ['STORE_KEY', 'appState', 'document', 'inflateRawNative'].concat(nombres);
  const returnStmt = todas.map(function (n) {
    return n + ': (typeof ' + n + " !== 'undefined' ? " + n + ' : undefined)';
  }).join(',\n        ');
  const args = ['console', 'localStorage', 'window', 'document', 'inflateRawNative',
    'Math', 'JSON', 'Date', 'Number', 'String', 'Array', 'Object',
    'TextEncoder', 'TextDecoder', 'Uint8Array', 'Blob', 'Response', 'Promise', 'btoa', 'atob'];
  const values = [console, storage || storageStub(new Map()), {}, doc,
    (bytes, formato) => formato === 'zlib' ? zlib.inflateSync(Buffer.from(bytes)) : zlib.inflateRawSync(Buffer.from(bytes)),
    Math, JSON, Date, Number, String, Array, Object,
    TextEncoder, TextDecoder, Uint8Array, Blob, Response, Promise,
    (s) => Buffer.from(s, 'binary').toString('base64'), (s) => Buffer.from(s, 'base64').toString('binary')];
  const wrapper = new Function(...args, `${code}\n return {\n        ${returnStmt}\n      };`);
  return wrapper(...values);
}

export function loadCore(storage = null) {
  return buildLoader(null, storage);
}

export function createMockDocument() {
  const elements = {};
  return {
    getElementById: (id) => {
      if (!elements[id]) elements[id] = { innerHTML: '', value: '', style: {} };
      return elements[id];
    },
  };
}

export function loadUI(storage = null) {
  return buildLoader(createMockDocument(), storage);
}

export { INDEX };
