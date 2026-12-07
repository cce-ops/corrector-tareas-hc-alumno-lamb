import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore, loadUI } from './helpers.mjs';

test('anadirArchivo procesa y guarda el archivo', async () => {
  const ctx = loadCore();
  ctx.initApp();
  const info = await ctx.anadirArchivo({
    fileName: 'Agraz Rami Pau_36833665_assignsubmission_file_Datos.csv',
    fileData: 'Agua,64\nElectricidad,1332\n',
  });
  assert.ok(info.chars > 0);
  assert.equal(ctx.appState.archivos.length, 1);
});

test('anadirArchivo rechaza archivo sin nombre', async () => {
  const ctx = loadCore();
  ctx.initApp();
  const info = await ctx.anadirArchivo({ fileName: '', fileData: 'contenido' });
  assert.equal(info, null);
  assert.equal(ctx.appState.archivos.length, 0);
});

test('renderArchivos pinta la lista de archivos', async () => {
  const ctx = loadUI();
  ctx.initApp();
  await ctx.anadirArchivo({ fileName: 'Datos.csv', fileData: 'Agua,64' });
  ctx.renderArchivos();
  const html = ctx.document.getElementById('lista-archivos').innerHTML;
  assert.match(html, /Datos\.csv/);
  assert.match(html, /chars/);
});

test('limpiarArchivos vacía la lista', async () => {
  const ctx = loadCore();
  ctx.initApp();
  await ctx.anadirArchivo({ fileName: 'Datos.csv', fileData: 'Agua,64' });
  ctx.limpiarArchivos();
  assert.equal(ctx.appState.archivos.length, 0);
});
