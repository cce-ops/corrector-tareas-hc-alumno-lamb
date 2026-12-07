import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore, loadUI, storageStub } from './helpers.mjs';

test('createBlankState devuelve simulador en 0', () => {
  const s = loadCore().createBlankState();
  assert.equal(s.simulador.agua_m3, 0);
  assert.equal(s.simulador.electricidad_kwh, 0);
  assert.equal(s.simulador.gas_m3, 0);
  assert.deepEqual(Array.from(s.archivos), []);
});

test('saveState guarda bajo la clave versionada', () => {
  const store = new Map();
  const ctx = loadCore(storageStub(store));
  ctx.initApp();
  ctx.appState.simulador.agua_m3 = 16;
  ctx.saveState();
  assert.equal(JSON.parse(store.get(ctx.STORE_KEY)).simulador.agua_m3, 16);
  ctx.appState.simulador.agua_m3 = 999;
  ctx.initApp();
  assert.equal(ctx.appState.simulador.agua_m3, 16);
});

test('initApp tolera JSON corrupto y versión antigua', () => {
  const store = new Map([['corrector-tareas-hc-alumno-v1', '{no es json']]);
  const ctx = loadCore(storageStub(store));
  assert.doesNotThrow(() => ctx.initApp());
});

test('setActiveTask cambia la tarea activa', () => {
  const ctx = loadCore();
  ctx.initApp();
  ctx.setActiveTask('hc');
  assert.equal(ctx.appState.activeTask, 'hc');
});

test('setActiveTask rechaza tarea inválida', () => {
  const ctx = loadCore();
  ctx.initApp();
  ctx.setActiveTask('otra');
  assert.equal(ctx.appState.activeTask, 'inventario');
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
