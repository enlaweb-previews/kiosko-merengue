(function () {
  var CFG = window.KIOSKO_CONFIG || {};
  var SS_PIN = 'kiosko_admin_pin';
  var SS_CACHE = 'kiosko_admin_cache_v1';

  var st = {
    pin: '',
    pinInput: '',
    datos: null,
    tab: 'resumen',
    periodo: 'hoy',
    desde: '',
    hasta: '',
    mes: '',
    libDesde: '',
    libHasta: '',
    gastoCatFiltro: 'Todas',
    cuadreDia: null
  };

  function $(id) { return document.getElementById(id); }
  function cop(n) {
    var v = Math.round(Number(n || 0));
    return (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('es-CO');
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function fechaCorta(f) {
    var m = String(f || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[3] + '/' + m[2] + '/' + m[1] : String(f || '');
  }
  var MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function fechaLarga(f) {
    var m = String(f || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? Number(m[3]) + ' ' + MESES_C[Number(m[2]) - 1] + ' ' + m[1] : String(f || '');
  }
  function fechaHoraCorta(f) {
    var s = String(f || '');
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2}))?/);
    return m ? m[3] + '/' + m[2] + '/' + m[1] + (m[4] ? ' ' + m[4] : '') : s;
  }
  /** Concepto breve para el libro en celular. */
  function conceptoCorto(m) {
    var c = String(m.concepto || '');
    var v = c.match(/^Venta (Mesa \d+) \(([^)]+)\):\s*(.*)$/);
    if (v) {
      var items = v[3].split(' · ').map(function (x) { return x.replace(/\s*\[[^\]]*\]/g, '').trim(); }).filter(Boolean);
      var txt = items.slice(0, 2).join(', ') + (items.length > 2 ? ' +' + (items.length - 2) + ' más' : '');
      return v[1] + ' · ' + v[2].split(' ')[0] + (txt ? ' · ' + txt : '');
    }
    return c.length > 80 ? c.slice(0, 78) + '…' : c;
  }
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.remove('oculto');
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.add('oculto'); }, 2800);
  }
  function sumarDias(iso, delta) {
    var d = new Date(iso + 'T12:00:00-05:00');
    d.setDate(d.getDate() + delta);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function mesAnterior(ym) {
    var p = ym.split('-').map(Number);
    var y = p[0], m = p[1] - 1;
    if (m < 1) { m = 12; y--; }
    return y + '-' + ('0' + m).slice(-2);
  }

  /* ═══════════════ Exportador Excel (.xlsx) real sin dependencias ═══════════════ */
  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) {
      c ^= bytes[i];
      for (var k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1));
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function u16(v) { return [v & 255, (v >> 8) & 255]; }
  function u32(v) { return [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255]; }
  function buildZip(files) {
    var enc = new TextEncoder();
    var local = [], central = [], offset = 0;
    files.forEach(function (f) {
      var nameB = enc.encode(f.name);
      var dataB = enc.encode(f.content);
      var crc = crc32(dataB);
      var lh = [0x50,0x4b,0x03,0x04,20,0,0,0,0,0,0,0,0,0].concat(u32(crc), u32(dataB.length), u32(dataB.length), u16(nameB.length), [0,0]);
      local.push(new Uint8Array(lh), nameB, dataB);
      var ch = [0x50,0x4b,0x01,0x02,20,0,20,0,0,0,0,0,0,0,0,0].concat(u32(crc), u32(dataB.length), u32(dataB.length), u16(nameB.length), [0,0,0,0,0,0,0,0,0,0,0,0], u32(offset));
      central.push(new Uint8Array(ch), nameB);
      offset += lh.length + nameB.length + dataB.length;
    });
    var cSize = central.reduce(function (s, a) { return s + a.length; }, 0);
    var eocd = new Uint8Array([0x50,0x4b,0x05,0x06,0,0,0,0].concat(u16(files.length), u16(files.length), u32(cSize), u32(offset), [0,0]));
    var parts = local.concat(central, [eocd]);
    var total = parts.reduce(function (s, a) { return s + a.length; }, 0);
    var out = new Uint8Array(total), pos = 0;
    parts.forEach(function (p) { out.set(p, pos); pos += p.length; });
    return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function xmlEsc(s) {
    return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function colLetter(n) {
    var s = '';
    while (n > 0) { var r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }
  function descargarXlsx(filename, sheetName, rows) {
    var sheetXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
      rows.map(function (r, ri) {
        return '<row r="' + (ri + 1) + '">' + r.map(function (v, ci) {
          var ref = colLetter(ci + 1) + (ri + 1);
          if (typeof v === 'number' && !isNaN(v)) return '<c r="' + ref + '"><v>' + v + '</v></c>';
          return '<c r="' + ref + '" t="inlineStr"><is><t>' + xmlEsc(v) + '</t></is></c>';
        }).join('') + '</row>';
      }).join('') + '</sheetData></worksheet>';
    var blob = buildZip([
      { name: '[Content_Types].xml', content: '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>' },
      { name: '_rels/.rels', content: '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', content: '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + xmlEsc(sheetName.slice(0, 30)) + '" sheetId="1" r:id="rId1"/></sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', content: '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>' },
      { name: 'xl/worksheets/sheet1.xml', content: sheetXml }
    ]);
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* ═══════════════ API ═══════════════ */
  function apiPost(payload) {
    if (!CFG.API_URL) return Promise.reject(new Error('Sin API_URL'));
    return fetch(CFG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ pin: st.pin }, payload))
    }).then(function (r) { return r.json(); });
  }
  function apiGet(accion, params) {
    var qs = 'accion=' + encodeURIComponent(accion) + '&pin=' + encodeURIComponent(st.pin);
    if (params) Object.keys(params).forEach(function (k) { qs += '&' + encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); });
    return fetch(CFG.API_URL + '?' + qs, { cache: 'no-store' }).then(function (r) { return r.json(); });
  }

  /* ═══════════════ PIN ═══════════════ */
  function renderDots() {
    var sp = $('pin-dots').querySelectorAll('span');
    for (var i = 0; i < 4; i++) sp[i].classList.toggle('lleno', i < st.pinInput.length);
  }
  function intentarPin() {
    $('pin-err').textContent = 'Verificando...';
    st.pin = st.pinInput;
    cargarTodo(true).then(function (ok) {
      if (ok) {
        try { sessionStorage.setItem(SS_PIN, st.pin); } catch (e) {}
        $('vista-pin').classList.add('oculto');
        $('vista-app').classList.remove('oculto');
        $('pin-err').textContent = '';
      } else {
        st.pin = ''; st.pinInput = ''; renderDots();
        $('pin-err').textContent = 'PIN incorrecto';
      }
    });
  }
  $('teclado').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var k = b.getAttribute('data-k');
    $('pin-err').textContent = '';
    if (k === 'C') st.pinInput = '';
    else if (k === 'B') st.pinInput = st.pinInput.slice(0, -1);
    else if (st.pinInput.length < 4) st.pinInput += k;
    renderDots();
    if (st.pinInput.length === 4) intentarPin();
  });

  function cargarTodo(usarCache) {
    if (usarCache) {
      try {
        var c = JSON.parse(sessionStorage.getItem(SS_CACHE) || 'null');
        if (c && Date.now() - c.ts < 90000 && c.datos) {
          st.datos = c.datos;
          iniciarFechas();
          renderActual();
        }
      } catch (e) {}
    }
    return apiGet('adminDatos').then(function (d) {
      if (!d || !d.ok) return false;
      st.datos = d;
      try { sessionStorage.setItem(SS_CACHE, JSON.stringify({ ts: Date.now(), datos: d })); } catch (e) {}
      iniciarFechas();
      renderActual();
      return true;
    }).catch(function () { return false; });
  }

  function iniciarFechas() {
    var hoy = (st.datos && st.datos.hoy) || new Date().toISOString().slice(0, 10);
    if (!st.desde) { st.desde = sumarDias(hoy, -6); st.hasta = hoy; }
    if (!st.mes) st.mes = hoy.slice(0, 7);
    if (!$('f-desde').value) $('f-desde').value = st.desde;
    if (!$('f-hasta').value) $('f-hasta').value = st.hasta;
    if (!$('f-mes').value) $('f-mes').value = st.mes;
    if (!$('g-fecha').value) $('g-fecha').value = hoy;
    if (!$('t-fecha').value) $('t-fecha').value = hoy;
    if (!$('liq-desde').value) $('liq-desde').value = sumarDias(hoy, -14);
    if (!$('liq-hasta').value) $('liq-hasta').value = hoy;
    if (!$('c-fecha').value) $('c-fecha').value = hoy;
    if (!$('rep-mes').value) $('rep-mes').value = hoy.slice(0, 7);

    var cats = (st.datos && st.datos.categoriasGasto) || [];
    if (!$('g-cat').options.length) {
      $('g-cat').innerHTML = cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
      $('g-filtro-cat').innerHTML = '<option value="Todas">Todas las categorías</option>' +
        cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
    }
  }

  function renderActual() {
    if (!st.datos) return;
    if (st.tab === 'resumen') renderResumen();
    else if (st.tab === 'libro') renderLibro();
    else if (st.tab === 'gastos') renderGastos();
    else if (st.tab === 'turnos') renderTurnos();
    else if (st.tab === 'cuadre') cargarCuadreFecha($('c-fecha').value || st.datos.hoy);
    else if (st.tab === 'inventario') renderInventario();
    else if (st.tab === 'reporte') renderReporte();
    else if (st.tab === 'productos') renderProductos();
  }

  $('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('.tab'); if (!b) return;
    st.tab = b.getAttribute('data-tab');
    $('tabs').querySelectorAll('.tab').forEach(function (x) { x.classList.toggle('activo', x === b); });
    document.querySelectorAll('.panel-sec').forEach(function (s) { s.classList.toggle('oculto', s.id !== 'tab-' + st.tab); });
    renderActual();
  });

  /* ═══════════════ 1. RESUMEN ═══════════════ */
  function rangoActivo() {
    var hoy = st.datos.hoy;
    if (st.periodo === 'hoy') return { d: hoy, h: hoy, prevD: sumarDias(hoy, -1), prevH: sumarDias(hoy, -1), lbl: 'Hoy (' + hoy + ') vs Ayer' };
    if (st.periodo === 'ayer') {
      var ay = sumarDias(hoy, -1);
      return { d: ay, h: ay, prevD: sumarDias(hoy, -2), prevH: sumarDias(hoy, -2), lbl: 'Ayer (' + ay + ') vs Anteayer' };
    }
    if (st.periodo === '7d') return { d: sumarDias(hoy, -6), h: hoy, prevD: sumarDias(hoy, -13), prevH: sumarDias(hoy, -7), lbl: 'Últimos 7 días (' + sumarDias(hoy, -6) + ' a ' + hoy + ')' };
    if (st.periodo === 'mes') {
      var ym = $('f-mes').value || st.mes;
      var pm = mesAnterior(ym);
      return { d: ym + '-01', h: ym + '-31', prevD: pm + '-01', prevH: pm + '-31', lbl: 'Mes ' + ym + ' vs ' + pm };
    }
    var fd = $('f-desde').value || st.desde, fh = $('f-hasta').value || st.hasta;
    var dias = Math.max(1, Math.round((new Date(fh) - new Date(fd)) / 86400000) + 1);
    return { d: fd, h: fh, prevD: sumarDias(fd, -dias), prevH: sumarDias(fd, -1), lbl: 'Rango ' + fd + ' a ' + fh };
  }

  function renderResumen() {
    var r = rangoActivo();
    $('resumen-rango-lbl').textContent = r.lbl;
    var vAct = st.datos.ventas.filter(function (v) { return v.estado === 'ACTIVA' && v.fecha >= r.d && v.fecha <= r.h; });
    var vPrev = st.datos.ventas.filter(function (v) { return v.estado === 'ACTIVA' && v.fecha >= r.prevD && v.fecha <= r.prevH; });
    var gAct = st.datos.gastos.filter(function (g) { return g.estado === 'ACTIVO' && g.fecha >= r.d && g.fecha <= r.h; });
    var gPrev = st.datos.gastos.filter(function (g) { return g.estado === 'ACTIVO' && g.fecha >= r.prevD && g.fecha <= r.prevH; });

    var totV = vAct.reduce(function (s, v) { return s + v.total; }, 0);
    var totVP = vPrev.reduce(function (s, v) { return s + v.total; }, 0);
    var totG = gAct.reduce(function (s, g) { return s + g.monto; }, 0);
    var totGP = gPrev.reduce(function (s, g) { return s + g.monto; }, 0);
    var totEf = vAct.reduce(function (s, v) { return s + v.efectivo; }, 0);
    var totNq = vAct.reduce(function (s, v) { return s + v.nequiLlave; }, 0);
    var neto = totV - totG;

    $('kpis-resumen').innerHTML =
      '<div class="kpi verde"><div class="kl">Ventas</div><div class="kv">' + cop(totV) + '</div><div class="ks">' + vAct.length + ' venta(s)</div></div>' +
      '<div class="kpi naranja"><div class="kl">Gastos</div><div class="kv">' + cop(totG) + '</div><div class="ks">' + gAct.length + ' gasto(s)</div></div>' +
      '<div class="kpi ' + (neto >= 0 ? 'verde' : 'rojo') + '"><div class="kl">Saldo periodo</div><div class="kv">' + cop(neto) + '</div><div class="ks">Ventas − Gastos</div></div>' +
      '<div class="kpi"><div class="kl">Nequi / Llave</div><div class="kv">' + cop(totNq) + '</div><div class="ks">Efectivo: ' + cop(totEf) + '</div></div>';

    var pctV = totVP > 0 ? Math.round(((totV - totVP) / totVP) * 100) : null;
    var pctG = totGP > 0 ? Math.round(((totG - totGP) / totGP) * 100) : null;
    $('comp-resumen').innerHTML = '<strong>Comparativo vs periodo anterior (' + r.prevD + ' a ' + r.prevH + '):</strong> ' +
      'Ventas anteriores ' + cop(totVP) + (pctV !== null ? ' (<span class="' + (pctV >= 0 ? 'delta-up' : 'delta-dn') + '">' + (pctV >= 0 ? '+' : '') + pctV + '%</span>)' : '') +
      ' · Gastos anteriores ' + cop(totGP) + (pctG !== null ? ' (' + (pctG >= 0 ? '+' : '') + pctG + '%)' : '');

    // Medios de pago
    var pctNq = totV > 0 ? Math.round((totNq / totV) * 100) : 0;
    var pctEf = totV > 0 ? (100 - pctNq) : 0;
    $('desglose-medios').innerHTML =
      '<div class="tot-line"><span>Nequi / Llave (' + pctNq + '%)</span><strong>' + cop(totNq) + '</strong></div>' +
      '<div class="tot-line" style="margin-top:6px;"><span>Efectivo (' + pctEf + '%)</span><strong>' + cop(totEf) + '</strong></div>';

    // Top productos
    var mapaP = {};
    vAct.forEach(function (v) {
      (v.items || []).forEach(function (it) {
        var k = it.nombre + (it.presentacion ? ' (' + it.presentacion + ')' : '');
        if (!mapaP[k]) mapaP[k] = { cant: 0, total: 0 };
        mapaP[k].cant += Number(it.cantidad || 1);
        mapaP[k].total += Number(it.subtotal || 0);
      });
    });
    var topP = Object.keys(mapaP).map(function (k) { return { nom: k, cant: mapaP[k].cant, total: mapaP[k].total }; })
      .sort(function (a, b) { return b.total - a.total; }).slice(0, 6);
    $('desglose-prods').innerHTML = topP.length
      ? topP.map(function (p) { return '<div style="display:flex;justify-content:space-between;font-size:0.85rem;margin-bottom:5px;"><span>' + p.cant + 'x ' + esc(p.nom) + '</span><strong>' + cop(p.total) + '</strong></div>'; }).join('')
      : '<div class="muted">Sin ventas en este periodo.</div>';

    // Tabla ventas (incluye anuladas para transparencia)
    var todasV = st.datos.ventas.filter(function (v) { return v.fecha >= r.d && v.fecha <= r.h; }).slice().reverse();
    $('tabla-ventas').innerHTML = '<thead><tr><th>Fecha</th><th>Mesa / Mesero</th><th>Detalle</th><th>Pago</th><th class="num">Total</th><th>Acción</th></tr></thead><tbody>' +
      (todasV.length ? todasV.map(function (v) {
        var an = v.estado === 'ANULADA';
        return '<tr class="' + (an ? 'anulada' : '') + '">' +
          '<td>' + esc(v.fecha) + '<br><small class="muted">' + esc(v.hora) + '</small></td>' +
          '<td><strong>' + esc(v.mesa) + '</strong><br><small>' + esc(v.mesero) + '</small></td>' +
          '<td>' + esc(v.resumen) + (v.origen === 'EJEMPLO' ? ' <span class="tag tag-ej">EJEMPLO</span>' : '') +
            (an ? '<br><small style="color:#c62828;">Anulada: ' + esc(v.motivoAnulacion) + '</small>' : '') + '</td>' +
          '<td>' + esc(v.medioPago) + '</td>' +
          '<td class="num"><strong>' + cop(v.total) + '</strong></td>' +
          '<td>' + (an ? '<span class="tag tag-bad">Anulada</span>' : '<button type="button" class="btn-peligro btn-xs" data-anular-v="' + esc(v.id) + '">Anular</button>') + '</td>' +
        '</tr>';
      }).join('') : '<tr><td colspan="6" class="muted">No hay ventas en este rango.</td></tr>') + '</tbody>';

    $('tabla-ventas').querySelectorAll('[data-anular-v]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-anular-v');
        var motivo = prompt('Motivo de anulación de la venta (se revertirá el inventario y saldrá del Libro):', 'Error en registro');
        if (motivo === null) return;
        apiPost({ accion: 'anularVenta', ventaId: id, motivo: motivo }).then(function (res) {
          if (res && res.ok) { toast('Venta anulada e inventario revertido'); cargarTodo(false); }
          else toast((res && res.error) || 'Error');
        });
      });
    });
  }

  document.querySelectorAll('.fbtn').forEach(function (b) {
    b.addEventListener('click', function () {
      st.periodo = b.getAttribute('data-per');
      document.querySelectorAll('.fbtn').forEach(function (x) { x.classList.toggle('activo', x === b); });
      $('filtro-rango').classList.toggle('oculto', st.periodo !== 'rango');
      $('filtro-mes').classList.toggle('oculto', st.periodo !== 'mes');
      renderResumen();
    });
  });
  $('btn-aplicar-rango').addEventListener('click', renderResumen);
  $('f-mes').addEventListener('change', renderResumen);

  /* ═══════════════ 2. LIBRO 3 COLUMNAS ═══════════════ */
  function libroFiltrado() {
    var arr = (st.datos && st.datos.libro) || [];
    return arr.filter(function (m) {
      if (st.libDesde && m.fecha < st.libDesde) return false;
      if (st.libHasta && m.fecha > st.libHasta) return false;
      return true;
    });
  }

  function renderLibro() {
    var rows = libroFiltrado();
    var totE = 0, totS = 0, saldoFin = 0;
    rows.forEach(function (m) {
      if (m.estado !== 'ANULADO') { totE += m.entradas; totS += m.salidas; }
      saldoFin = m.saldo;
    });
    $('libro-kpis').innerHTML =
      '<div class="kpi verde"><div class="kl">Entradas</div><div class="kv">' + cop(totE) + '</div></div>' +
      '<div class="kpi naranja"><div class="kl">Salidas</div><div class="kv">' + cop(totS) + '</div></div>' +
      '<div class="kpi ' + (totE - totS >= 0 ? 'verde' : 'rojo') + '"><div class="kl">Neto filtrado</div><div class="kv">' + cop(totE - totS) + '</div></div>' +
      '<div class="kpi"><div class="kl">Saldo acumulado</div><div class="kv">' + cop(saldoFin) + '</div></div>';

    var rev = rows.slice().reverse();
    $('tabla-libro').innerHTML = rev.length ? rev.map(function (m) {
        var an = m.estado === 'ANULADO';
        var esEntrada = Number(m.entradas) > 0;
        return '<div class="mov ' + (an ? 'anulada' : '') + '">' +
          '<div class="mov-top"><span class="mov-fecha">' + esc(fechaCorta(m.fecha)) + '</span>' +
            '<span class="mov-tipo ' + (esEntrada ? 'ent' : 'sal') + '">' + (esEntrada ? 'Entrada' : 'Salida') + '</span>' +
            (m.medioPago ? '<span class="mov-medio">' + esc(m.medioPago) + '</span>' : '') +
            (an ? '<span class="mov-tipo anu">Anulado</span>' : '') + '</div>' +
          '<div class="mov-concepto">' + esc(conceptoCorto(m)) + '</div>' +
          '<div class="mov-cols">' +
            '<div><span>Entradas</span><strong class="c-ent">' + (m.entradas ? cop(m.entradas) : '—') + '</strong></div>' +
            '<div><span>Salidas</span><strong class="c-sal">' + (m.salidas ? cop(m.salidas) : '—') + '</strong></div>' +
            '<div><span>Saldo</span><strong>' + cop(m.saldo) + '</strong></div>' +
          '</div></div>';
      }).join('') : '<p class="muted">Sin movimientos.</p>';
  }

  $('btn-lib-filtrar').addEventListener('click', function () {
    st.libDesde = $('lib-desde').value; st.libHasta = $('lib-hasta').value; renderLibro();
  });
  $('btn-lib-todos').addEventListener('click', function () {
    st.libDesde = ''; st.libHasta = ''; $('lib-desde').value = ''; $('lib-hasta').value = ''; renderLibro();
  });
  $('btn-xlsx-libro').addEventListener('click', function () {
    var rows = libroFiltrado();
    var data = [['Fecha', 'Concepto', 'Categoría', 'Medio de pago', 'Entradas', 'Salidas', 'Saldo acumulado', 'Estado', 'Origen']];
    rows.forEach(function (m) {
      data.push([m.fecha, m.concepto, m.categoria, m.medioPago, m.entradas, m.salidas, m.saldo, m.estado, m.origen]);
    });
    descargarXlsx('Libro_3_Columnas_El_Kiosko_' + st.datos.hoy + '.xlsx', 'Libro 3 Columnas', data);
    toast('Excel del Libro descargado');
  });
  $('btn-entrada-manual').addEventListener('click', function () {
    abrirModal('Registrar entrada manual al Libro',
      '<form id="f-ent-man" class="form-grid">' +
        '<div><label>Fecha</label><input id="em-fecha" type="date" class="campo" value="' + esc(st.datos.hoy) + '" required></div>' +
        '<div><label>Medio</label><select id="em-medio" class="campo"><option>Efectivo</option><option>Nequi/Llave</option></select></div>' +
        '<div class="span-2"><label>Concepto</label><input id="em-conc" type="text" class="campo" placeholder="Ej: Aporte de caja, devolución proveedor..." required></div>' +
        '<div class="span-2"><label>Monto ($ COP)</label><input id="em-monto" type="number" min="100" step="100" class="campo" required></div>' +
        '<div class="span-2"><button type="submit" class="btn-primario btn-full">Guardar entrada</button></div>' +
      '</form>', function () {
        $('f-ent-man').addEventListener('submit', function (ev) {
          ev.preventDefault();
          apiPost({
            accion: 'registrarEntradaManual',
            fecha: $('em-fecha').value, medioPago: $('em-medio').value,
            concepto: $('em-conc').value, monto: Number($('em-monto').value)
          }).then(function (r) {
            if (r && r.ok) { cerrarModal(); toast('Entrada registrada en el Libro'); cargarTodo(false); }
            else toast((r && r.error) || 'Error');
          });
        });
      });
  });

  /* ═══════════════ 3. GASTOS ═══════════════ */
  function renderGastos() {
    var cat = $('g-filtro-cat').value || 'Todas';
    var lista = st.datos.gastos.filter(function (g) { return cat === 'Todas' || g.categoria === cat; }).slice().reverse();
    $('tabla-gastos').innerHTML = '<thead><tr><th>Fecha</th><th>Categoría</th><th>Concepto</th><th>Medio</th><th class="num">Monto</th><th>Acción</th></tr></thead><tbody>' +
      (lista.length ? lista.map(function (g) {
        var an = g.estado === 'ANULADO';
        return '<tr class="' + (an ? 'anulada' : '') + '">' +
          '<td>' + esc(g.fecha) + '</td>' +
          '<td><span class="tag tag-pend">' + esc(g.categoria) + '</span></td>' +
          '<td>' + esc(g.concepto) + (g.proveedor ? '<br><small class="muted">' + esc(g.proveedor) + '</small>' : '') + '</td>' +
          '<td>' + esc(g.medioPago) + '</td>' +
          '<td class="num"><strong>' + cop(g.monto) + '</strong></td>' +
          '<td>' + (an ? '<span class="tag tag-bad">Anulado</span>' : '<button type="button" class="btn-peligro btn-xs" data-anular-g="' + esc(g.id) + '">Anular</button>') + '</td>' +
        '</tr>';
      }).join('') : '<tr><td colspan="6" class="muted">No hay gastos registrados.</td></tr>') + '</tbody>';

    $('tabla-gastos').querySelectorAll('[data-anular-g]').forEach(function (b) {
      b.addEventListener('click', function () {
        var motivo = prompt('Motivo de anulación del gasto:', 'Registro duplicado');
        if (motivo === null) return;
        apiPost({ accion: 'anularGasto', gastoId: b.getAttribute('data-anular-g'), motivo: motivo }).then(function (r) {
          if (r && r.ok) { toast('Gasto anulado'); cargarTodo(false); }
          else toast((r && r.error) || 'Error');
        });
      });
    });
  }
  $('g-filtro-cat').addEventListener('change', renderGastos);
  $('form-gasto').addEventListener('submit', function (e) {
    e.preventDefault();
    apiPost({
      accion: 'registrarGasto',
      fecha: $('g-fecha').value, categoria: $('g-cat').value, concepto: $('g-concepto').value,
      proveedor: $('g-prov').value, monto: Number($('g-monto').value), medioPago: $('g-medio').value
    }).then(function (r) {
      if (r && r.ok) {
        $('g-concepto').value = ''; $('g-prov').value = ''; $('g-monto').value = '';
        toast('Gasto guardado y agregado al Libro');
        cargarTodo(false);
      } else toast((r && r.error) || 'Error');
    });
  });

  /* ═══════════════ 4. TURNOS Y PERSONAL ═══════════════ */
  function renderTurnos() {
    var pers = st.datos.personal || [];
    $('lista-personal').innerHTML = pers.map(function (p) {
      return '<div class="mini-card">' +
        '<div class="mini-info"><strong>' + esc(p.nombre) + '</strong><small>' + esc(p.rol) + ' · Tarifa: ' + cop(p.tarifaTurno) + '/turno</small></div>' +
        '<button type="button" class="btn-mini-claro" data-edit-per="' + esc(p.id) + '">Editar tarifa</button>' +
      '</div>';
    }).join('');
    $('lista-personal').querySelectorAll('[data-edit-per]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = pers.find(function (x) { return x.id === b.getAttribute('data-edit-per'); });
        if (p) abrirModalPersonal(p);
      });
    });

    var optsP = pers.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.nombre) + ' (' + cop(p.tarifaTurno) + ')</option>'; }).join('');
    $('t-persona').innerHTML = optsP;
    $('liq-persona').innerHTML = '<option value="">Todo el personal</option>' + optsP;
    if (pers.length && !$('t-tarifa').value) $('t-tarifa').value = pers[0].tarifaTurno;

    var turnos = (st.datos.turnos || []).slice().reverse();
    $('tabla-turnos').innerHTML = '<thead><tr><th>Fecha</th><th>Persona</th><th class="num">Horas</th><th class="num">Total</th><th>Estado</th><th>Nota</th></tr></thead><tbody>' +
      (turnos.length ? turnos.map(function (t) {
        return '<tr><td>' + esc(t.fecha) + '</td><td><strong>' + esc(t.nombre) + '</strong></td>' +
          '<td class="num">' + t.horas + ' h</td><td class="num"><strong>' + cop(t.total) + '</strong></td>' +
          '<td><span class="tag ' + (t.estado === 'PAGADO' ? 'tag-ok' : 'tag-pend') + '">' + esc(t.estado) + '</span>' +
          (t.fechaPago ? '<br><small class="muted">' + esc(t.fechaPago) + '</small>' : '') + '</td>' +
          '<td>' + esc(t.nota) + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="muted">Sin turnos registrados.</td></tr>') + '</tbody>';
  }
  $('t-persona').addEventListener('change', function () {
    var p = (st.datos.personal || []).find(function (x) { return x.id === $('t-persona').value; });
    if (p) $('t-tarifa').value = p.tarifaTurno;
  });
  $('btn-nuevo-personal').addEventListener('click', function () { abrirModalPersonal(null); });
  function abrirModalPersonal(p) {
    abrirModal(p ? 'Editar persona / tarifa' : 'Nueva persona',
      '<form id="f-per" class="form-grid">' +
        '<div class="span-2"><label>Nombre</label><input id="mp-nom" class="campo" value="' + esc(p ? p.nombre : '') + '" required></div>' +
        '<div><label>Rol</label><input id="mp-rol" class="campo" value="' + esc(p ? p.rol : 'Mesero / Ayudante') + '"></div>' +
        '<div><label>Tarifa por turno ($)</label><input id="mp-tar" type="number" min="0" step="1000" class="campo" value="' + (p ? p.tarifaTurno : 50000) + '" required></div>' +
        '<div class="span-2"><button type="submit" class="btn-primario btn-full">Guardar</button></div>' +
      '</form>', function () {
        $('f-per').addEventListener('submit', function (ev) {
          ev.preventDefault();
          apiPost({
            accion: 'guardarPersonal', id: p ? p.id : '',
            nombre: $('mp-nom').value, rol: $('mp-rol').value, tarifaTurno: Number($('mp-tar').value)
          }).then(function (r) {
            if (r && r.ok) { cerrarModal(); toast('Personal actualizado'); cargarTodo(false); }
            else toast((r && r.error) || 'Error');
          });
        });
      });
  }
  $('form-turno').addEventListener('submit', function (e) {
    e.preventDefault();
    apiPost({
      accion: 'registrarTurno', fecha: $('t-fecha').value, personalId: $('t-persona').value,
      horas: Number($('t-horas').value), tarifa: Number($('t-tarifa').value), nota: $('t-nota').value
    }).then(function (r) {
      if (r && r.ok) { $('t-nota').value = ''; toast('Turno registrado (pendiente de pago)'); cargarTodo(false); }
      else toast((r && r.error) || 'Error');
    });
  });
  $('form-liquidar').addEventListener('submit', function (e) {
    e.preventDefault();
    apiPost({
      accion: 'liquidarTurnos', desde: $('liq-desde').value, hasta: $('liq-hasta').value,
      personalId: $('liq-persona').value, medioPago: $('liq-medio').value
    }).then(function (r) {
      if (r && r.ok) { toast('Liquidados ' + r.turnosPagados + ' turno(s) por ' + cop(r.totalPagado) + ' · Pasó al Libro'); cargarTodo(false); }
      else toast((r && r.error) || 'No hay turnos pendientes');
    });
  });

  /* ═══════════════ 5. CUADRE DE CAJA POR FECHA ═══════════════ */
  function cargarCuadreFecha(fecha) {
    $('c-fecha').value = fecha;
    apiGet('cuadrePorFecha', { fecha: fecha }).then(function (d) {
      if (!d || !d.ok) return;
      st.cuadreDia = d;
      $('cuadre-resumen-dia').innerHTML =
        '<div class="kpi"><div class="kl">Ventas Efectivo</div><div class="kv">' + cop(d.ventasEfectivo) + '</div><div class="ks">' + d.numVentas + ' venta(s) día</div></div>' +
        '<div class="kpi naranja"><div class="kl">Gastos Efectivo</div><div class="kv">' + cop(d.gastosEfectivo) + '</div><div class="ks">Salidas en caja</div></div>' +
        '<div class="kpi verde"><div class="kl">Ventas Nequi / Llave</div><div class="kv">' + cop(d.ventasNequi) + '</div><div class="ks">Digital esperado</div></div>' +
        '<div class="kpi"><div class="kl">Gastos Nequi / Llave</div><div class="kv">' + cop(d.gastosNequi) + '</div><div class="ks">Informativo</div></div>';

      if (d.guardado) {
        $('c-base').value = d.guardado.baseInicial;
        $('c-ef-contado').value = d.guardado.efectivoContado;
        $('c-nq-verif').value = d.guardado.nequiVerificado;
        $('c-obs').value = d.guardado.observacion;
        $('c-quien').value = d.guardado.registradoPor || 'Administración';
        $('cuadre-estado-guardado').classList.remove('oculto');
        $('cuadre-estado-guardado').innerHTML = '<strong>Cuadre guardado el ' + esc(fechaHoraCorta(d.guardado.fechaRegistro)) + '</strong> por ' + esc(d.guardado.registradoPor) + '. Puedes actualizarlo si es necesario.';
      } else {
        var base = Number($('c-base').value || 100000);
        $('c-ef-contado').value = base + d.ventasEfectivo - d.gastosEfectivo;
        $('c-nq-verif').value = d.ventasNequi;
        $('c-obs').value = '';
        $('cuadre-estado-guardado').classList.add('oculto');
      }
      actualizarDiffsCuadre();
      renderHistorialCuadres();
    });
  }

  function actualizarDiffsCuadre() {
    var d = st.cuadreDia; if (!d) return;
    var base = Number($('c-base').value || 0);
    var efEsp = base + d.ventasEfectivo - d.gastosEfectivo;
    var efCont = Number($('c-ef-contado').value || 0);
    var diffEf = efCont - efEsp;
    var nqEsp = d.ventasNequi;
    var nqVer = Number($('c-nq-verif').value || 0);
    var diffNq = nqVer - nqEsp;

    var lblEf = diffEf === 0 ? 'Cuadra exacto ($0)' : (diffEf > 0 ? 'Sobrante: +' + cop(diffEf) : 'Faltante: ' + cop(diffEf));
    var lblNq = diffNq === 0 ? 'Cuadra exacto ($0)' : (diffNq > 0 ? 'Sobrante: +' + cop(diffNq) : 'Faltante: ' + cop(diffNq));
    $('cuadre-diffs').innerHTML =
      '<div class="diff-item ' + (diffEf === 0 ? 'diff-ok' : 'diff-err') + '"><strong>Efectivo esperado: ' + cop(efEsp) + '</strong><br>' + lblEf + '</div>' +
      '<div class="diff-item ' + (diffNq === 0 ? 'diff-ok' : 'diff-err') + '"><strong>Nequi / Llave esperado: ' + cop(nqEsp) + '</strong><br>' + lblNq + '</div>';
  }

  function renderHistorialCuadres() {
    var cs = (st.datos.cuadres || []).slice().sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    $('tabla-cuadres').innerHTML = cs.length ? cs.map(function (c) {
        var dEf = Number(c.diferenciaEfectivo || 0), dNq = Number(c.diferenciaNequi || 0);
        var ok = dEf === 0 && dNq === 0;
        return '<div class="cuadre-hist">' +
          '<div class="ch-top"><strong class="ch-fecha">' + esc(fechaLarga(c.fecha)) + '</strong>' +
            '<span class="tag ' + (ok ? 'tag-ok' : 'tag-bad') + '">' + (ok ? 'Cuadrado' : 'Con diferencia') + '</span>' +
            '<button type="button" class="btn-mini-claro" data-ver-cuadre="' + esc(c.fecha) + '">Ver</button></div>' +
          '<div class="mov-cols">' +
            '<div><span>Base</span><strong>' + cop(c.baseInicial) + '</strong></div>' +
            '<div><span>Dif. efectivo</span><strong class="' + (dEf === 0 ? 'c-ent' : 'c-sal') + '">' + cop(dEf) + '</strong></div>' +
            '<div><span>Dif. Nequi</span><strong class="' + (dNq === 0 ? 'c-ent' : 'c-sal') + '">' + cop(dNq) + '</strong></div>' +
          '</div>' +
          '<div class="ch-pie muted">Registró: ' + esc(c.registradoPor || 'Administración') + (c.fechaRegistro ? ' · ' + esc(fechaHoraCorta(c.fechaRegistro)) : '') + '</div>' +
        '</div>';
      }).join('') : '<p class="muted">Sin cuadres guardados aún.</p>';
    $('tabla-cuadres').querySelectorAll('[data-ver-cuadre]').forEach(function (b) {
      b.addEventListener('click', function () { cargarCuadreFecha(b.getAttribute('data-ver-cuadre')); });
    });
  }

  $('c-fecha').addEventListener('change', function () { cargarCuadreFecha($('c-fecha').value); });
  ['c-base', 'c-ef-contado', 'c-nq-verif'].forEach(function (id) { $(id).addEventListener('input', actualizarDiffsCuadre); });
  $('btn-guardar-cuadre').addEventListener('click', function () {
    apiPost({
      accion: 'guardarCuadre',
      fecha: $('c-fecha').value, baseInicial: Number($('c-base').value || 0),
      efectivoContado: Number($('c-ef-contado').value || 0), nequiVerificado: Number($('c-nq-verif').value || 0),
      observacion: $('c-obs').value, registradoPor: $('c-quien').value
    }).then(function (r) {
      if (r && r.ok) { toast('Cuadre de caja guardado para ' + $('c-fecha').value); cargarTodo(false); }
      else toast((r && r.error) || 'Error');
    });
  });

  /* ═══════════════ 6. INVENTARIO ═══════════════ */
  function renderInventario() {
    var inv = st.datos.inventario || [];
    var bajos = inv.filter(function (i) { return i.stockActual <= i.stockMinimo; });
    if (bajos.length) {
      $('alerta-stock').classList.remove('oculto');
      $('alerta-stock').innerHTML = '<strong>Alerta de bajo stock (' + bajos.length + '):</strong> ' +
        bajos.map(function (b) { return esc(b.nombre) + ' (' + b.stockActual + ' ' + esc(b.unidad) + ')'; }).join(' · ');
    } else {
      $('alerta-stock').classList.add('oculto');
    }

    $('tabla-inventario').innerHTML = '<thead><tr><th>Insumo</th><th class="num">Stock</th><th class="num">Mínimo</th><th>Estado</th><th></th></tr></thead><tbody>' +
      inv.map(function (i) {
        var bajo = i.stockActual <= i.stockMinimo;
        return '<tr><td><strong>' + esc(i.nombre) + '</strong><br><small class="muted">' + esc(i.categoria) + '</small></td>' +
          '<td class="num"><strong>' + i.stockActual + '</strong> ' + esc(i.unidad) + '</td>' +
          '<td class="num">' + i.stockMinimo + '</td>' +
          '<td><span class="tag ' + (bajo ? 'tag-bad' : 'tag-ok') + '">' + (bajo ? 'Bajo stock' : 'OK') + '</span></td>' +
          '<td><button type="button" class="btn-mini-claro" data-edit-inv="' + esc(i.id) + '">Ajustar</button></td></tr>';
      }).join('') + '</tbody>';

    $('tabla-inventario').querySelectorAll('[data-edit-inv]').forEach(function (b) {
      b.addEventListener('click', function () {
        var item = inv.find(function (x) { return x.id === b.getAttribute('data-edit-inv'); });
        if (!item) return;
        abrirModal('Ajustar insumo: ' + item.nombre,
          '<form id="f-inv" class="form-grid">' +
            '<div><label>Stock actual (' + esc(item.unidad) + ')</label><input id="mi-st" type="number" step="0.5" class="campo" value="' + item.stockActual + '" required></div>' +
            '<div><label>Stock mínimo alerta</label><input id="mi-min" type="number" min="0" step="1" class="campo" value="' + item.stockMinimo + '" required></div>' +
            '<div class="span-2"><button type="submit" class="btn-primario btn-full">Guardar ajuste</button></div>' +
          '</form>', function () {
            $('f-inv').addEventListener('submit', function (ev) {
              ev.preventDefault();
              apiPost({
                accion: 'guardarInsumo', id: item.id, nombre: item.nombre, unidad: item.unidad,
                stockActual: Number($('mi-st').value), stockMinimo: Number($('mi-min').value),
                costoUnitario: item.costoUnitario, categoria: item.categoria
              }).then(function (r) {
                if (r && r.ok) { cerrarModal(); toast('Inventario actualizado'); cargarTodo(false); }
                else toast((r && r.error) || 'Error');
              });
            });
          });
      });
    });
  }

  $('btn-compra-inv').addEventListener('click', function () {
    var opts = (st.datos.inventario || []).map(function (i) {
      return '<option value="' + esc(i.id) + '">' + esc(i.nombre) + ' (actual: ' + i.stockActual + ')</option>';
    }).join('');
    abrirModal('Registrar compra de insumos',
      '<form id="f-comp" class="form-grid">' +
        '<div class="span-2"><label>Insumo</label><select id="ci-id" class="campo">' + opts + '</select></div>' +
        '<div><label>Cantidad comprada</label><input id="ci-cant" type="number" min="1" step="1" class="campo" required></div>' +
        '<div><label>Costo total ($ COP)</label><input id="ci-monto" type="number" min="0" step="500" class="campo" required></div>' +
        '<div><label>Proveedor</label><input id="ci-prov" class="campo" placeholder="Ej: Plaza de Mercado"></div>' +
        '<div><label>Medio de pago</label><select id="ci-medio" class="campo"><option>Efectivo</option><option>Nequi/Llave</option></select></div>' +
        '<div class="span-2"><label style="display:flex;align-items:center;gap:8px;"><input id="ci-gasto" type="checkbox" checked> Registrar también como gasto («Compra de insumos») en el Libro</label></div>' +
        '<div class="span-2"><button type="submit" class="btn-naranja btn-full">Guardar compra</button></div>' +
      '</form>', function () {
        $('f-comp').addEventListener('submit', function (ev) {
          ev.preventDefault();
          apiPost({
            accion: 'registrarCompraInventario', insumoId: $('ci-id').value,
            cantidad: Number($('ci-cant').value), monto: Number($('ci-monto').value),
            proveedor: $('ci-prov').value, medioPago: $('ci-medio').value,
            registrarComoGasto: $('ci-gasto').checked
          }).then(function (r) {
            if (r && r.ok) { cerrarModal(); toast('Compra registrada en inventario'); cargarTodo(false); }
            else toast((r && r.error) || 'Error');
          });
        });
      });
  });

  /* ═══════════════ 7. COSTOS Y REPORTE MENSUAL ═══════════════ */
  function calcMes(ym) {
    var vM = st.datos.ventas.filter(function (v) { return v.estado === 'ACTIVA' && v.fecha.slice(0, 7) === ym; });
    var gM = st.datos.gastos.filter(function (g) { return g.estado === 'ACTIVO' && g.fecha.slice(0, 7) === ym; });
    var ventas = vM.reduce(function (s, v) { return s + v.total; }, 0);
    var cogs = vM.reduce(function (s, v) { return s + v.costoTotal; }, 0);
    var gastosTotal = gM.reduce(function (s, g) { return s + g.monto; }, 0);
    var comprasInsumos = gM.filter(function (g) { return g.categoria === 'Compra de insumos'; }).reduce(function (s, g) { return s + g.monto; }, 0);
    var gastosOp = gastosTotal - comprasInsumos;
    var flujoCaja = ventas - gastosTotal;
    var utilidadEcon = ventas - cogs - gastosOp;
    return { ym: ym, numVentas: vM.length, ventas: ventas, cogs: cogs, gastosTotal: gastosTotal, comprasInsumos: comprasInsumos, gastosOp: gastosOp, flujoCaja: flujoCaja, utilidadEcon: utilidadEcon };
  }

  function renderReporte() {
    var ym = $('rep-mes').value || st.datos.hoy.slice(0, 7);
    var act = calcMes(ym);
    var prev = calcMes(mesAnterior(ym));

    $('reporte-kpis').innerHTML =
      '<div class="kpi verde"><div class="kl">Ventas ' + ym + '</div><div class="kv">' + cop(act.ventas) + '</div><div class="ks">' + act.numVentas + ' ventas</div></div>' +
      '<div class="kpi"><div class="kl">Costo de lo vendido</div><div class="kv">' + cop(act.cogs) + '</div><div class="ks">Margen bruto: ' + cop(act.ventas - act.cogs) + '</div></div>' +
      '<div class="kpi naranja"><div class="kl">Gastos operativos</div><div class="kv">' + cop(act.gastosOp) + '</div><div class="ks">Compras insumos: ' + cop(act.comprasInsumos) + '</div></div>' +
      '<div class="kpi ' + (act.utilidadEcon >= 0 ? 'verde' : 'rojo') + '"><div class="kl">Utilidad estimada</div><div class="kv">' + cop(act.utilidadEcon) + '</div><div class="ks">Flujo caja: ' + cop(act.flujoCaja) + '</div></div>';

    var dV = prev.ventas > 0 ? Math.round(((act.ventas - prev.ventas) / prev.ventas) * 100) : null;
    $('reporte-comparativo').innerHTML = '<strong>Comparativo vs mes anterior (' + prev.ym + '):</strong> ' +
      'Ventas ' + cop(prev.ventas) + (dV !== null ? ' (<span class="' + (dV >= 0 ? 'delta-up' : 'delta-dn') + '">' + (dV >= 0 ? '+' : '') + dV + '%</span>)' : '') +
      ' · Utilidad estimada mes anterior: <strong>' + cop(prev.utilidadEcon) + '</strong> · Flujo caja anterior: ' + cop(prev.flujoCaja);

    // Tabla costos editables
    $('tabla-costos').innerHTML = '<thead><tr><th>Producto</th><th class="num">Precio</th><th class="num">Costo unit.</th><th class="num">Margen</th><th></th></tr></thead><tbody>' +
      st.datos.productos.map(function (p) {
        var m = p.precio - p.costo;
        var mp = p.precio > 0 ? Math.round((m / p.precio) * 100) : 0;
        return '<tr><td><strong>' + esc(p.nombre) + '</strong><br><small class="muted">' + esc(p.categoria) + '</small></td>' +
          '<td class="num">' + cop(p.precio) + '</td>' +
          '<td class="num"><input type="number" min="0" step="100" class="campo" style="width:92px;padding:4px 6px;text-align:right;" data-costo-inp="' + esc(p.id) + '" value="' + p.costo + '"></td>' +
          '<td class="num"><strong>' + cop(m) + '</strong> <small class="muted">(' + mp + '%)</small></td>' +
          '<td><button type="button" class="btn-mini-claro" data-save-costo="' + esc(p.id) + '">Guardar</button></td></tr>';
      }).join('') + '</tbody>';

    $('tabla-costos').querySelectorAll('[data-save-costo]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-save-costo');
        var inp = $('tabla-costos').querySelector('[data-costo-inp="' + id + '"]');
        apiPost({ accion: 'guardarCostoProducto', id: id, costo: Number(inp.value || 0) }).then(function (r) {
          if (r && r.ok) { toast('Costo actualizado'); cargarTodo(false); }
          else toast((r && r.error) || 'Error');
        });
      });
    });
  }

  $('rep-mes').addEventListener('change', renderReporte);
  $('btn-print-reporte').addEventListener('click', function () { window.print(); });
  $('btn-xlsx-reporte').addEventListener('click', function () {
    var ym = $('rep-mes').value || st.datos.hoy.slice(0, 7);
    var act = calcMes(ym);
    var prev = calcMes(mesAnterior(ym));
    var data = [
      ['Reporte Mensual - El Kiosko Sabor a Merengue', ym, 'Mes anterior (' + prev.ym + ')'],
      ['Ventas totales', act.ventas, prev.ventas],
      ['Costo de lo vendido (COGS)', act.cogs, prev.cogs],
      ['Gastos operativos (sin compras de insumos)', act.gastosOp, prev.gastosOp],
      ['Utilidad económica estimada (Ventas - COGS - Gastos Op.)', act.utilidadEcon, prev.utilidadEcon],
      ['Compras de insumos (flujo de caja)', act.comprasInsumos, prev.comprasInsumos],
      ['Total salidas de caja (Gastos totales)', act.gastosTotal, prev.gastosTotal],
      ['Flujo de caja neto (Ventas - Todas las salidas)', act.flujoCaja, prev.flujoCaja],
      [],
      ['Producto', 'Precio', 'Costo unitario', 'Margen $', 'Margen %']
    ];
    st.datos.productos.forEach(function (p) {
      var m = p.precio - p.costo;
      data.push([p.nombre, p.precio, p.costo, m, p.precio > 0 ? Math.round((m / p.precio) * 100) + '%' : '0%']);
    });
    descargarXlsx('Reporte_Mensual_El_Kiosko_' + ym + '.xlsx', 'Reporte ' + ym, data);
    toast('Reporte mensual Excel descargado');
  });

  /* ═══════════════ 8. CRUD PRODUCTOS Y ADICIONALES ═══════════════ */
  function normalizarFoto(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var tw = 640, th = 480;
        var c = document.createElement('canvas');
        c.width = tw; c.height = th;
        var ctx = c.getContext('2d');
        var ratio = img.width / img.height, tr = tw / th;
        var sx = 0, sy = 0, sw = img.width, sh = img.height;
        if (ratio > tr) { sw = img.height * tr; sx = (img.width - sw) / 2; }
        else { sh = img.width / tr; sy = (img.height - sh) / 2; }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, tw, th);
        var dataUrl = c.toDataURL('image/jpeg', 0.82);
        resolve(dataUrl.split(',')[1]);
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  function renderProductos() {
    var prods = st.datos.productos || [];
    $('lista-prods-admin').innerHTML = prods.map(function (p) {
      var src = p.imagen && p.imagen.indexOf('http') === 0 ? p.imagen : ('../' + (p.imagen || 'img/logo.png'));
      return '<div class="mini-card">' +
        '<img src="' + esc(src) + '" alt="">' +
        '<div class="mini-info"><strong>' + esc(p.nombre) + '</strong><small>' + esc(p.categoria) + ' · ' + cop(p.precio) + ' (costo ' + cop(p.costo) + ')</small></div>' +
        '<div class="row-gap">' +
          '<button type="button" class="btn-mini-claro" data-ep="' + esc(p.id) + '">Editar</button>' +
          '<button type="button" class="btn-peligro btn-xs" data-dp="' + esc(p.id) + '">Eliminar</button>' +
        '</div>' +
      '</div>';
    }).join('');
    $('lista-prods-admin').querySelectorAll('[data-ep]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = prods.find(function (x) { return x.id === b.getAttribute('data-ep'); });
        if (p) abrirModalProducto(p);
      });
    });
    $('lista-prods-admin').querySelectorAll('[data-dp]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (!confirm('¿Eliminar este producto de la carta? (Las ventas pasadas se conservan)')) return;
        apiPost({ accion: 'eliminarProducto', id: b.getAttribute('data-dp') }).then(function (r) {
          if (r && r.ok) { toast('Producto eliminado'); cargarTodo(false); }
          else toast((r && r.error) || 'Error');
        });
      });
    });

    var adics = st.datos.adicionales || [];
    $('lista-adics-admin').innerHTML = adics.map(function (a) {
      return '<div class="mini-card">' +
        '<div class="mini-info"><strong>' + esc(a.nombre) + (a.origen === 'EJEMPLO' ? ' <span class="tag tag-ej">EJEMPLO</span>' : '') + '</strong>' +
        '<small>Precio: ' + cop(a.precio) + ' · Costo: ' + cop(a.costo) + '</small></div>' +
        '<div class="row-gap">' +
          '<button type="button" class="btn-mini-claro" data-ea="' + esc(a.id) + '">Editar</button>' +
          '<button type="button" class="btn-peligro btn-xs" data-da="' + esc(a.id) + '">Eliminar</button>' +
        '</div>' +
      '</div>';
    }).join('');
    $('lista-adics-admin').querySelectorAll('[data-ea]').forEach(function (b) {
      b.addEventListener('click', function () {
        var a = adics.find(function (x) { return x.id === b.getAttribute('data-ea'); });
        if (a) abrirModalAdicional(a);
      });
    });
    $('lista-adics-admin').querySelectorAll('[data-da]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (!confirm('¿Eliminar este adicional?')) return;
        apiPost({ accion: 'eliminarAdicional', id: b.getAttribute('data-da') }).then(function (r) {
          if (r && r.ok) { toast('Adicional eliminado'); cargarTodo(false); }
          else toast((r && r.error) || 'Error');
        });
      });
    });
  }

  $('btn-nuevo-prod').addEventListener('click', function () { abrirModalProducto(null); });
  function abrirModalProducto(p) {
    var cats = ['Merengones y Merengadas', 'Tortas', 'Obleas', 'Malteadas', 'Postres Caseros'];
    var opts = cats.map(function (c) { return '<option' + (p && p.categoria === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('');
    abrirModal(p ? 'Editar producto' : 'Nuevo producto',
      '<form id="f-prod" class="form-grid">' +
        '<div class="span-2"><label>Nombre</label><input id="mp-n" class="campo" value="' + esc(p ? p.nombre : '') + '" required></div>' +
        '<div><label>Categoría</label><select id="mp-c" class="campo">' + opts + '</select></div>' +
        '<div><label>Precio ($ COP)</label><input id="mp-pr" type="number" min="500" step="500" class="campo" value="' + (p ? p.precio : 15000) + '" required></div>' +
        '<div><label>Costo unitario ($)</label><input id="mp-co" type="number" min="0" step="100" class="campo" value="' + (p ? p.costo : 5000) + '"></div>' +
        '<div><label>Foto desde celular (opcional)</label><input id="mp-foto" type="file" accept="image/*" class="campo"></div>' +
        '<div class="span-2"><label>Descripción</label><input id="mp-d" class="campo" value="' + esc(p ? p.descripcion : '') + '"></div>' +
        '<div class="span-2"><label>Ingredientes base separados por | (opcional)</label><input id="mp-ig" class="campo" value="' + esc(p ? (p.ingredientesBase || []).join('|') : '') + '"></div>' +
        '<div class="span-2"><button type="submit" class="btn-primario btn-full">Guardar producto</button></div>' +
      '</form>', function () {
        $('f-prod').addEventListener('submit', function (ev) {
          ev.preventDefault();
          var fInp = $('mp-foto').files[0];
          var prom = fInp ? normalizarFoto(fInp) : Promise.resolve('');
          prom.then(function (b64) {
            return apiPost({
              accion: 'guardarProducto', id: p ? p.id : '',
              nombre: $('mp-n').value, categoria: $('mp-c').value,
              precio: Number($('mp-pr').value), costo: Number($('mp-co').value),
              descripcion: $('mp-d').value, ingredientesBase: $('mp-ig').value,
              presentaciones: p ? (p.presentaciones || []).join('|') : ($('mp-c').value === 'Merengones y Merengadas' ? 'Merengón|Merengada' : ''),
              sabores: p ? (p.sabores || []).join('|') : '',
              fotoBase64: b64, fotoTipo: 'image/jpeg'
            });
          }).then(function (r) {
            if (r && r.ok) { cerrarModal(); toast('Producto guardado'); cargarTodo(false); }
            else toast((r && r.error) || 'Error');
          });
        });
      });
  }

  $('btn-nuevo-adic').addEventListener('click', function () { abrirModalAdicional(null); });
  function abrirModalAdicional(a) {
    abrirModal(a ? 'Editar adicional' : 'Nuevo adicional',
      '<form id="f-adic" class="form-grid">' +
        '<div class="span-2"><label>Nombre</label><input id="ma-n" class="campo" value="' + esc(a ? a.nombre : '') + '" required></div>' +
        '<div><label>Precio ($ COP)</label><input id="ma-p" type="number" min="500" step="500" class="campo" value="' + (a ? a.precio : 2500) + '" required></div>' +
        '<div><label>Costo ($ COP)</label><input id="ma-c" type="number" min="0" step="100" class="campo" value="' + (a ? a.costo : 900) + '"></div>' +
        '<div class="span-2"><button type="submit" class="btn-primario btn-full">Guardar adicional</button></div>' +
      '</form>', function () {
        $('f-adic').addEventListener('submit', function (ev) {
          ev.preventDefault();
          apiPost({
            accion: 'guardarAdicional', id: a ? a.id : '',
            nombre: $('ma-n').value, precio: Number($('ma-p').value), costo: Number($('ma-c').value)
          }).then(function (r) {
            if (r && r.ok) { cerrarModal(); toast('Adicional guardado'); cargarTodo(false); }
            else toast((r && r.error) || 'Error');
          });
        });
      });
  }

  /* ═══════════════ Modal & Topbar ═══════════════ */
  function abrirModal(tit, html, onMount) {
    $('modal-tit').textContent = tit;
    $('modal-body').innerHTML = html;
    $('modal').classList.remove('oculto');
    if (onMount) onMount();
  }
  function cerrarModal() { $('modal').classList.add('oculto'); }
  $('modal-cerrar').addEventListener('click', cerrarModal);
  $('btn-recargar').addEventListener('click', function () { cargarTodo(false).then(function () { toast('Datos actualizados'); }); });
  $('btn-salir').addEventListener('click', function () {
    try { sessionStorage.removeItem(SS_PIN); sessionStorage.removeItem(SS_CACHE); } catch (e) {}
    st.pin = ''; st.pinInput = ''; renderDots();
    $('vista-app').classList.add('oculto');
    $('vista-pin').classList.remove('oculto');
  });

  var prev = '';
  try { prev = sessionStorage.getItem(SS_PIN) || ''; } catch (e) {}
  if (prev) { st.pinInput = prev; renderDots(); intentarPin(); }
})();
