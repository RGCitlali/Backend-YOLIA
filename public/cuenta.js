(function () {
  var $ = function (id) { return document.getElementById(id); };
  var money = function (c) { return (c / 100).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' }); };
  var fecha = function (s) { return s ? new Date(String(s).replace(' ', 'T') + (String(s).indexOf('Z') < 0 && String(s).indexOf('T') < 0 ? 'Z' : '')).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; };
  var token = null;
  try { token = sessionStorage.getItem('yolia_web_token'); } catch (e) {}
  var ESTADO = { pagado: 'Pagado', enviado: 'Enviado', entregado: 'Entregado', cancelado: 'Cancelado', reembolsado: 'Reembolsado' };
  var KIND = { retracto: 'Me arrepentí de la compra', defecto: 'Llegó con defecto o daño', error: 'Recibí un producto distinto', cambio_institucional: 'Devolución de banda sin uso' };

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
  function el(tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }
  function btn(text, cls, fn) { var b = el('button', text, cls); b.type = 'button'; b.addEventListener('click', fn); return b; }

  function salir() { token = null; try { sessionStorage.removeItem('yolia_web_token'); } catch (e) {} $('panel').style.display = 'none'; $('login').style.display = ''; $('salir').style.display = 'none'; }
  $('salir').addEventListener('click', function (e) { e.preventDefault(); salir(); msg(''); });

  function linea(k, v, fuerte) {
    var d = el('div', '', 'tl' + (fuerte ? ' strong' : ''));
    d.appendChild(el('span', k)); d.appendChild(el('span', v)); return d;
  }

  function drawSubs(list) {
    var box = $('subs'); box.textContent = '';
    $('nSubs').textContent = list.length ? String(list.length) : '';
    if (!list.length) { box.appendChild(el('div', 'No tienes suscripciones activas.', 'empty')); return; }
    list.forEach(function (s) {
      var activa = ['active', 'trialing', 'past_due'].indexOf(s.status) >= 0;
      var estado = activa ? (s.cancelAtPeriodEnd ? 'Cancelada' : 'Activa') : 'Finalizada';
      var t = el('div', '', 'tile');
      var top = el('div', '', 'tile-top');
      var tt = el('div'); tt.appendChild(el('b', 'Plan premium ' + s.plan)); tt.appendChild(el('div', s.licenses + ' licencia' + (s.licenses === 1 ? '' : 's'), 'sm'));
      top.appendChild(tt); top.appendChild(el('span', estado, 'etq st-' + estado.toLowerCase()));
      t.appendChild(top);
      if (activa) t.appendChild(linea(s.cancelAtPeriodEnd ? 'Activa hasta' : 'Próxima renovación', fecha(s.renewsOrEndsAt)));
      t.appendChild(el('p', activa
        ? (s.cancelAtPeriodEnd ? 'No se harán más cobros. Tus licencias siguen activas hasta esa fecha.' : 'Puedes cancelar cuando quieras; conservarás el acceso hasta el final del periodo pagado.')
        : 'Esta suscripción terminó.', 'nota'));
      if (activa) {
        var acc = el('div', '', 'acc');
        if (s.cancelAtPeriodEnd) acc.appendChild(btn('Reanudar renovación', 'sec', function () { post('/billing/resume', { id: s.id }); }));
        else acc.appendChild(btn('Cancelar suscripción', 'peligro', function () { if (confirm('¿Cancelar la renovación? No se harán más cobros y las licencias seguirán activas hasta el final del periodo pagado.')) post('/billing/cancel', { id: s.id }); }));
        t.appendChild(acc);
      }
      box.appendChild(t);
    });
  }

  function drawOrders(list) {
    var box = $('peds'); box.textContent = '';
    $('nPeds').textContent = list.length ? String(list.length) : '';
    if (!list.length) { box.appendChild(el('div', 'Aún no tienes pedidos.', 'empty')); return; }
    list.forEach(function (o) {
      var t = el('div', '', 'tile');
      var top = el('div', '', 'tile-top');
      var tt = el('div'); tt.appendChild(el('b', 'Pedido #' + o.id)); tt.appendChild(el('div', fecha(o.createdAt), 'sm'));
      top.appendChild(tt); top.appendChild(el('span', ESTADO[o.status] || o.status, 'etq st-' + o.status));
      t.appendChild(top);
      var det = el('div', '', 'tl-box');
      if (o.bands) det.appendChild(linea('Banda de monitoreo × ' + o.bands, ''));
      if (o.plan !== 'ninguno') det.appendChild(linea('Licencias ' + o.plan + 'es × ' + o.licenses, ''));
      if (o.tracking) det.appendChild(linea('Guía de envío', o.tracking));
      if (o.refundedCents) det.appendChild(linea('Reembolsado', money(o.refundedCents)));
      det.appendChild(linea('Total', money(o.totalCents), true));
      t.appendChild(det);
      var acc = el('div', '', 'acc');
      if (o.canCancel) acc.appendChild(btn('Cancelar pedido', 'peligro', function () { if (confirm('Se cancelará el pedido y se reembolsará el total.')) post('/shop/orders/' + o.id + '/cancel', {}); }));
      if (acc.childNodes.length) t.appendChild(acc);
      if (o.returnOptions.length) {
        var dt = el('details'); dt.appendChild(el('summary', 'Solicitar devolución o cambio'));
        var sel = el('select'); o.returnOptions.forEach(function (r) { var op = el('option', KIND[r.kind] + ' (hasta el ' + fecha(r.until) + ')'); op.value = r.kind; sel.appendChild(op); });
        var ta = el('textarea'); ta.placeholder = 'Cuéntanos qué pasó (obligatorio si hay defecto o error)';
        dt.appendChild(sel); dt.appendChild(ta);
        dt.appendChild(btn('Enviar solicitud', 'sec', function () { post('/shop/orders/' + o.id + '/return', { kind: sel.value, reason: ta.value }); }));
        t.appendChild(dt);
      }
      box.appendChild(t);
    });
  }

  function post(path, body) {
    msg('');
    return api(path, { method: 'POST', body: JSON.stringify(body) }).then(function (j) { msg(j.message || 'Listo.', 'ok'); load(); }).catch(function (e) { msg(e.message, 'err'); });
  }
  function load() {
    Promise.all([api('/billing/status'), api('/shop/orders')]).then(function (r) {
      $('login').style.display = 'none'; $('panel').style.display = ''; $('salir').style.display = '';
      drawSubs(r[0].subscriptions); drawOrders(r[1]);
    }).catch(function (e) { if (token) msg(e.message, 'err'); });
  }

  $('portal').addEventListener('click', function () {
    api('/billing/portal', { method: 'POST', body: '{}' }).then(function (j) { window.location.href = j.url; }).catch(function (e) { msg(e.message, 'err'); });
  });
  $('fLogin').addEventListener('submit', function (ev) {
    ev.preventDefault(); msg('');
    fetch('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: $('em').value.trim(), password: $('pw').value }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'No se pudo iniciar sesión'); return j; }); })
      .then(function (j) { token = j.token; try { sessionStorage.setItem('yolia_web_token', token); } catch (e) {} $('pw').value = ''; load(); })
      .catch(function (e) { msg(e.message, 'err'); });
  });
  if (token) load();
})();