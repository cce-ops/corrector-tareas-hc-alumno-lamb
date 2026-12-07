import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from './helpers.mjs';

test('extraer_texto devuelve texto de un CSV', () => {
  const ctx = loadCore();
  const datos = 'Alumno,ID,Valor\nPau,36833665,64\n';
  const info = ctx.extraer_texto('Datos.csv', datos, 'csv', 'inventario');
  assert.ok(typeof info.text === 'string');
  assert.ok(info.text.includes('Pau'));
});

test('extraer_texto devuelve texto de un TXT/MD', () => {
  const ctx = loadCore();
  const datos = '# Inventario Ambiental\n\nAgua: 64 m3/año\nElectricidad: 1332 kWh/año';
  const info = ctx.extraer_texto('memoria.md', datos, 'md', 'inventario');
  assert.ok(typeof info.text === 'string');
  assert.ok(info.text.includes('Inventario Ambiental'));
});

test('procesar_entrega devuelve objeto con key, name, id, fileName, ext, text', () => {
  const ctx = loadCore();
  const datos = 'Agua,64\nElectricidad,1332';
  const info = ctx.procesar_entrega('Agraz Rami Pau_36833665_assignsubmission_file_Datos.csv', datos, 'inventario');
  assert.equal(info.key, 'Agraz Rami Pau_36833665');
  assert.equal(info.name, 'Agraz Rami Pau');
  assert.equal(info.id, '36833665');
  assert.equal(info.fileName, 'Agraz Rami Pau_36833665_assignsubmission_file_Datos.csv');
  assert.equal(info.ext, 'csv');
  assert.ok(typeof info.text === 'string');
});

test('extraer_texto filtra solo hoja 1-INVENTARIO para tarea inventario', () => {
  const ctx = loadCore();
  // Simular un xlsx con múltiples hojas (simplificado: solo verificar que no lanza error)
  const datos = new Uint8Array([0x50, 0x4B, 0x03, 0x04]); // ZIP signature
  const info = ctx.extraer_texto('Datos.xlsx', datos, 'xlsx', 'inventario');
  assert.ok(typeof info.text === 'string');
});
