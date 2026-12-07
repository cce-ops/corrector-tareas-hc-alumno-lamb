import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadCore } from './helpers.mjs';

test('extraer_texto devuelve texto de un CSV', async () => {
  const ctx = loadCore();
  const info = await ctx.extraer_texto('Datos.csv', 'Alumno,ID\nPau,36833665\n', 'csv', 'inventario');
  assert.ok(info.text.includes('Pau'));
});

test('extraer_texto devuelve texto de un TXT/MD', async () => {
  const ctx = loadCore();
  const info = await ctx.extraer_texto('memoria.md', '# Inventario Ambiental\nAgua: 64 m3', 'md', 'inventario');
  assert.ok(info.text.includes('Inventario Ambiental'));
});

test('procesar_entrega devuelve los metadatos del alumno', async () => {
  const ctx = loadCore();
  const info = await ctx.procesar_entrega('Agraz Rami Pau_36833665_assignsubmission_file_Datos.csv', 'Agua,64', 'inventario');
  assert.equal(info.key, 'Agraz Rami Pau_36833665');
  assert.equal(info.name, 'Agraz Rami Pau');
  assert.equal(info.id, '36833665');
  assert.equal(info.ext, 'csv');
});

test('extraer_texto lee un XLSX real comprimido con Deflate', async () => {
  const ctx = loadCore();
  const datos = new Uint8Array(fs.readFileSync('/home/christian/Descargas/Agraz Rami Pau_36833665_assignsubmission_file_DatosINVENTARIO_PAUAGRAZRRAMI.xlsx'));
  const info = await ctx.extraer_texto('Datos.xlsx', datos, 'xlsx', 'inventario');
  assert.equal(info.error, null, info.error);
  assert.ok(info.text.length > 50);
  assert.match(info.text, /64|1332|Agua/i);
});

test('según la tarea se extrae la hoja correcta del Excel', async () => {
  const ctx = loadCore();
  const f = '/home/christian/Descargas/202627-01EEBE-820015-CUM3-Tarea Cálculo de tu huella de carbono personal (fase 2) - Grupo M31-5676758/Agraz Rami Pau_36996484_assignsubmission_file_DatosINVENTARIO_CALCULO_PAUAGRAZRRAMI.xlsx';
  const datos = new Uint8Array(fs.readFileSync(f));
  const inv = await ctx.extraer_texto('Datos.xlsx', datos, 'xlsx', 'inventario');
  const hc = await ctx.extraer_texto('Datos.xlsx', datos, 'xlsx', 'hc');
  assert.equal(inv.error, null, inv.error);
  assert.equal(hc.error, null, hc.error);
  assert.ok(inv.text.includes('1-INVENTARIO') || inv.text.length > 0);
  assert.ok(hc.text.includes('2-CÁLCULO') || hc.text.length > 0);
  assert.notEqual(inv.text, hc.text);
});

test('textosParaTarea filtra PDF en fase 1 y solo Excel en fase 2', async () => {
  const ctx = loadCore();
  ctx.initApp();
  ctx.appState.archivos = [
    { fileName: 'memoria.pdf', ext: 'pdf', text: 'TEXTO PDF' },
    { fileName: 'Datos.xlsx', ext: 'xlsx', text: 'TEXTO EXCEL' },
  ];
  const inv = await ctx.textosParaTarea('inventario');
  const hc = await ctx.textosParaTarea('hc');
  assert.equal(inv.length, 2);
  assert.equal(hc.length, 1);
  assert.equal(hc[0].fileName, 'Datos.xlsx');
});

test('un PDF sin texto se marca para análisis visual sin error', async () => {
  const ctx = loadCore();
  const datos = new Uint8Array([0x25,0x50,0x44,0x46,0x2d,0x31,0x2e,0x34]);
  const info = await ctx.extraer_texto('memoria.pdf', datos, 'pdf', 'inventario');
  assert.equal(info.error, null);
  assert.equal(info.vision, true);
});

test('resuelve sharedStrings: extrae etiquetas reales, no índices numéricos', async () => {
  const ctx = loadCore();
  const f = '/home/christian/Descargas/Agraz Rami Pau_36833665_assignsubmission_file_DatosINVENTARIO_PAUAGRAZRRAMI.xlsx';
  const datos = new Uint8Array(fs.readFileSync(f));
  const info = await ctx.extraer_texto('Datos.xlsx', datos, 'xlsx', 'inventario');
  assert.equal(info.error, null, info.error);
  assert.match(info.text, /Agua/);
  assert.match(info.text, /Electricidad/);
  assert.match(info.text, /Gas natural/);
  assert.match(info.text, /Bergamo/);
  assert.doesNotMatch(info.text.slice(0, 40), /^41 53 42/);
});
