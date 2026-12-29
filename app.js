(function () {
  var CFG = window.KIOSKO_CONFIG || {};
  var CATEGORIAS = [
    'Merengones y Merengadas',
    'Tortas',
    'Obleas',
    'Malteadas',
    'Postres Caseros',
    'Adicionales'
  ];

  var estado = {
    productos: (CFG.PRODUCTOS_BASE || []).slice(),
    adicionales: (CFG.ADICIONALES_BASE || []).slice(),
    categoria: 'Todos',
    busqueda: ''
  };

  function cop(n) {
    return '$' + Math.round(Number(n || 0)).toLocaleString('es-CO');
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderChips() {
    var el = document.getElementById('chips');
    var lista = ['Todos'].concat(CATEGORIAS);
    el.innerHTML = lista.map(function (c) {
      var act = estado.categoria === c ? ' activo' : '';
      var label = c === 'Merengones y Merengadas' ? 'Merengones & Merengadas' : c;
      return '<button type="button" class="chip' + act + '" data-cat="' + esc(c) + '">' + esc(label) + '</button>';
    }).join('');
    el.querySelectorAll('.chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        estado.categoria = btn.getAttribute('data-cat');
        renderChips();
        renderCarta();
      });
    });
  }

  function coincide(txt) {
    if (!estado.busqueda) return true;
    var q = estado.busqueda.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    var t = String(txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return t.indexOf(q) >= 0;
  }

  function renderTarjeta(p) {
    var esEspecial = p.categoria === 'Merengones y Merengadas' && p.precio > 15000;
    var badges = [];
    if (p.presentaciones && p.presentaciones.length) {
      badges.push('<span class="badge">' + esc(p.presentaciones.join(' o ')) + '</span>');
    }
    if (p.sabores && p.sabores.length) {
      p.sabores.forEach(function (s) {
        badges.push('<span class="badge">' + esc(s) + '</span>');
      });
    }
    var imgSrc = p.imagen || 'img/logo.png';
    return '<article class="tarjeta">' +
      '<div class="foto-box">' +
        '<img src="' + esc(imgSrc) + '" alt="' + esc(p.nombre) + '" loading="lazy">' +
        '<span class="cinta-precio' + (esEspecial ? ' cinta-especial' : '') + '">' + cop(p.precio) + '</span>' +
      '</div>' +
      '<div class="cuerpo">' +
        '<h3 class="prod-nombre">' + esc(p.nombre) + '</h3>' +
        '<p class="prod-desc">' + esc(p.descripcion) + '</p>' +
        (badges.length ? '<div class="badges">' + badges.join('') + '</div>' : '') +
      '</div>' +
    '</article>';
  }

  function renderCarta() {
    var cont = document.getElementById('carta');
    var html = '';
    var cats = estado.categoria === 'Todos' ? CATEGORIAS : [estado.categoria];

    cats.forEach(function (cat) {
      if (cat === 'Adicionales') {
        var adics = estado.adicionales.filter(function (a) {
          return coincide(a.nombre + ' adicionales toppings helado');
        });
        if (!adics.length) return;
        var hayEjemplo = adics.some(function (a) { return a.origen === 'EJEMPLO'; });
        html += '<section class="seccion" id="sec-adicionales">' +
          '<div class="seccion-head">' +
            '<h2 class="seccion-titulo">Adicionales y Toppings</h2>' +
            '<span class="seccion-nota">Toppings desde $2.500 · Bola de helado $5.000</span>' +
          '</div>' +
          (hayEjemplo ? '<p class="nota-ejemplo-adic">Los adicionales marcados <span class="tag-ejemplo">Ejemplo</span> tienen precios de muestra para esta demo; el negocio confirmará su lista y precios reales.</p>' : '') +
          '<div class="lista-adic">' +
            adics.map(function (a) {
              var tag = a.origen === 'EJEMPLO' ? '<span class="tag-ejemplo">Ejemplo</span>' : '';
              return '<div class="adic-item">' +
                '<span class="adic-nombre">' + esc(a.nombre) + tag + '</span>' +
                '<span class="adic-precio">' + cop(a.precio) + '</span>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</section>';
        return;
      }

      var prods = estado.productos.filter(function (p) {
        if (p.categoria !== cat) return false;
        return coincide(p.nombre + ' ' + p.descripcion + ' ' + (p.sabores || []).join(' ') + ' ' + (p.ingredientesBase || []).join(' '));
      });
      if (!prods.length) return;

      var nota = '';
      if (cat === 'Merengones y Merengadas') nota = 'Mismo precio en Merengón o Merengada · Puedes cambiar o quitar frutas';
      else if (cat === 'Malteadas') nota = '6 sabores disponibles · $13.000';
      else if (cat === 'Postres Caseros') nota = '¡Rompamos la dieta!';

      html += '<section class="seccion">' +
        '<div class="seccion-head">' +
          '<h2 class="seccion-titulo">' + esc(cat) + '</h2>' +
          (nota ? '<span class="seccion-nota">' + esc(nota) + '</span>' : '') +
        '</div>' +
        '<div class="grilla">' + prods.map(renderTarjeta).join('') + '</div>' +
        (cat === 'Tortas' ? '<p class="nota-eventos">*Elaboración de tortas para eventos.</p>' : '') +
      '</section>';
    });

    cont.innerHTML = html || '<div class="vacio">No encontramos productos con esa búsqueda.</div>';
  }

  function cargarDesdeApi() {
    if (!CFG.API_URL) return;
    try {
      var cached = sessionStorage.getItem('kiosko_catalogo_v1');
      if (cached) {
        var obj = JSON.parse(cached);
        if (obj && Date.now() - obj.ts < 120000 && obj.productos && obj.productos.length) {
          estado.productos = obj.productos;
          estado.adicionales = obj.adicionales || estado.adicionales;
          renderCarta();
        }
      }
    } catch (e) {}

    fetch(CFG.API_URL + '?accion=catalogo', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) return;
        if (Array.isArray(d.productos) && d.productos.length) estado.productos = d.productos;
        if (Array.isArray(d.adicionales) && d.adicionales.length) estado.adicionales = d.adicionales;
        try {
          sessionStorage.setItem('kiosko_catalogo_v1', JSON.stringify({
            ts: Date.now(), productos: estado.productos, adicionales: estado.adicionales
          }));
        } catch (e) {}
        renderCarta();
      })
      .catch(function () {});
  }

  document.getElementById('buscador').addEventListener('input', function (e) {
    estado.busqueda = e.target.value.trim();
    renderCarta();
  });

  if (CFG.DIRECCION) document.getElementById('dir-local').textContent = CFG.DIRECCION;
  if (CFG.GOOGLE_REVIEW_URL) document.getElementById('link-resena').href = CFG.GOOGLE_REVIEW_URL;

  renderChips();
  renderCarta();
  cargarDesdeApi();
})();
