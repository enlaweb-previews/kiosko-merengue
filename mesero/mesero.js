(function () {
  var CFG = window.KIOSKO_CONFIG || {};
  var LS_CACHE = 'kiosko_mesero_cache_v1';
  var LS_QUEUE = 'kiosko_mesero_queue_v1';
  var LS_MESERO = 'kiosko_mesero_actual';
  var SS_PIN = 'kiosko_mesero_pin';

  var st = {
    pin: '',
    pinInput: '',
    online: navigator.onLine !== false,
    datos: null,
    mesero: localStorage.getItem(LS_MESERO) || '',
    mesaActual: '',
    pedidoActual: null, // { pedidoId, mesa, mesero, items }
    editIndex: -1,      // -1 = nuevo ítem
    prodSel: null,
    catPick: 'Todos',
    busqPick: '',
    presSel: '',
    saborSel: '',
    cantSel: 1,
    ingrAcciones: {},   // { 'Kiwi': 'OK' | 'SIN' | 'CAMBIO:Durazno' }
    adicsSel: {},       // { id: true }
    medioCobro: 'Nequi/Llave'
  };

  function $(id) { return document.getElementById(id); }
  function cop(n) { return '$' + Math.round(Number(n || 0)).toLocaleString('es-CO'); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.remove('oculto');
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.add('oculto'); }, 2800);
  }
  function opId() { return 'op-' + Date.now() + '-' + Math.floor(1000 + Math.random() * 9000); }

  /* ───── Cola sin internet ───── */
  function leerCola() {
    try { return JSON.parse(localStorage.getItem(LS_QUEUE) || '[]'); } catch (e) { return []; }
  }
  function guardarCola(q) {
    try { localStorage.setItem(LS_QUEUE, JSON.stringify(q)); } catch (e) {}
    actualizarPillRed();
  }
  function actualizarPillRed() {
    var q = leerCola();
    var pill = $('estado-red');
    var btnS = $('btn-sync');
    if (!st.online) {
      pill.textContent = 'Sin internet' + (q.length ? ' · ' + q.length + ' pend.' : '');
      pill.className = 'pill-red offline';
    } else if (q.length) {
      pill.textContent = 'En línea · ' + q.length + ' por sincronizar';
      pill.className = 'pill-red offline';
    } else {
      pill.textContent = 'En línea';
      pill.className = 'pill-red online';
    }
    btnS.classList.toggle('oculto', q.length === 0);
  }

  function apiPost(payload) {
    if (!CFG.API_URL) return Promise.reject(new Error('Sin API_URL configurada'));
    return fetch(CFG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ pin: st.pin }, payload))
    }).then(function (r) { return r.json(); });
  }

  function enviarConOffline(payload, onLocalOk) {
    payload.clientOpId = payload.clientOpId || opId();
    if (!st.online) {
      var q = leerCola();
      q.push(payload);
      guardarCola(q);
      if (onLocalOk) onLocalOk({ ok: true, offline: true });
      toast('Guardado sin internet. Se sincronizará al volver la señal.');
      return Promise.resolve({ ok: true, offline: true });
    }
    return apiPost(payload).then(function (res) {
      if (!res || !res.ok) {
        toast((res && res.error) || 'Error al guardar');
        return res;
      }
      if (onLocalOk) onLocalOk(res);
      return res;
    }).catch(function () {
      st.online = false;
      var q = leerCola();
      q.push(payload);
      guardarCola(q);
      if (onLocalOk) onLocalOk({ ok: true, offline: true });
      toast('Sin señal: operación guardada en el celular.');
      return { ok: true, offline: true };
    });
  }

  function sincronizarCola() {
    var q = leerCola();
    if (!q.length || !CFG.API_URL) return Promise.resolve();
    var pendientes = q.slice();
    function siguiente() {
      if (!pendientes.length) {
        guardarCola([]);
        toast('Pedidos sincronizados con Google Sheets');
        return cargarDatos(true);
      }
      var op = pendientes[0];
      return apiPost(op).then(function (res) {
        if (res && res.ok) {
          pendientes.shift();
          guardarCola(pendientes);
          return siguiente();
        }
        throw new Error((res && res.error) || 'Error sync');
      }).catch(function () {
        actualizarPillRed();
      });
    }
    return siguiente();
  }

  window.addEventListener('online', function () {
    st.online = true;
    actualizarPillRed();
    sincronizarCola();
  });
  window.addEventListener('offline', function () {
    st.online = false;
    actualizarPillRed();
  });

  /* ───── PIN ───── */
  function renderDots() {
    var spans = $('pin-dots').querySelectorAll('span');
    for (var i = 0; i < 4; i++) spans[i].classList.toggle('lleno', i < st.pinInput.length);
  }
  function intentarPin() {
    $('pin-err').textContent = 'Verificando...';
    st.pin = st.pinInput;
    cargarDatos(false).then(function (ok) {
      if (ok) {
        try { sessionStorage.setItem(SS_PIN, st.pin); } catch (e) {}
        $('vista-pin').classList.add('oculto');
        $('vista-app').classList.remove('oculto');
        $('pin-err').textContent = '';
        sincronizarCola();
      } else {
        st.pinInput = '';
        st.pin = '';
        renderDots();
        $('pin-err').textContent = 'PIN incorrecto';
      }
    });
  }
  $('teclado').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var k = b.getAttribute('data-k');
    $('pin-err').textContent = '';
    if (k === 'C') st.pinInput = '';
    else if (k === 'B') st.pinInput = st.pinInput.slice(0, -1);
    else if (st.pinInput.length < 4) st.pinInput += k;
    renderDots();
    if (st.pinInput.length === 4) intentarPin();
  });

  /* ───── Carga de datos ───── */
  function cargarDatos(silencioso) {
    if (!CFG.API_URL) {
      // Fallback local si aún no se pega API_URL
      if (st.pin !== '0000') return Promise.resolve(false);
      st.datos = {
        mesas: ['Mesa 1','Mesa 2','Mesa 3','Mesa 4','Mesa 5','Mesa 6'],
        frutasCambio: ['Fresa','Guanábana','Durazno','Mango','Kiwi','Maracuyá','Mora','Agraz','Banano','Uchuva','Cereza','Coco','Nutella','Oreo'],
        meseros: [{ id: 'PER-CAMILA', nombre: 'Camila Rojas' }, { id: 'PER-ANDRES', nombre: 'Andrés Morales' }],
        productos: CFG.PRODUCTOS_BASE || [],
        adicionales: CFG.ADICIONALES_BASE || [],
        pedidosAbiertos: []
      };
      inicializarUI();
      return Promise.resolve(true);
    }
    return fetch(CFG.API_URL + '?accion=meseroDatos&pin=' + encodeURIComponent(st.pin), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) return false;
        st.online = true;
        st.datos = d;
        try { localStorage.setItem(LS_CACHE, JSON.stringify(d)); } catch (e) {}
        inicializarUI();
        return true;
      })
      .catch(function () {
        st.online = false;
        try {
          var cached = JSON.parse(localStorage.getItem(LS_CACHE) || 'null');
          if (cached && st.pin === '0000') {
            st.datos = cached;
            inicializarUI();
            if (!silencioso) toast('Modo sin internet (datos locales)');
            return true;
          }
        } catch (e) {}
        return false;
      });
  }

  function inicializarUI() {
    var sel = $('sel-mesero');
    var ms = (st.datos && st.datos.meseros) || [];
    sel.innerHTML = ms.map(function (m) {
      return '<option value="' + esc(m.nombre) + '">' + esc(m.nombre) + '</option>';
    }).join('');
    if (!st.mesero && ms.length) st.mesero = ms[0].nombre;
    if (st.mesero) sel.value = st.mesero;
    actualizarPillRed();
    renderMesas();
  }

  $('sel-mesero').addEventListener('change', function (e) {
    st.mesero = e.target.value;
    try { localStorage.setItem(LS_MESERO, st.mesero); } catch (er) {}
  });

  /* ───── Mesas ───── */
  function buscarPedidoMesa(mesa) {
    var list = (st.datos && st.datos.pedidosAbiertos) || [];
    for (var i = 0; i < list.length; i++) if (list[i].mesa === mesa) return list[i];
    return null;
  }

  function renderMesas() {
    var mesas = (st.datos && st.datos.mesas) || [];
    var ocupadas = 0;
    $('grid-mesas').innerHTML = mesas.map(function (m) {
      var ped = buscarPedidoMesa(m);
      if (ped) ocupadas++;
      var cant = ped ? ped.items.reduce(function (s, it) { return s + Number(it.cantidad || 1); }, 0) : 0;
      return '<button type="button" class="mesa-card ' + (ped ? 'ocupada' : 'libre') + '" data-mesa="' + esc(m) + '">' +
        '<div class="mesa-top"><span class="mesa-nom">' + esc(m) + '</span>' +
        '<span class="mesa-st ' + (ped ? 'ocupada' : 'libre') + '">' + (ped ? 'Ocupada' : 'Libre') + '</span></div>' +
        '<div class="mesa-det">' + (ped ? (esc(ped.mesero) + ' · ' + cant + ' ítem(s)') : 'Toca para abrir pedido') + '</div>' +
        '<div class="mesa-tot">' + (ped ? cop(ped.total) : '$0') + '</div>' +
      '</button>';
    }).join('');
    $('resumen-mesas').textContent = ocupadas + ' ocupada(s) · ' + (mesas.length - ocupadas) + ' libre(s)';
    $('grid-mesas').querySelectorAll('.mesa-card').forEach(function (btn) {
      btn.addEventListener('click', function () { abrirMesa(btn.getAttribute('data-mesa')); });
    });
  }

  function abrirMesa(mesa) {
    st.mesaActual = mesa;
    var ex = buscarPedidoMesa(mesa);
    if (ex) {
      st.pedidoActual = JSON.parse(JSON.stringify(ex));
    } else {
      st.pedidoActual = {
        pedidoId: '',
        mesa: mesa,
        mesero: st.mesero || $('sel-mesero').value,
        items: []
      };
    }
    $('tit-mesa').textContent = mesa;
    $('sub-mesa').textContent = st.pedidoActual.pedidoId
      ? ('Pedido abierto · Atiende ' + st.pedidoActual.mesero)
      : ('Nuevo pedido · Atiende ' + st.pedidoActual.mesero);
    $('sec-mesas').classList.add('oculto');
    $('sec-pedido').classList.remove('oculto');
    renderPedido();
  }

  function recalcPedidoLocal() {
    var sub = 0, adic = 0;
    st.pedidoActual.items.forEach(function (it) {
      var aUnit = (it.adicionales || []).reduce(function (s, a) { return s + Number(a.precio || 0); }, 0);
      it.precioUnit = Number(it.precioBase || 0) + aUnit;
      it.subtotal = it.precioUnit * Number(it.cantidad || 1);
      sub += Number(it.precioBase || 0) * Number(it.cantidad || 1);
      adic += aUnit * Number(it.cantidad || 1);
    });
    st.pedidoActual.subtotal = sub;
    st.pedidoActual.adicionalesTotal = adic;
    st.pedidoActual.total = sub + adic;
  }

  function renderPedido() {
    recalcPedidoLocal();
    var list = $('lista-items');
    if (!st.pedidoActual.items.length) {
      list.innerHTML = '<div class="muted" style="text-align:center;padding:18px 8px;">Aún no hay productos en esta mesa. Toca «+ Agregar producto».</div>';
    } else {
      list.innerHTML = st.pedidoActual.items.map(function (it, idx) {
        var titulo = it.cantidad + 'x ' + it.nombre + (it.presentacion ? ' (' + it.presentacion + ')' : '') + (it.sabor ? ' · ' + it.sabor : '');
        var adicTxt = (it.adicionales && it.adicionales.length)
          ? 'Adicionales: ' + it.adicionales.map(function (a) { return a.nombre + ' (+' + cop(a.precio) + ')'; }).join(', ')
          : '';
        return '<div class="item-row">' +
          '<div class="item-top">' +
            '<span class="item-tit">' + esc(titulo) + '</span>' +
            '<span class="item-sub">' + cop(it.subtotal) + '</span>' +
          '</div>' +
          (it.cambios ? '<div class="item-meta item-cambios">Cambios: ' + esc(it.cambios) + '</div>' : '') +
          (adicTxt ? '<div class="item-meta">' + esc(adicTxt) + '</div>' : '') +
          (it.nota ? '<div class="item-meta">Nota: ' + esc(it.nota) + '</div>' : '') +
          '<div class="item-actions">' +
            '<button type="button" data-act="edit" data-idx="' + idx + '">Editar ítem</button>' +
            (it.cantidad > 1 ? '<button type="button" class="btn-sep" data-act="sep" data-idx="' + idx + '">Separar 1 para cambiar</button>' : '') +
            '<button type="button" class="btn-del" data-act="del" data-idx="' + idx + '">Quitar</button>' +
          '</div>' +
        '</div>';
      }).join('');

      list.querySelectorAll('button[data-act]').forEach(function (b) {
        b.addEventListener('click', function () {
          var idx = Number(b.getAttribute('data-idx'));
          var act = b.getAttribute('data-act');
          if (act === 'edit') abrirModalItem(idx);
          else if (act === 'del') {
            st.pedidoActual.items.splice(idx, 1);
            renderPedido();
          } else if (act === 'sep') {
            var orig = st.pedidoActual.items[idx];
            if (orig.cantidad > 1) {
              orig.cantidad -= 1;
              var copia = JSON.parse(JSON.stringify(orig));
              copia.uid = 'it-' + Date.now();
              copia.cantidad = 1;
              st.pedidoActual.items.splice(idx + 1, 0, copia);
              renderPedido();
              abrirModalItem(idx + 1);
            }
          }
        });
      });
    }
    $('tot-sub').textContent = cop(st.pedidoActual.subtotal);
    $('tot-adic').textContent = cop(st.pedidoActual.adicionalesTotal);
    $('tot-final').textContent = cop(st.pedidoActual.total);
    $('btn-cancelar-mesa').classList.toggle('oculto', !st.pedidoActual.pedidoId);
  }

  /* ───── Modal Agregar / Editar Ítem ───── */
  function abrirModalItem(editIdx) {
    st.editIndex = editIdx;
    $('modal-item-tit').textContent = editIdx >= 0 ? 'Editar ítem del pedido' : 'Agregar producto';
    if (editIdx >= 0) {
      var it = st.pedidoActual.items[editIdx];
      var prod = (st.datos.productos || []).find(function (p) { return p.id === it.prodId; }) || {
        id: it.prodId, nombre: it.nombre, categoria: it.categoria, precio: it.precioBase,
        ingredientesBase: [], presentaciones: it.presentacion ? [it.presentacion] : [], sabores: it.sabor ? [it.sabor] : []
      };
      seleccionarProducto(prod, it);
    } else {
      st.prodSel = null;
      st.catPick = 'Todos';
      st.busqPick = '';
      $('buscar-prod').value = '';
      $('bloque-selector-prod').classList.remove('oculto');
      $('bloque-config-item').classList.add('oculto');
      renderSelectorProductos();
    }
    $('modal-item').classList.remove('oculto');
  }

  function renderSelectorProductos() {
    var cats = ['Todos', 'Merengones y Merengadas', 'Tortas', 'Obleas', 'Malteadas', 'Postres Caseros'];
    $('cats-prod').innerHTML = cats.map(function (c) {
      return '<button type="button" class="' + (st.catPick === c ? 'activo' : '') + '" data-c="' + esc(c) + '">' + esc(c === 'Merengones y Merengadas' ? 'Merengones' : c) + '</button>';
    }).join('');
    $('cats-prod').querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () { st.catPick = b.getAttribute('data-c'); renderSelectorProductos(); });
    });

    var q = st.busqPick.toLowerCase();
    var lista = (st.datos.productos || []).filter(function (p) {
      if (st.catPick !== 'Todos' && p.categoria !== st.catPick) return false;
      if (q && (p.nombre + ' ' + p.descripcion).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    $('lista-prods-pick').innerHTML = lista.map(function (p) {
      return '<button type="button" class="prod-pick-btn" data-pid="' + esc(p.id) + '">' +
        '<div><strong>' + esc(p.nombre) + '</strong><small>' + esc(p.categoria) + '</small></div>' +
        '<span class="pr">' + cop(p.precio) + '</span>' +
      '</button>';
    }).join('');
    $('lista-prods-pick').querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        var pid = b.getAttribute('data-pid');
        var p = st.datos.productos.find(function (x) { return x.id === pid; });
        if (p) seleccionarProducto(p, null);
      });
    });
  }

  $('buscar-prod').addEventListener('input', function (e) {
    st.busqPick = e.target.value.trim();
    renderSelectorProductos();
  });

  function seleccionarProducto(prod, itemExistente) {
    st.prodSel = prod;
    $('bloque-selector-prod').classList.add('oculto');
    $('bloque-config-item').classList.remove('oculto');
    $('cfg-nombre').textContent = prod.nombre;
    $('cfg-precio-base').textContent = 'Precio base: ' + cop(prod.precio);

    // Presentación
    var pres = prod.presentaciones || [];
    st.presSel = itemExistente ? (itemExistente.presentacion || pres[0] || '') : (pres[0] || '');
    $('cfg-pres-wrap').classList.toggle('oculto', !pres.length);
    if (pres.length) {
      $('cfg-pres-opts').innerHTML = pres.map(function (pr) {
        return '<button type="button" class="opt-btn ' + (st.presSel === pr ? 'activo' : '') + '" data-pr="' + esc(pr) + '">' + esc(pr) + '</button>';
      }).join('');
      $('cfg-pres-opts').querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () {
          st.presSel = b.getAttribute('data-pr');
          $('cfg-pres-opts').querySelectorAll('button').forEach(function (x) { x.classList.toggle('activo', x === b); });
        });
      });
    }

    // Sabores (Malteada)
    var sabs = prod.sabores || [];
    st.saborSel = itemExistente ? (itemExistente.sabor || sabs[0] || '') : (sabs[0] || '');
    $('cfg-sabor-wrap').classList.toggle('oculto', !sabs.length);
    if (sabs.length) {
      $('cfg-sabor-opts').innerHTML = sabs.map(function (sb) {
        return '<button type="button" class="opt-btn ' + (st.saborSel === sb ? 'activo' : '') + '" data-sb="' + esc(sb) + '">' + esc(sb) + '</button>';
      }).join('');
      $('cfg-sabor-opts').querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () {
          st.saborSel = b.getAttribute('data-sb');
          $('cfg-sabor-opts').querySelectorAll('button').forEach(function (x) { x.classList.toggle('activo', x === b); });
        });
      });
    }

    // Cantidad
    st.cantSel = itemExistente ? Number(itemExistente.cantidad || 1) : 1;
    $('cant-val').textContent = String(st.cantSel);

    // Ingredientes base para cambiar/quitar fruta
    var ingr = prod.ingredientesBase || [];
    st.ingrAcciones = {};
    $('cfg-frutas-wrap').classList.toggle('oculto', !ingr.length);
    if (ingr.length) {
      var frutas = (st.datos && st.datos.frutasCambio) || [];
      $('cfg-ingr-base').innerHTML = ingr.map(function (ig) {
        var opts = '<option value="OK">Incluir normal</option><option value="SIN">Quitar ' + esc(ig) + '</option>' +
          frutas.filter(function (f) { return f.toLowerCase() !== ig.toLowerCase(); }).map(function (f) {
            return '<option value="CAMBIO:' + esc(f) + '">Cambiar por ' + esc(f) + '</option>';
          }).join('');
        return '<div class="ingr-row"><span>' + esc(ig) + '</span><select data-ig="' + esc(ig) + '">' + opts + '</select></div>';
      }).join('');
      $('cfg-ingr-base').querySelectorAll('select').forEach(function (s) {
        s.addEventListener('change', function () {
          st.ingrAcciones[s.getAttribute('data-ig')] = s.value;
          sincronizarTextoCambios();
        });
      });
    }
    $('cfg-cambios').value = itemExistente ? (itemExistente.cambios || '') : '';

    // Adicionales
    st.adicsSel = {};
    if (itemExistente && itemExistente.adicionales) {
      itemExistente.adicionales.forEach(function (a) { st.adicsSel[a.id] = true; });
    }
    var adics = (st.datos && st.datos.adicionales) || [];
    $('cfg-adicionales').innerHTML = adics.map(function (a) {
      var chk = st.adicsSel[a.id] ? ' checked' : '';
      return '<label class="adic-chk">' +
        '<span><input type="checkbox" data-aid="' + esc(a.id) + '"' + chk + '> ' + esc(a.nombre) + '</span>' +
        '<span class="ap">+' + cop(a.precio) + '</span>' +
      '</label>';
    }).join('');
    $('cfg-adicionales').querySelectorAll('input').forEach(function (inp) {
      inp.addEventListener('change', function () {
        if (inp.checked) st.adicsSel[inp.getAttribute('data-aid')] = true;
        else delete st.adicsSel[inp.getAttribute('data-aid')];
        actualizarSubtotalModal();
      });
    });

    $('cfg-nota').value = itemExistente ? (itemExistente.nota || '') : '';
    actualizarSubtotalModal();
  }

  function sincronizarTextoCambios() {
    var partes = [];
    Object.keys(st.ingrAcciones).forEach(function (ig) {
      var v = st.ingrAcciones[ig];
      if (v === 'SIN') partes.push('Sin ' + ig);
      else if (v && v.indexOf('CAMBIO:') === 0) partes.push('Cambiar ' + ig + ' por ' + v.slice(7));
    });
    $('cfg-cambios').value = partes.join(', ');
  }

  function actualizarSubtotalModal() {
    if (!st.prodSel) return;
    var adicSum = 0;
    ((st.datos && st.datos.adicionales) || []).forEach(function (a) {
      if (st.adicsSel[a.id]) adicSum += Number(a.precio || 0);
    });
    $('cfg-subtotal').textContent = cop((Number(st.prodSel.precio || 0) + adicSum) * st.cantSel);
  }

  $('btn-cambiar-prod').addEventListener('click', function () {
    $('bloque-selector-prod').classList.remove('oculto');
    $('bloque-config-item').classList.add('oculto');
    renderSelectorProductos();
  });
  $('cant-menos').addEventListener('click', function () {
    if (st.cantSel > 1) { st.cantSel--; $('cant-val').textContent = String(st.cantSel); actualizarSubtotalModal(); }
  });
  $('cant-mas').addEventListener('click', function () {
    st.cantSel++; $('cant-val').textContent = String(st.cantSel); actualizarSubtotalModal();
  });

  $('btn-confirmar-item').addEventListener('click', function () {
    if (!st.prodSel) return;
    var adics = ((st.datos && st.datos.adicionales) || []).filter(function (a) { return st.adicsSel[a.id]; })
      .map(function (a) { return { id: a.id, nombre: a.nombre, precio: a.precio }; });
    var item = {
      uid: (st.editIndex >= 0 && st.pedidoActual.items[st.editIndex].uid) || ('it-' + Date.now()),
      prodId: st.prodSel.id,
      nombre: st.prodSel.nombre,
      categoria: st.prodSel.categoria,
      presentacion: st.presSel,
      sabor: st.saborSel,
      cantidad: st.cantSel,
      precioBase: st.prodSel.precio,
      cambios: $('cfg-cambios').value.trim(),
      adicionales: adics,
      nota: $('cfg-nota').value.trim()
    };
    if (st.editIndex >= 0) st.pedidoActual.items[st.editIndex] = item;
    else st.pedidoActual.items.push(item);
    $('modal-item').classList.add('oculto');
    renderPedido();
  });

  /* ───── Guardar y Cobrar ───── */
  function actualizarAbiertosLocal(ped) {
    var arr = st.datos.pedidosAbiertos || [];
    var idx = arr.findIndex(function (x) { return x.mesa === ped.mesa; });
    if (idx >= 0) arr[idx] = JSON.parse(JSON.stringify(ped));
    else arr.push(JSON.parse(JSON.stringify(ped)));
    st.datos.pedidosAbiertos = arr;
    try { localStorage.setItem(LS_CACHE, JSON.stringify(st.datos)); } catch (e) {}
  }
  function quitarAbiertoLocal(mesa) {
    st.datos.pedidosAbiertos = (st.datos.pedidosAbiertos || []).filter(function (x) { return x.mesa !== mesa; });
    try { localStorage.setItem(LS_CACHE, JSON.stringify(st.datos)); } catch (e) {}
  }

  $('btn-guardar-pedido').addEventListener('click', function () {
    if (!st.pedidoActual.items.length) return toast('Agrega al menos un producto');
    recalcPedidoLocal();
    var payload = {
      accion: 'guardarPedido',
      pedidoId: st.pedidoActual.pedidoId,
      mesa: st.pedidoActual.mesa,
      mesero: st.mesero || $('sel-mesero').value,
      items: st.pedidoActual.items
    };
    enviarConOffline(payload, function (res) {
      if (res && res.pedido && res.pedido.pedidoId) st.pedidoActual.pedidoId = res.pedido.pedidoId;
      else if (!st.pedidoActual.pedidoId) st.pedidoActual.pedidoId = 'LOCAL-' + Date.now();
      actualizarAbiertosLocal(st.pedidoActual);
      renderMesas();
      renderPedido(); // muestra "Cancelar pedido" apenas queda guardado (también sin internet)
      if (!res.offline) toast('Pedido guardado en ' + st.pedidoActual.mesa);
    });
  });

  $('btn-abrir-cobro').addEventListener('click', function () {
    if (!st.pedidoActual.items.length) return toast('No hay productos para cobrar');
    recalcPedidoLocal();
    $('cobro-tit').textContent = 'Cobrar ' + st.pedidoActual.mesa;
    $('cobro-detalle').innerHTML = st.pedidoActual.items.map(function (it) {
      return '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>' +
        esc(it.cantidad + 'x ' + it.nombre + (it.presentacion ? ' (' + it.presentacion + ')' : '')) +
        '</span><strong>' + cop(it.subtotal) + '</strong></div>';
    }).join('');
    $('cobro-total-val').textContent = cop(st.pedidoActual.total);
    st.medioCobro = 'Nequi/Llave';
    $('modal-cobro').querySelectorAll('.opt-btn').forEach(function (b) {
      b.classList.toggle('activo', b.getAttribute('data-medio') === 'Nequi/Llave');
    });
    $('cobro-mixto-wrap').classList.add('oculto');
    $('cobro-efectivo').value = '';
    $('cobro-nequi-calc').textContent = cop(st.pedidoActual.total);
    $('modal-cobro').classList.remove('oculto');
  });

  $('modal-cobro').querySelectorAll('.opt-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      st.medioCobro = b.getAttribute('data-medio');
      $('modal-cobro').querySelectorAll('.opt-btn').forEach(function (x) { x.classList.toggle('activo', x === b); });
      $('cobro-mixto-wrap').classList.toggle('oculto', st.medioCobro !== 'Mixto');
    });
  });
  $('cobro-efectivo').addEventListener('input', function () {
    var ef = Math.max(0, Math.min(st.pedidoActual.total, Number($('cobro-efectivo').value || 0)));
    $('cobro-nequi-calc').textContent = cop(st.pedidoActual.total - ef);
  });

  $('btn-confirmar-cobro').addEventListener('click', function () {
    var ef = st.medioCobro === 'Mixto' ? Number($('cobro-efectivo').value || 0) : 0;
    var payload = {
      accion: 'cobrarPedido',
      pedidoId: st.pedidoActual.pedidoId && st.pedidoActual.pedidoId.indexOf('LOCAL-') !== 0 ? st.pedidoActual.pedidoId : '',
      mesa: st.pedidoActual.mesa,
      mesero: st.mesero || $('sel-mesero').value,
      items: st.pedidoActual.items,
      medioPago: st.medioCobro,
      efectivo: ef
    };
    enviarConOffline(payload, function (res) {
      $('modal-cobro').classList.add('oculto');
      quitarAbiertoLocal(st.pedidoActual.mesa);
      $('sec-pedido').classList.add('oculto');
      $('sec-mesas').classList.remove('oculto');
      renderMesas();
      if (!res.offline) toast('Mesa cobrada (' + st.medioCobro + ') · ' + cop(st.pedidoActual.total));
    });
  });

  $('btn-cancelar-mesa').addEventListener('click', function () {
    if (!confirm('¿Cancelar el pedido abierto de ' + st.pedidoActual.mesa + '?')) return;
    var pid = st.pedidoActual.pedidoId;
    enviarConOffline({ accion: 'cancelarPedidoMesa', pedidoId: pid, mesa: st.pedidoActual.mesa }, function () {
      quitarAbiertoLocal(st.pedidoActual.mesa);
      $('sec-pedido').classList.add('oculto');
      $('sec-mesas').classList.remove('oculto');
      renderMesas();
      toast('Pedido de mesa cancelado');
    });
  });

  /* ───── Navegación y cierres ───── */
  $('btn-agregar-item').addEventListener('click', function () { abrirModalItem(-1); });
  $('btn-volver-mesas').addEventListener('click', function () {
    $('sec-pedido').classList.add('oculto');
    $('sec-mesas').classList.remove('oculto');
    renderMesas();
  });
  $('btn-sync').addEventListener('click', sincronizarCola);
  $('btn-recargar').addEventListener('click', function () { cargarDatos(false).then(function () { toast('Mesas actualizadas'); }); });
  $('btn-salir').addEventListener('click', function () {
    try { sessionStorage.removeItem(SS_PIN); } catch (e) {}
    st.pin = ''; st.pinInput = ''; renderDots();
    $('vista-app').classList.add('oculto');
    $('vista-pin').classList.remove('oculto');
  });
  document.querySelectorAll('[data-cerrar]').forEach(function (b) {
    b.addEventListener('click', function () { $(b.getAttribute('data-cerrar')).classList.add('oculto'); });
  });

  // Auto-sesión si ya ingresó PIN
  var prevPin = '';
  try { prevPin = sessionStorage.getItem(SS_PIN) || ''; } catch (e) {}
  if (prevPin) {
    st.pinInput = prevPin;
    renderDots();
    intentarPin();
  }
})();
