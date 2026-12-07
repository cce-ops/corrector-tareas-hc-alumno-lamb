import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore, storageStub } from './helpers.mjs';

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
