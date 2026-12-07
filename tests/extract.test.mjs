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
