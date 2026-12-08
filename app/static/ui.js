/* ui-logic */

    function showMsg(texto, error) {
      var b = document.getElementById('banner');
      if (!b) return;
      b.textContent = texto;
      b.className = 'banner ' + (error ? 'error' : 'ok');
    }

    function renderVista() {
      var inv = document.getElementById('vista-inventario');
      var hc = document.getElementById('vista-hc');
      if (inv) inv.style.display = appState.activeTask === 'inventario' ? '' : 'none';
      if (hc) hc.style.display = appState.activeTask === 'hc' ? '' : 'none';
      renderTaskTabs(document);
    }

    document.addEventListener('DOMContentLoaded', function () {
      initApp();
      renderVista();
      actualizarAnalizaQue();
      renderReglas(document);
      renderReglasHC();
      document.getElementById('equivalencias').innerHTML = buildEquivalencias();
      renderArchivos(document);
      renderSimulador(document);
      renderFeedback(document);

      var input = document.getElementById('file-input');
      if (input) input.addEventListener('change', function () {
        Array.prototype.forEach.call(input.files || [], function (f) {
          var reader = new FileReader();
          reader.onload = async function () {
            var info = await anadirArchivo({ fileName: f.name, fileData: reader.result });
            renderArchivos(document);
            showMsg(info && info.error ? info.error : 'Archivo añadido: ' + f.name, !!(info && info.error));
          };
          var ext = (f.name.split('.').pop() || '').toLowerCase();
          if (['pdf','xlsx','xlsm','docx','doc'].indexOf(ext) >= 0) reader.readAsArrayBuffer(f);
          else reader.readAsText(f);
        });
      });

      var dz = document.getElementById('dropzone');
      if (dz) {
        dz.addEventListener('dragover', function (e) { e.preventDefault(); });
        dz.addEventListener('drop', function (e) {
          e.preventDefault();
          Array.prototype.forEach.call(e.dataTransfer.files || [], function (f) {
            var reader = new FileReader();
            reader.onload = async function () {
              await anadirArchivo({ fileName: f.name, fileData: reader.result });
              renderArchivos(document);
            };
            var ext = (f.name.split('.').pop() || '').toLowerCase();
            if (['pdf','xlsx','xlsm','docx','doc'].indexOf(ext) >= 0) reader.readAsArrayBuffer(f);
            else reader.readAsText(f);
          });
        });
      }

      document.getElementById('btn-analizar').addEventListener('click', function () {
        var key = document.getElementById('api-key').value.trim();
        if (!key) { showMsg('Introduce tu API Key de Gemini.', true); return; }
        if (!appState.archivos.length) { showMsg('Sube al menos un archivo antes de analizar.', true); return; }
        if (typeof fetch === 'undefined') { showMsg('Este navegador no permite llamadas a la IA.', true); return; }
        this.disabled = true;
        showMsg('Analizando con IA…', false);
        analizarConIA(appState.archivos, appState.activeTask, key, appState.modelosIA)
          .then(function (res) {
            aplicarResultadoIA(res);
            renderSimulador(document);
            renderFeedback(document);
            showMsg('Análisis completado. Revisa y corrige los valores si hace falta.', false);
          })
          .catch(function (e) { showMsg('Error al analizar: ' + e.message, true); })
          .finally(function () { document.getElementById('btn-analizar').disabled = false; });
      });

      document.getElementById('btn-export').addEventListener('click', function () {
        try {
          var bytes = exportPptx();
          var blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url; a.download = 'resumen-huella-carbono.pptx';
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
          showMsg('Resumen .pptx descargado.', false);
        } catch (e) { showMsg('No se pudo exportar: ' + e.message, true); }
      });
    });

    function actualizarAnalizaQue() {
      var el = document.getElementById('analiza-que');
      if (!el) return;
      el.textContent = appState.activeTask === 'hc'
        ? 'Fase 2: analiza únicamente la hoja 2-CÁLCULO del Excel (alcances y toneladas de CO₂eq).'
        : 'Fase 1: analiza el PDF de evidencias y la hoja 1-INVENTARIO del Excel.';
    }

    function renderReglasHC() {
      var el = document.getElementById('reglas-hc');
      if (!el) return;
      el.innerHTML = [
        ['Alcances', 'Agua y residuos son alcance 3; electricidad alcance 2; combustibles alcance 1; transporte alcance 3.'],
        ['Toneladas', 'Los cinco resultados de 2-CÁLCULO deben estar en t CO₂eq, no en kg.'],
        ['Coherencia', 'Cada emisión debe cuadrar con los m³, kWh, kg o km que pusiste en 1-INVENTARIO.'],
        ['Total', 'C11 debe ser la suma de C6:C10; no copies el total global de la OCCC.'],
      ].map(function (r) {
        return '<div class="regla"><strong>' + r[0] + '</strong><p>' + r[1] + '</p></div>';
      }).join('');
    }
  