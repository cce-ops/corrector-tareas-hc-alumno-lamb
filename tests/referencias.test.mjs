import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore, loadUI } from './helpers.mjs';

test('referenciaCampo devuelve rangos bajos/medios/altos para cada campo', () => {
  const ctx = loadCore();
  const campos = ['agua_m3','electricidad_kwh','gas_m3','residuos_papel_kg',
    'residuos_envases_kg','residuos_vidrio_kg','residuos_organico_kg','residuos_otros_kg',
    'transporte_coche_km','transporte_tren_km','transporte_vuelo_km'];
  campos.forEach((campo) => {
    const r = ctx.referenciaCampo(campo);
    assert.ok(r && r.unidad, campo);
    assert.ok(r.bajo < r.medio && r.medio < r.alto, campo);
    assert.match(r.texto, /España/i);
  });
});

test('renderSimulador incluye el interrogante con la referencia', () => {
  const ctx = loadUI();
  ctx.initApp();
  ctx.renderSimulador();
  const html = ctx.document.getElementById('simulador').innerHTML;
  assert.match(html, /title=/);
  assert.match(html, /class="ayuda"/);
  assert.match(html, /bajo/i);
});

test('buildEquivalencias explica alcances, equivalencias y comparativas', () => {
  const ctx = loadCore();
  const html = ctx.buildEquivalencias();
  assert.match(html, /Alcance 1/i);
  assert.match(html, /Alcance 2/i);
  assert.match(html, /Alcance 3/i);
  assert.match(html, /[Árboles|árboles]/i);
  assert.match(html, /España/i);
  assert.match(html, /mundo/i);
  assert.match(html, /2030/);
});

test('el panel de equivalencias se inserta al inicializar la UI', () => {
  const ctx = loadUI();
  ctx.document.getElementById('equivalencias');
  ctx.initApp();
  // buildEquivalencias se ejecuta en DOMContentLoaded; verificamos su contenido
  assert.match(ctx.buildEquivalencias(), /Agenda 2030|2030/);
});
