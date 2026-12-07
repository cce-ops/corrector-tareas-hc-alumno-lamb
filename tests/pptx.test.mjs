import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from './helpers.mjs';

test('exportPptx genera un ZIP válido con datos del simulador', () => {
  const ctx = loadCore();
  ctx.initApp();
  ctx.aplicarResultadoIA({ simulador: { agua_m3: 16, electricidad_kwh: 333 } });
  const bytes = ctx.exportPptx();
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  const texto = new TextDecoder().decode(bytes);
  assert.match(texto, /ppt\/slides\/slide1\.xml/);
  assert.match(texto, /Agua/);
});
