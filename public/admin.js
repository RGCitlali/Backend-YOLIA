(function () {
  var $ = function (id) { return document.getElementById(id); };
  var money = function (c) { return ((c || 0) / 100).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' }); };
  var fecha = function (s) {
    if (!s) return '';
    var t = String(s); if (t.indexOf('T') < 0 && t.indexOf('Z') < 0) t = t.replace(' ', 'T') + 'Z';
    return new Date(t).toLocaleString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };
  var token = null;
  try { token = sessionStorage.getItem('yolia_web_token'); } catch (e) {}
  var ESTADO = { pagado: 'Por enviar', enviado: 'Enviado', entregado: 'Entregado', cancelado: 'Cancelado', reembolsado: 'Reembolsado' };
  var KIND = { retracto: 'Arrepentimiento', defecto: 'Defecto o daño', error: 'Producto distinto', cambio_institucional: 'Devolución sin uso (institución)' };
  var RST = { solicitada: 'Solicitada', aprobada: 'Aprobada', rechazada: 'Rechazada', reembolsada: 'Reembolsada' };
  var S = { tab: 'pedidos', filtro: 'pagado', q: '', orders: [], returns: [] };

  function el(tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }
  function btn(text, cls, fn) { var b = el('button', text, cls); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function msg(t, k) { var m = $('msg'); m.textContent = t || ''; m.className = 'msg' + (t ? ' ' + k : ''); }

  function api(path, opts) {
    opts = opts || {}; opts.headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    if (token) opts.headers.Authorization = 'Bearer ' + token;
    return fetch(path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401) { salir(); throw new Error('Tu sesión venció. Inicia sesión de nuevo.'); }
        if (!r.ok) throw new Error(j.error || 'Ocurrió un error');
        return j;
      });
    });
  }
  function salir() {
    token = null; try { sessionStorage.removeItem('yolia_web_token'); } catch (e) {}
    $('panel').style.display = 'none'; $('login').style.display = '';
  }
  $('salir').addEventListener('click', function (e) { e.preventDefault(); salir(); msg(''); });

  function accion(path, method, body, ok) {
    msg('');
    return api(path, { method: method, body: JSON.stringify(body || {}) })
      .then(function (j) { msg(j.message || ok || 'Listo.', 'ok'); return cargar(); })
      .catch(function (e) { msg(e.message, 'err'); });
  }

  function direccion(o) {
    var sh = o.shipping; if (!sh) return '';
    var a = sh.address || {};
    var partes = [a.line1, a.line2, a.city, a.state, a.postal_code].filter(Boolean).join(', ');
    return [sh.name, partes, sh.phone].filter(Boolean).join(' · ');
  }
  function linea(k, v, fuerte) {
    var d = el('div', '', 'tl' + (fuerte ? ' strong' : '')); d.appendChild(el('span', k)); d.appendChild(el('span', v)); return d;
  }

  function stats() {
    var por = 0, cam = 0, ventas = 0, dev = 0;
    S.orders.forEach(function (o) {
      if (o.status === 'pagado') por++;
      if (o.status === 'enviado') cam++;
      if (['pagado', 'enviado', 'entregado', 'reembolsado'].indexOf(o.status) >= 0) ventas += o.totalCents - (o.refundedCents || 0);
    });
    S.returns.forEach(function (r) { if (r.status === 'solicitada' || r.status === 'aprobada') dev++; });
    var box = $('stats'); box.textContent = '';
    [['Por enviar', por], ['En camino', cam], ['Devoluciones abiertas', dev], ['Ventas netas', money(ventas)]].forEach(function (x) {
      var c = el('div', '', 'stat'); c.appendChild(el('div', String(x[1]), 'n')); c.appendChild(el('div', x[0], 'k')); box.appendChild(c);
    });
    $('nDev').textContent = dev ? dev + ' abierta' + (dev === 1 ? '' : 's') : '';
  }

  function filtros() {
    var f = $('filters'); f.textContent = '';
    if (S.tab !== 'pedidos') return;
    [['pagado', 'Por enviar'], ['enviado', 'Enviados'], ['entregado', 'Entregados'], ['cancelado', 'Cancelados'], ['todos', 'Todos']].forEach(function (x) {
      var b = btn(x[1], 'chipf' + (S.filtro === x[0] ? ' on' : ''), function () { S.filtro = x[0]; draw(); });
      f.appendChild(b);
    });
  }

  function cardPedido(o) {
    var t = el('div', '', 'tile');
    var top = el('div', '', 'tile-top');
    var tt = el('div'); tt.appendChild(el('b', 'Pedido #' + o.id + ' · ' + o.email));
    tt.appendChild(el('div', fecha(o.createdAt) + ' · ' + (o.customerType === 'institucion' ? 'Institución' : 'Consumidor'), 'sm'));
    top.appendChild(tt); top.appendChild(el('span', ESTADO[o.status] || o.status, 'etq st-' + o.status));
    t.appendChild(top);
    var det = el('div', '', 'tl-box');
    if (o.bands) det.appendChild(linea('Banda de monitoreo × ' + o.bands, ''));
    if (o.plan !== 'ninguno') det.appendChild(linea('Licencias ' + o.plan + 'es × ' + o.licenses, ''));
    var dir = direccion(o); if (dir) det.appendChild(linea('Envío a', dir));
    if (o.taxId) det.appendChild(linea('RFC / ID fiscal', o.taxId));
    if (o.tracking) det.appendChild(linea('Guía', o.tracking));
    if (o.refundedCents) det.appendChild(linea('Reembolsado', money(o.refundedCents)));
    det.appendChild(linea('Total', money(o.totalCents), true));
    t.appendChild(det);

    var acc = el('div', '', 'acc');
    if (o.status === 'pagado' && o.bands) {
      var g = el('input'); g.type = 'text'; g.placeholder = 'Número de guía'; g.className = 'guia'; g.setAttribute('aria-label', 'Número de guía');
      acc.appendChild(g);
      acc.appendChild(btn('Marcar enviado', '', function () { accion('/shop/admin/orders/' + o.id + '/ship', 'PATCH', { tracking: g.value.trim() }, 'Pedido marcado como enviado. Se avisó al cliente.'); }));
    }
    if (o.status === 'enviado' || (o.status === 'pagado' && o.bands)) {
      acc.appendChild(btn('Marcar entregado', 'sec', function () { accion('/shop/admin/orders/' + o.id + '/deliver', 'PATCH', {}, 'Pedido marcado como entregado.'); }));
    }
    if (acc.childNodes.length) t.appendChild(acc);

    if (['pagado', 'enviado', 'entregado'].indexOf(o.status) >= 0) {
      var dt = el('details'); dt.appendChild(el('summary', 'Reembolso directo (cobro duplicado o error)'));
      var row = el('div', '', 'acc');
      var m = el('input'); m.type = 'number'; m.min = '1'; m.step = '0.01'; m.placeholder = 'Monto en MXN'; m.className = 'guia';
      var r = el('input'); r.type = 'text'; r.placeholder = 'Motivo (obligatorio)'; r.className = 'guia';
      row.appendChild(m); row.appendChild(r);
      row.appendChild(btn('Reembolsar', 'peligro', function () {
        var monto = Math.round(parseFloat(m.value) * 100);
        if (!monto || monto < 1) return msg('Escribe el monto a reembolsar.', 'err');
        if (!r.value.trim()) return msg('Indica el motivo del reembolso.', 'err');
        if (confirm('Se reembolsarán ' + money(monto) + ' al cliente. ¿Continuar?')) accion('/shop/admin/orders/' + o.id + '/refund', 'POST', { amountCents: monto, reason: r.value.trim() }, 'Reembolso enviado.');
      }));
      dt.appendChild(row); t.appendChild(dt);
    }
    return t;
  }

  function cardDevolucion(r) {
    var t = el('div', '', 'tile');
    var top = el('div', '', 'tile-top');
    var tt = el('div'); tt.appendChild(el('b', 'Pedido #' + r.order_id + ' · ' + r.email));
    tt.appendChild(el('div', fecha(r.requested_at) + ' · ' + (r.customer_type === 'institucion' ? 'Institución' : 'Consumidor'), 'sm'));
    top.appendChild(tt); top.appendChild(el('span', RST[r.status] || r.status, 'etq rs-' + r.status));
    t.appendChild(top);
    var det = el('div', '', 'tl-box');
    det.appendChild(linea('Tipo', KIND[r.kind] || r.kind));
    det.appendChild(linea('Motivo del cliente', r.reason || 'Sin comentarios'));
    det.appendChild(linea('Total del pedido', money(r.amount_total)));
    if (r.refund_amount) det.appendChild(linea('Reembolsado', money(r.refund_amount), true));
    if (r.admin_note) det.appendChild(linea('Tu nota', r.admin_note));
    t.appendChild(det);
    if (r.status === 'solicitada' || r.status === 'aprobada') {
      var note = el('textarea'); note.placeholder = 'Nota para el cliente (opcional)';
      t.appendChild(note);
      var acc = el('div', '', 'acc');
      var defecto = r.kind === 'defecto' || r.kind === 'error';
      var por = r.kind === 'retracto' ? r.amount_total : r.kind === 'cambio_institucional' ? Math.round(r.amount_bands * 0.85) : r.amount_bands;
      acc.appendChild(btn('Aprobar reembolso (' + money(por) + ')', '', function () {
        if (confirm('Se reembolsará ' + money(por) + ' al cliente. ¿Continuar?')) accion('/shop/admin/returns/' + r.id + '/resolve', 'POST', { resolution: 'reembolso', note: note.value }, 'Reembolso enviado.');
      }));
      if (defecto) acc.appendChild(btn('Reponer banda', 'sec', function () { accion('/shop/admin/returns/' + r.id + '/resolve', 'POST', { resolution: 'reposicion', note: note.value }); }));
      acc.appendChild(btn('Rechazar', 'peligro', function () {
        if (confirm('Se rechazará la solicitud y se avisará al cliente.')) accion('/shop/admin/returns/' + r.id + '/resolve', 'POST', { resolution: 'rechazar', note: note.value }, 'Solicitud rechazada.');
      }));
      t.appendChild(acc);
    }
    return t;
  }

  function draw() {
    stats(); filtros();
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === S.tab); });
    var q = S.q.trim().toLowerCase(), box = $('lista'); box.textContent = '';
    var items;
    if (S.tab === 'pedidos') {
      items = S.orders.filter(function (o) { return (S.filtro === 'todos' || o.status === S.filtro) && (!q || o.email.toLowerCase().indexOf(q) >= 0 || String(o.id) === q.replace('#', '')); });
      if (!items.length) return box.appendChild(el('div', 'No hay pedidos en esta vista.', 'empty'));
      items.forEach(function (o) { box.appendChild(cardPedido(o)); });
    } else {
      items = S.returns.filter(function (r) { return !q || r.email.toLowerCase().indexOf(q) >= 0 || String(r.order_id) === q.replace('#', ''); });
      if (!items.length) return box.appendChild(el('div', 'No hay solicitudes de devolución.', 'empty'));
      items.forEach(function (r) { box.appendChild(cardDevolucion(r)); });
    }
  }

  function cargar() {
    return Promise.all([api('/shop/admin/orders'), api('/shop/admin/returns')]).then(function (r) {
      S.orders = r[0]; S.returns = r[1];
      $('login').style.display = 'none'; $('panel').style.display = '';
      draw();
    }).catch(function (e) { if (token) { msg(e.message, 'err'); } });
  }

  document.querySelectorAll('#tabs button').forEach(function (b) { b.addEventListener('click', function () { S.tab = b.dataset.tab; draw(); }); });
  $('q').addEventListener('input', function () { S.q = $('q').value; draw(); });
  $('fLogin').addEventListener('submit', function (ev) {
    ev.preventDefault(); msg('');
    fetch('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: $('em').value.trim(), password: $('pw').value }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'No se pudo iniciar sesión'); return j; }); })
      .then(function (j) { token = j.token; try { sessionStorage.setItem('yolia_web_token', token); } catch (e) {} $('pw').value = ''; return cargar(); })
      .catch(function (e) { msg(e.message, 'err'); });
  });
  if (token) cargar();
})();