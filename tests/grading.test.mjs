import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from './helpers.mjs';

test('analizarConIA falla sin API key', async () => {
  const ctx = loadCore();
  ctx.initApp();
  await assert.rejects(() => ctx.analizarConIA([], 'inventario', '', []));
});

test('normalizarResultado pone campos en 0 si la IA no devuelve', () => {
  const ctx = loadCore();
  const r = ctx.normalizarResultado({}, []);
  assert.equal(r.simulador.agua_m3, 0);
  assert.equal(r.simulador.electricidad_kwh, 0);
  assert.equal(typeof r.feedbackIA, 'string');
});

test('normalizarResultado conserva los valores que devuelve la IA', () => {
  const ctx = loadCore();
  const r = ctx.normalizarResultado({
    simulador: { agua_m3: 16, electricidad_kwh: 333 },
    feedbackIA: 'Tu consumo es muy bajo,¿seguro que es anual?',
    erroresTypicos: ['Consumo mensual introducido como anual'],
  }, []);
  assert.equal(r.simulador.agua_m3, 16);
  assert.equal(r.simulador.electricidad_kwh, 333);
  assert.match(r.feedbackIA, /muy bajo/);
});

test('buildPrompt incluye la tarea y el texto de los archivos', () => {
  const ctx = loadCore();
  const prompt = ctx.buildPrompt('inventario', [{ fileName: 'Datos.csv', text: 'Agua 64' }]);
  assert.match(prompt, /INVENTARIO/);
  assert.match(prompt, /Agua 64/);
});

test('callWithRetries intenta los modelos en orden', async () => {
  const ctx = loadCore();
  const intentos = [];
  const fakeFetch = async (url) => {
    intentos.push(url);
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: '{}' }] } }] }) };
  };
  const r = await ctx.callWithRetries('KEY', ['gemini-4-hydrogen', 'gemini-3.8-flash'], 'prompt', null, fakeFetch);
  assert.ok(intentos.length >= 1);
  assert.match(intentos[0], /gemini-4-hydrogen/);
  assert.ok(r && typeof r === 'object');
});

test('el feedback no incluye saludos tipo "Hola Pau"', () => {
  const ctx = loadCore();
  const r = ctx.normalizarResultado({
    feedbackIA: 'Hola Pau. No se ha podido extraer información de tus entregas.',
    erroresTypicos: [],
  }, []);
  assert.doesNotMatch(r.feedbackIA, /^Hola\b/i);
});

test('buildParts incluye el PDF como datos inline para Gemini', async () => {
  const ctx = loadCore();
  const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
  const partes = await ctx.buildParts('inventario',
    [{ fileName: 'memoria.pdf', ext: 'pdf', text: '' }],
    { 'memoria.pdf': pdfBytes });
  const inline = partes.find(p => p.inline_data);
  assert.ok(inline, 'debe haber inline_data');
  assert.equal(inline.inline_data.mime_type, 'application/pdf');
  assert.ok(inline.inline_data.data.length > 0);
});

test('buildParts excluye el PDF en la fase HC', async () => {
  const ctx = loadCore();
  const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
  const partes = await ctx.buildParts('hc',
    [{ fileName: 'memoria.pdf', ext: 'pdf', text: '' }],
    { 'memoria.pdf': pdfBytes });
  assert.equal(partes.some(p => p.inline_data), false);
});
