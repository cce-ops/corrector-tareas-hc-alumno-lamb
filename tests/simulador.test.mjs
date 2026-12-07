import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore, loadUI } from './helpers.mjs';

test('aplicarResultadoIA rellena campos del simulador', () => {
  const ctx = loadCore();
  ctx.initApp();
  ctx.aplicarResultadoIA({
    simulador: { agua_m3: 16, electricidad_kwh: 333 },
    feedbackIA: 'Revisa la anualización',
    erroresTypicos: ['Consumo mensual introducido como anual'],
  });
  assert.equal(ctx.appState.simulador.agua_m3, 16);
  assert.equal(ctx.appState.simulador.electricidad_kwh, 333);
  assert.match(ctx.appState.feedbackIA, /anualización/);
  assert.equal(ctx.appState.erroresTypicos.length, 1);
});

test('setCampoSimulador permite editar tras la IA', () => {
  const ctx = loadCore();
  ctx.initApp();
  ctx.aplicarResultadoIA({ simulador: { agua_m3: 16 } });
  ctx.setCampoSimulador('agua_m3', 20);
  assert.equal(ctx.appState.simulador.agua_m3, 20);
});

test('el valor editado persiste tras recargar', () => {
  const store = new Map();
  const ctx = loadCore(new Map());
  ctx.initApp();
  ctx.aplicarResultadoIA({ simulador: { agua_m3: 16 } });
  ctx.setCampoSimulador('agua_m3', 20);
  const ctx2 = loadCore({ getItem: (k) => (store.set(k, JSON.stringify(ctx.appState)), store.get(k)), setItem: () => {} });
  ctx2.initApp();
  assert.equal(ctx2.appState.simulador.agua_m3, 20);
});

test('renderSimulador pinta todos los campos con sus valores', () => {
  const ctx = loadUI();
  ctx.initApp();
  ctx.aplicarResultadoIA({ simulador: { agua_m3: 16 } });
  ctx.renderSimulador();
  const html = ctx.document.getElementById('simulador').innerHTML;
  assert.match(html, /agua_m3/);
  assert.match(html, /16/);
});

test('renderFeedback muestra feedback y errores típicos', () => {
  const ctx = loadUI();
  ctx.initApp();
  ctx.aplicarResultadoIA({
    simulador: {},
    feedbackIA: 'Tu consumo es muy bajo, ¿seguro que es anual?',
    erroresTypicos: ['Consumo mensual como anual'],
  });
  ctx.renderFeedback();
  const html = ctx.document.getElementById('feedback').innerHTML;
  assert.match(html, /muy bajo/);
  assert.match(html, /Consumo mensual/);
});
