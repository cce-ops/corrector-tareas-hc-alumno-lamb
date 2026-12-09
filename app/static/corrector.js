/* core-logic */

    var archivosBinarios = {};

    var STORE_KEY = 'corrector-tareas-hc-alumno-v1';

    var appState = {
      simulador: {
        agua_m3: 0,
        electricidad_kwh: 0,
        gas_m3: 0,
        residuos_papel_kg: 0,
        residuos_envases_kg: 0,
        residuos_vidrio_kg: 0,
        residuos_organico_kg: 0,
        residuos_otros_kg: 0,
        transporte_coche_km: 0,
        transporte_tren_km: 0,
        transporte_vuelo_km: 0,
      },
      archivos: [],
      modelosIA: [
        'gemini-4-hydrogen',
        'gemini-3.8-flash',
        'gemini-3.6-flash',
        'gemini-3.1-flash-lite',
      ],
      feedbackIA: '',
      erroresTypicos: [],
      activeTask: 'inventario',
    };

    function createBlankState() {
      return {
        simulador: {
          agua_m3: 0,
          electricidad_kwh: 0,
          gas_m3: 0,
          residuos_papel_kg: 0,
          residuos_envases_kg: 0,
          residuos_vidrio_kg: 0,
          residuos_organico_kg: 0,
          residuos_otros_kg: 0,
          transporte_coche_km: 0,
          transporte_tren_km: 0,
          transporte_vuelo_km: 0,
        },
        archivos: [],
        modelosIA: [
          'gemini-4-hydrogen',
          'gemini-3.8-flash',
          'gemini-3.6-flash',
          'gemini-3.1-flash-lite',
        ],
        feedbackIA: '',
        erroresTypicos: [],
        activeTask: 'inventario',
      };
    }

    function saveState() {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(appState));
      } catch (e) {
        console.warn('No se pudo guardar el estado local', e);
      }
    }

    function initApp() {
      var raw = null;
      try { raw = localStorage.getItem(STORE_KEY); } catch (e) { raw = null; }
      var data = null;
      try { data = raw ? JSON.parse(raw) : null; } catch (e) { data = null; }
      var valido = data &&
        typeof data.simulador === 'object' &&
        typeof data.simulador.agua_m3 === 'number' &&
        Array.isArray(data.archivos);
      var base = valido ? data : createBlankState();
      Object.keys(base).forEach(function (k) { appState[k] = base[k]; });
      if (appState.activeTask !== 'inventario' && appState.activeTask !== 'hc') {
        appState.activeTask = 'inventario';
      }
      if (!Array.isArray(appState.archivos)) appState.archivos = [];
      if (!Array.isArray(appState.modelosIA)) appState.modelosIA = [
        'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.1-flash-lite'
      ];
      return appState;
    }

    function setCampoSimulador(campo, valor) {
      var s = appState.simulador;
      if (typeof s[campo] === 'undefined') return false;
      s[campo] = Number(valor);
      saveState();
      return true;
    }

    function strToBytes(str) {
      return new TextEncoder().encode(str);
    }

    function inflateBytes(bytes, formato) {
      // En navegador: DecompressionStream nativo. En Node (pruebas): zlib inyectado.
      if (typeof inflateRawNative === 'function') return inflateRawNative(bytes, formato);
      if (typeof DecompressionStream !== 'undefined') {
        var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(formato === 'zlib' ? 'deflate' : 'deflate-raw'));
        return new Response(stream).arrayBuffer().then(function (b) { return new Uint8Array(b); });
      }
      throw new Error('No hay descompresor disponible');
    }

    async function unzipXml(data, prefijo) {
      var out = [], i = 0, dec = new TextDecoder();
      while (i < data.length - 30) {
        if (data[i] !== 0x50 || data[i+1] !== 0x4B || data[i+2] !== 0x03 || data[i+3] !== 0x04) { i++; continue; }
        var method = data[i+8] | (data[i+9] << 8);
        var nameLen = data[i+26] | (data[i+27] << 8);
        var extraLen = data[i+28] | (data[i+29] << 8);
        var compSize = data[i+18] | (data[i+19] << 8) | (data[i+20] << 16) | (data[i+21] << 24);
        var name = dec.decode(data.slice(i+30, i+30+nameLen));
        var raw = data.slice(i+30+nameLen+extraLen, i+30+nameLen+extraLen+compSize);
        if (name.indexOf(prefijo) === 0) {
          var bytes = method === 8 ? await inflateBytes(raw) : raw;
          out.push(dec.decode(bytes));
        }
        i += 30 + nameLen + extraLen + compSize;
      }
      return out;
    }

    async function hojaExcel(data, nombreHoja) {
      var dec = new TextDecoder();
      var wb = (await unzipXml(data, 'xl/workbook.xml'))[0] || '';
      var rels = (await unzipXml(data, 'xl/_rels/workbook.xml.rels'))[0] || '';
      var rid = null;
      var reHoja = new RegExp('<sheet[^>]*name="([^"]*)"[^>]*r:id="([^"]*)"', 'g'), m;
      while ((m = reHoja.exec(wb))) {
        if (m[1].toLowerCase().indexOf(nombreHoja.toLowerCase()) >= 0) { rid = m[2]; break; }
      }
      if (!rid) return null;
      var reRel = new RegExp('<Relationship[^>]*Id="' + rid + '"[^>]*Target="([^"]*)"', 'g');
      var r = reRel.exec(rels);
      if (!r) return null;
      var destino = r[1].replace(/^\//, '');
      return destino.indexOf('xl/') === 0 ? destino : 'xl/' + destino;
    }

    async function extraer_texto(nombre, data, ext, tarea) {
      ext = (ext || '').toLowerCase();
      if (ext === 'csv' || ext === 'txt' || ext === 'md') {
        var texto = typeof data === 'string' ? data : new TextDecoder().decode(data);
        return { text: texto, error: null };
      }
      if (ext === 'xlsx' || ext === 'xlsm' || ext === 'docx') {
        try {
          var d = typeof data === 'string' ? strToBytes(data) : new Uint8Array(data);
          if (d.length < 4 || d[0] !== 0x50 || d[1] !== 0x4B) return { text: '', error: 'Archivo no válido' };
          var prefijo = ext === 'docx' ? 'word/document.xml' : 'xl/worksheets/sheet';
          var hojaDeseada = tarea === 'hc' ? '2-CÁLCULO' : '1-INVENTARIO';
          var xmls;
          if (ext === 'docx') {
            xmls = await unzipXml(d, prefijo);
          } else {
            var destino = await hojaExcel(d, hojaDeseada);
            if (!destino) return { text: '', error: 'El Excel no contiene la hoja ' + hojaDeseada };
            xmls = await unzipXml(d, destino);
          }
          var shared = [];
          if (ext !== 'docx') {
            var ss = (await unzipXml(d, 'xl/sharedStrings.xml'))[0] || '';
            var reSi = /<si>([\s\S]*?)<\/si>/g, ms;
            while ((ms = reSi.exec(ss))) {
              var partesTxt = ms[1].match(/<t[^>]*>([^<]*)<\/t>/g) || [];
              shared.push(partesTxt.map(function (p) { return p.replace(/<[^>]+>/g, ''); }).join(''));
            }
          }
          var texto = '';
          xmls.forEach(function (xml) {
            var celdas = xml.match(/<c[^>]*>[\s\S]*?<\/c>/g) || [];
            celdas.forEach(function (c) {
              var esShared = /t="s"/.test(c);
              var m = c.match(/<v>([^<]*)<\/v>/) || c.match(/<t[^>]*>([^<]*)<\/t>/);
              if (!m) return;
              var valor = m[1];
              if (esShared) valor = shared[Number(valor)] || valor;
              texto += valor + ' ';
            });
          });
          if (!texto.trim()) return { text: '', error: 'No se pudo extraer texto de la hoja ' + hojaDeseada };
          return { text: texto.trim(), error: null };
        } catch (e) {
          return { text: '', error: 'Error leyendo archivo: ' + e.message };
        }
      }
      if (ext === 'pdf') {
        try {
          var bytes = new Uint8Array(data);
          var dec = new TextDecoder('iso-8859-1');
          var partes = [];
          var i = 0;
          while (i < bytes.length) {
            if (bytes[i] === 0x73 && bytes[i+1] === 0x74 && bytes[i+2] === 0x72 && bytes[i+3] === 0x65 && bytes[i+4] === 0x61 && bytes[i+5] === 0x6d) {
              var ini = i + 5;
              if (bytes[ini] === 0x0d) ini++;
              if (bytes[ini] === 0x0a) ini++;
              var fin = ini;
              while (fin < bytes.length - 8 &&
                !(bytes[fin] === 0x65 && bytes[fin+1] === 0x6e && bytes[fin+2] === 0x64 && bytes[fin+3] === 0x73 && bytes[fin+4] === 0x74 && bytes[fin+5] === 0x72 && bytes[fin+6] === 0x65 && bytes[fin+7] === 0x61 && bytes[fin+8] === 0x6d)) fin++;
              var raw = bytes.slice(ini, fin);
              try { partes.push(dec.decode(await inflateBytes(raw, 'zlib'))); }
              catch (e) { partes.push(dec.decode(raw)); }
              i = fin + 9;
            } else i++;
          }
          var textoStreams = partes.filter(function (p) { return p.indexOf('BT') >= 0 || p.indexOf('Tj') >= 0 || p.indexOf('TJ') >= 0; });
          var fuente = textoStreams.length ? textoStreams.join(' ') : (partes.length ? partes.join(' ') : dec.decode(bytes));
          var textos = fuente.match(/\(([^()]{1,300})\)/g) || [];
          var texto = textos.map(function (t) { return t.slice(1, -1); }).join(' ')
            .replace(/\\(\d{3})/g, ' ').replace(/[\x00-\x08\x0e-\x1f]/g, ' ').trim();
          var letras = (texto.match(/[A-Za-zÁÉÍÓÚáéíóúñÑ]/g) || []).length;
          if (!texto || letras < texto.length * 0.3) {
            return { text: '', error: null, vision: true };
          }
          return { text: texto, error: null };
        } catch (e) { return { text: '', error: 'Error leyendo PDF: ' + e.message }; }
      }
      return { text: '', error: 'Formato no soportado: .' + ext };
    }

    function parse_student(nombre) {
      var m = nombre.match(/^(.+?)_(\d+)_assignsubmission_file_/i);
      if (m) return { key: m[1].trim() + '_' + m[2], name: m[1].trim(), id: m[2] };
      var base = nombre.replace(/\.[^/.]+$/, '');
      return { key: base, name: base, id: '' };
    }

    async function textosParaTarea(tarea) {
      var salida = [];
      for (var i = 0; i < appState.archivos.length; i++) {
        var a = appState.archivos[i];
        var permitido = tarea === 'hc'
          ? (a.ext === 'xlsx' || a.ext === 'xlsm')
          : true;
        if (!permitido) continue;
        var texto = a.text || '';
        var bin = archivosBinarios[a.fileName];
        if (bin) {
          try {
            var extra = await extraer_texto(a.fileName, bin, a.ext, tarea);
            texto = extra.text || '';
          } catch (e) { /* conservar texto previo */ }
        }
        salida.push({ fileName: a.fileName, text: texto });
      }
      return salida;
    }

    async function procesar_entrega(nombre, data, tarea) {
      var ext = (nombre.split('.').pop() || '').toLowerCase();
      var est = parse_student(nombre);
      var extra = await extraer_texto(nombre, data, ext, tarea);
      return {
        key: est.key, name: est.name, id: est.id, fileName: nombre, ext: ext,
        text: extra.text || '', error: extra.error || null, vision: !!extra.vision,
      };
    }

    async function anadirArchivo(file) {
      if (!file || !file.fileName) return null;
      archivosBinarios[file.fileName] = file.fileData;
      var info = await procesar_entrega(file.fileName, file.fileData, appState.activeTask);
      info.chars = (info.text || '').length;
      appState.archivos.push(info);
      saveState();
      return info;
    }

    function esc(s) {
      return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function limpiarArchivos() {
      appState.archivos = [];
      saveState();
      return true;
    }

    function renderArchivos(doc) {
      var d = doc || (typeof document !== 'undefined' ? document : null);
      if (!d) return '';
      var html = '';
      if (!appState.archivos.length) {
        html = '<div class="small">No hay archivos subidos todavía.</div>';
      } else {
        html = appState.archivos.map(function (a, i) {
          return '<div class="archivo-item" data-idx="' + i + '">' +
            '<strong>' + esc(a.fileName) + '</strong> ' +
            '<span class="small">(' + a.ext.toUpperCase() + ' · ' + a.chars + ' chars)</span> ' +
            (a.error ? '<span class="error">' + esc(a.error) + '</span>' :
             (a.vision ? '<span class="small">listo para IA (visual)</span>' : '')) +
            '</div>';
        }).join('');
      }
      var cont = d.getElementById('lista-archivos');
      if (cont) cont.innerHTML = html;
      return html;
    }

    var RANGOS_REF = {
      agua_m3: { bajo: 50, medio: 120, alto: 200, unidad: 'm³/año' },
      electricidad_kwh: { bajo: 1200, medio: 2500, alto: 4500, unidad: 'kWh/año' },
      gas_m3: { bajo: 200, medio: 500, alto: 1000, unidad: 'm³/año' },
      residuos_papel_kg: { bajo: 20, medio: 45, alto: 80, unidad: 'kg/año' },
      residuos_envases_kg: { bajo: 20, medio: 45, alto: 80, unidad: 'kg/año' },
      residuos_vidrio_kg: { bajo: 15, medio: 35, alto: 60, unidad: 'kg/año' },
      residuos_organico_kg: { bajo: 40, medio: 90, alto: 150, unidad: 'kg/año' },
      residuos_otros_kg: { bajo: 40, medio: 100, alto: 180, unidad: 'kg/año' },
      transporte_coche_km: { bajo: 3000, medio: 9000, alto: 18000, unidad: 'km/año' },
      transporte_tren_km: { bajo: 500, medio: 2500, alto: 6000, unidad: 'km/año' },
      transporte_vuelo_km: { bajo: 500, medio: 2500, alto: 8000, unidad: 'km/año' },
    };

    function referenciaCampo(campo) {
      var r = RANGOS_REF[campo];
      if (!r) return null;
      return {
        bajo: r.bajo, medio: r.medio, alto: r.alto, unidad: r.unidad,
        texto: 'Valores orientativos en España (por persona y año): bajo ' + r.bajo + ' ' + r.unidad +
          ' · medio ' + r.medio + ' ' + r.unidad + ' · alto ' + r.alto + ' ' + r.unidad +
          '. Si compartes vivienda o vehículo, introduce solo tu parte.'
      };
    }

    function buildEquivalencias() {
      return '<div class="panel equivalencias">' +
        '<h3>Alcances de emisiones (según el protocolo GHG)</h3>' +
        '<p><strong>Alcance 1 · emisiones directas:</strong> las que produce tu actividad directamente, sobre todo la combustión de gas natural, butano o gasolina en casa y en el coche.</p>' +
        '<p><strong>Alcance 2 · energía adquirida:</strong> las emisiones de la electricidad que consumes (la genera alguien fuera de tu casa, pero la pagas tú).</p>' +
        '<p><strong>Alcance 3 · otras emisiones indirectas:</strong> agua, residuos, transporte público, vuelos y el resto de la cadena. Es la parte mayor de una huella personal.</p>' +
        '<p>En esta actividad: agua 3 · electricidad 2 · combustibles 1 · residuos 3 · transporte 3.</p>' +
        '<h3>¿Qué significa una tonelada de CO₂eq?</h3>' +
        '<p>Una tonelada de CO₂eq equivale aproximadamente a la absorción anual de <strong>16–20 árboles jóvenes</strong> (o a quemar unos 400 litros de gasolina). Es la unidad con la que se comparan gases distintos.</p>' +
        '<h3>Comparativa orientativa (por persona y año)</h3>' +
        '<p><strong>España:</strong> unas 5–6 t CO₂eq por persona y año. <strong>Mundo:</strong> unas 4,5–5 t de media. ' +
        '<strong>Agenda 2030 / Acuerdo de París:</strong> el objetivo es reducir las emisiones un 45 % antes de 2030 respecto a 2010 y llegar a la neutralidad en 2050 (aprox. 2 t por persona).</p>' +
        '<p class="small">Cifras orientativas de referencia para alumnado; la calculadora OCCC y tus facturas son la fuente oficial de tu ejercicio.</p>' +
        '</div>';
    }

    function buildPrompt(tarea, archivos) {
      var textos = archivos.map(function (a) {
        return '--- ARCHIVO: ' + a.fileName + ' ---\n' + (a.text || '[sin texto]');
      }).join('\n\n');
      var esInventario = tarea === 'inventario';
      return 'Eres un tutor de la asignatura Huella de Carbono y Economía Circular. ' +
        'Analiza las entregas del alumno y extrae los valores reales de su inventario.\n\n' +
        'TAREA: ' + (esInventario ? 'INVENTARIO AMBIENTAL (Fase 1)' : 'HUELLA DE CARBONO (Fase 2)') + '\n\n' +
        'REGLAS: usa valores anuales; respeta las unidades (m³ agua, kWh electricidad, m³ gas, kg residuos, km/L transporte); ' +
        'aplica el reparto proporcional si el alumno comparte vivienda o vehículo.\n\n' +
        'ARCHIVOS DEL ALUMNO:\n' + textos + '\n\n' +
        'Devuelve SOLO un objeto JSON con: ' +
        '{"simulador": {"agua_m3": número, "electricidad_kwh": número, "gas_m3": número, ' +
        '"residuos_papel_kg": número, "residuos_envases_kg": número, "residuos_vidrio_kg": número, ' +
        '"residuos_organico_kg": número, "residuos_otros_kg": número, "transporte_coche_km": número, ' +
        '"transporte_tren_km": número, "transporte_vuelo_km": número}, ' +
        '"feedbackIA": texto con consejos constructivos en español, "erroresTypicos": array de textos}. ' +
        'No incluyas saludos ni despedidas: empieza directamente con el feedback. ' +
        'Si un dato no aparece, pon 0. Sé generoso pero honesto y corrige errores con frases claras ' +
        'como "Tu consumo es muy bajo, ¿seguro que es anual?".';
    }

    function bytesABase64(bytes) {
      var bin = '';
      var b = new Uint8Array(bytes);
      for (var i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]);
      return btoa(bin);
    }

    async function buildParts(tarea, archivos, binarios) {
      var partes = [{ text: buildPrompt(tarea, archivos || []) }];
      if (tarea === 'hc') return partes;
      (archivos || []).forEach(function (a) {
        if (a.ext !== 'pdf') return;
        var bytes = (binarios || {})[a.fileName];
        if (!bytes) return;
        partes.push({ inline_data: { mime_type: 'application/pdf', data: bytesABase64(bytes) } });
      });
      return partes;
    }

    function callModel(api_key, modelo, prompt, fetchFn, partes) {
      var f = fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
      if (!f) return Promise.reject(new Error('fetch no disponible'));
      var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + modelo + ':generateContent?key=' + api_key;
      var body = JSON.stringify({
        contents: [{ parts: partes || [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 1200,
          responseMimeType: 'application/json',
        },
      });
      return f(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body,
      }).then(function (resp) {
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return resp.json();
      }).then(function (data) {
        var texto = '';
        try { texto = data.candidates[0].content.parts[0].text; } catch (e) { texto = ''; }
        if (!texto) throw new Error('Respuesta vacía de la IA');
        var ini = texto.indexOf('{'), fin = texto.lastIndexOf('}');
        return JSON.parse(ini >= 0 && fin > ini ? texto.slice(ini, fin + 1) : texto);
      });
    }

    function callWithRetries(api_key, modelos, prompt, on_progress, fetchFn, partes) {
      var lista = modelos || appState.modelosIA;
      var intentos = 0;
      function siguiente(i) {
        if (i >= lista.length) return Promise.reject(new Error('No se pudo obtener respuesta de la IA'));
        var intentoActual = 0;
        function reintentar() {
          intentoActual++;
          if (on_progress) on_progress('Probando ' + lista[i] + ' (' + intentoActual + '/2)');
          return callModel(api_key, lista[i], prompt, fetchFn, partes).catch(function (e) {
            if (intentoActual < 2) return reintentar();
            return siguiente(i + 1);
          });
        }
        return reintentar();
      }
      return siguiente(0);
    }

    function normalizarResultado(obj, archivos) {
      obj = obj || {};
      var src = obj.simulador || {};
      var sim = {};
      Object.keys(appState.simulador).forEach(function (k) {
        var v = Number(src[k]);
        sim[k] = isFinite(v) && v > 0 ? v : 0;
      });
      return {
        simulador: sim,
        feedbackIA: String(obj.feedbackIA || 'No se han detectado incidencias destacables.')
          .replace(/^\s*(Hola|Buenas|Estimad[oa])\b[^.\n]*[.\n]\s*/i, '').trim(),
        erroresTypicos: Array.isArray(obj.erroresTypicos) ? obj.erroresTypicos : [],
        archivos: (archivos || []).length,
      };
    }

    async function analizarConIA(archivos, tarea, modelos, fetchFn) {
      var textos = await textosParaTarea(tarea);
      var prompt = buildPrompt(tarea, textos);
      var partes = await buildParts(tarea, appState.archivos, archivosBinarios);

      var body = {
        tarea: tarea,
        archivos: appState.archivos.map(function (a) {
          return {
            fileName: a.fileName,
            ext: a.ext,
            text: a.text || '',
            error: a.error,
            vision: !!a.vision,
            chars: a.chars
          };
        }),
        prompt: prompt,
        partes: partes
      };

      return fetchFn('/api/analizar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      }).then(function (resp) {
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return resp.json();
      }).then(function (res) {
        var obj = res || {};
        var src = obj.simulador || {};
        var sim = {};
        Object.keys(appState.simulador).forEach(function (k) {
          var v = Number(src[k]);
          sim[k] = isFinite(v) && v > 0 ? v : 0;
        });
        appState.simulador = sim;
        appState.feedbackIA = String(obj.feedbackIA || '');
        appState.erroresTypicos = Array.isArray(obj.erroresTypicos) ? obj.erroresTypicos : [];
        saveState();
        return {
          simulador: sim,
          feedbackIA: appState.feedbackIA,
          erroresTypicos: appState.erroresTypicos,
          archivos: archivos.length
        };
      });
    }

    function aplicarResultadoIA(obj) {
      obj = obj || {};
      var src = obj.simulador || {};
      Object.keys(appState.simulador).forEach(function (k) {
        var v = Number(src[k]);
        appState.simulador[k] = isFinite(v) && v > 0 ? v : 0;
      });
      appState.feedbackIA = String(obj.feedbackIA || '');
      appState.erroresTypicos = Array.isArray(obj.erroresTypicos) ? obj.erroresTypicos : [];
      saveState();
      return appState.simulador;
    }

    var CAMPOS_SIMULADOR = [
      ['agua_m3', 'Agua (m³/año)'],
      ['electricidad_kwh', 'Electricidad (kWh/año)'],
      ['gas_m3', 'Gas natural (m³/año)'],
      ['residuos_papel_kg', 'Papel (kg/año)'],
      ['residuos_envases_kg', 'Envases (kg/año)'],
      ['residuos_vidrio_kg', 'Vidrio (kg/año)'],
      ['residuos_organico_kg', 'Orgánico (kg/año)'],
      ['residuos_otros_kg', 'Otros residuos (kg/año)'],
      ['transporte_coche_km', 'Coche (km/año)'],
      ['transporte_tren_km', 'Tren/metro (km/año)'],
      ['transporte_vuelo_km', 'Vuelos (km/año)'],
    ];

    function renderSimulador(doc) {
      var d = doc || (typeof document !== 'undefined' ? document : null);
      if (!d) return '';
      var html = '<div class="simulador-grid">';
      CAMPOS_SIMULADOR.forEach(function (c) {
        var ref = referenciaCampo(c[0]);
        var ayuda = ref ? ' <span class="ayuda" title="' + esc(ref.texto) + '">?</span>' : '';
        html += '<div class="campo"><label class="eyebrow">' + c[1] + ayuda + '</label>' +
          '<input type="number" step="any" id="campo-' + c[0] + '" value="' + appState.simulador[c[0]] + '" ' +
          'oninput="setCampoSimulador(\'' + c[0] + '\',this.value)" /></div>';
      });
      html += '</div>';
      var cont = d.getElementById('simulador');
      if (cont) cont.innerHTML = html;
      return html;
    }

    function renderFeedback(doc) {
      var d = doc || (typeof document !== 'undefined' ? document : null);
      if (!d) return '';
      var html = '<div class="feedback-box">';
      html += '<h3>Feedback del tutor</h3>';
      html += '<p>' + esc(appState.feedbackIA || 'Sube tus archivos y pulsa Analizar con IA para recibir feedback.') + '</p>';
      if (appState.erroresTypicos.length) {
        html += '<h4>Errores típicos detectados</h4><ul>';
        appState.erroresTypicos.forEach(function (e) { html += '<li>' + esc(e) + '</li>'; });
        html += '</ul>';
      }
      html += '</div>';
      var cont = d.getElementById('feedback');
      if (cont) cont.innerHTML = html;
      return html;
    }

    function crc32(bytes) {
      var c = 0xffffffff;
      for (var i = 0; i < bytes.length; i++) {
        c ^= bytes[i];
        for (var k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
      }
      return (c ^ 0xffffffff) >>> 0;
    }
    function u16(v) { return [v & 0xff, (v >>> 8) & 0xff]; }
    function u32(v) { return [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff]; }
    function buildZip(entries) {
      var local = [], central = [], offset = 0, enc = new TextEncoder();
      entries.forEach(function (e) {
        var name = enc.encode(e.name);
        var data = e.data instanceof Uint8Array ? e.data : enc.encode(e.data);
        var crc = crc32(data), size = data.length;
        var lh = new Uint8Array([0x50,0x4b,0x03,0x04,20,0,0,0,0,0,0,0,0,0,
          ...u32(crc),...u32(size),...u32(size),...u16(name.length),0,0]);
        local.push(lh, name, data);
        var ch = new Uint8Array([0x50,0x4b,0x01,0x02,20,0,20,0,0,0,0,0,0,0,0,0,
          ...u32(crc),...u32(size),...u32(size),...u16(name.length),
          0,0,0,0,0,0,0,0,0,0,0,0,...u32(offset)]);
        central.push(ch, name);
        offset += lh.length + name.length + size;
      });
      var csize = central.reduce(function (a, p) { return a + p.length; }, 0);
      var eocd = new Uint8Array([0x50,0x4b,0x05,0x06,0,0,0,0,
        ...u16(entries.length),...u16(entries.length),...u32(csize),...u32(offset),0,0]);
      var total = offset + csize + eocd.length, out = new Uint8Array(total), pos = 0;
      local.concat(central).concat([eocd]).forEach(function (p) { out.set(p, pos); pos += p.length; });
      return out;
    }
    function exportPptx() {
      var lineas = [
        'Corrector de Tareas HC — Alumno',
        'Tarea: ' + (appState.activeTask === 'inventario' ? 'Inventario Ambiental (Fase 1)' : 'Huella de Carbono (Fase 2)'),
        'Agua: ' + appState.simulador.agua_m3 + ' m3/anio',
        'Electricidad: ' + appState.simulador.electricidad_kwh + ' kWh/anio',
        'Gas natural: ' + appState.simulador.gas_m3 + ' m3/anio',
        'Residuos: ' + appState.simulador.residuos_papel_kg + ' kg/anio',
      ];
      var paras = lineas.map(function (l) {
        return '<a:p><a:r><a:rPr lang="es-ES" sz="1800"/><a:t>' + esc(l) + '</a:t></a:r></a:p>';
      }).join('');
      var slide = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">' +
        '<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
        '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
        '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Texto"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>' +
        '<p:spPr><a:xfrm><a:off x="914400" y="914400"/><a:ext cx="7315200" cy="3657600"/></a:xfrm>' +
        '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>' +
        '<p:txBody><a:bodyPr wrap="square"/><a:lstStyle/>' + paras + '</p:txBody></p:sp></p:spTree></p:cSld></p:sld>';
      var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>' +
        '</Relationships>';
      var entries = [
        { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/>' +
          '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>' +
          '<Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>' +
          '</Types>' },
        { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>' +
          '</Relationships>' },
        { name: 'ppt/presentation.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<p:presentation xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">' +
          '<p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="9144000" cy="5143500"/></p:presentation>' },
        { name: 'ppt/_rels/presentation.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>' +
          '</Relationships>' },
        { name: 'ppt/slides/slide1.xml', data: slide },
        { name: 'ppt/slides/_rels/slide1.xml.rels', data: rels },
      ];
      return buildZip(entries);
    }

    function setActiveTask(tarea) {
      if (tarea !== 'inventario' && tarea !== 'hc') return false;
      appState.activeTask = tarea;
      saveState();
      return true;
    }

    function renderTaskTabs(doc) {
      var d = doc || (typeof document !== 'undefined' ? document : null);
      if (!d) return '';
      var html = '<button class="tab ' + (appState.activeTask === 'inventario' ? 'active' : '') + '" onclick="setActiveTask(\'inventario\');renderVista()">Inventario Ambiental (Fase 1)</button>';
      html += '<button class="tab ' + (appState.activeTask === 'hc' ? 'active' : '') + '" onclick="setActiveTask(\'hc\');renderVista()">Huella de Carbono (Fase 2)</button>';
      var cont = d.getElementById('pestanas');
      if (cont) cont.innerHTML = html;
      return html;
    }

    function renderReglas(doc) {
      var d = doc || (typeof document !== 'undefined' ? document : null);
      if (!d) return '';
      var reglas = [
        { id: 'regla01', titulo: 'Regla 01 · Periodo', texto: 'Trabaja con valores anuales, no mensuales. Un recibo bimestral se multiplica por 6; un mes típico por 12; un trayecto universitario por las semanas lectivas reales.' },
        { id: 'regla02', titulo: 'Regla 02 · Fuentes propias', texto: 'Prioriza facturas, lecturas de contador, aplicaciones de movilidad, tickets de combustible y pesaje propio. Las estadísticas generales solo sirven para contrastar.' },
        { id: 'regla03', titulo: 'Regla 03 · Reparto proporcional', texto: 'Si compartes piso o coche, introduce únicamente tu parte (fracción de personas, ocupantes medios del vehículo, etc.).' },
        { id: 'regla04', titulo: 'Regla 04 · Unidades exactas', texto: 'Usa m³ para agua, kWh para electricidad, m³ para gas, kg para residuos, km/L para transporte. No confundas unidades.' },
      ];
      var html = '<div id="reglas">';
      reglas.forEach(function (r) {
        html += '<div class="regla" id="' + r.id + '">';
        html += '<strong>' + r.titulo + '</strong>';
        html += '<p>' + r.texto + '</p>';
        html += '</div>';
      });
      html += '</div>';
      var cont = d.getElementById('reglas');
      if (cont) cont.innerHTML = html;
      return html;
    }
  
/* ========================================== */
/* UI LOGIC */
/* ========================================== */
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
        if (!appState.archivos.length) { showMsg('Sube al menos un archivo antes de analizar.', true); return; }
        if (typeof fetch === 'undefined') { showMsg('Este navegador no permite llamadas a la IA.', true); return; }
        this.disabled = true;
        showMsg('Analizando con IA…', false);
        analizarConIA(appState.archivos, appState.activeTask, appState.modelosIA, fetch)
          .then(function (res) {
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
  
/* fin de corrector.js (core + ui + tools combinados) */
