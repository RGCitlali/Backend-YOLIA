(function () {
  var $ = function (id) { return document.getElementById(id); };
  var money = function (c) {
    var v = c / 100;
    return v.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  };
  var token = null;
  try { token = sessionStorage.getItem('yolia_web_token'); } catch (e) {}

  var PRODUCTOS = {
    banda: {
      eyebrow: 'Banda de monitoreo', titulo: 'Banda de monitoreo YOLIA',
      intro: 'Mide signos vitales, detecta caídas y envía alertas a la familia. Puedes añadir el plan premium si quieres análisis avanzado.',
      tipo: 'consumidor', bands: 1, plan: 'ninguno', lic: 1
    },
    premium: {
      eyebrow: 'Plan premium', titulo: 'Plan premium de YOLIA',
      intro: 'Analítica avanzada, asistente y visualización de estudios médicos. Una licencia por paciente, cancelas cuando quieras.',
      tipo: 'consumidor', bands: 0, plan: 'mensual', lic: 1
    },
    empresa: {
      eyebrow: 'Paquetes para empresas', titulo: 'Paquete para instituciones',
      intro: 'Para hospitales, centros de día, asilos y residencias. Elige cuántas bandas y licencias necesitas.',
      tipo: 'institucion', bands: 10, plan: 'mensual', lic: 10
    }
  };
  var clave = new URLSearchParams(location.search).get('producto');
  var P = PRODUCTOS[clave] || PRODUCTOS.banda;

  var cat = null;
  var S = { tipo: P.tipo, bands: P.bands, plan: P.plan, lic: P.lic, licTocada: false };
  var MAX = 200;

  document.title = P.titulo + ' – YOLIA';
  $('eyebrow').textContent = P.eyebrow;
  $('titulo').textContent = P.titulo;
  $('intro').textContent = P.intro;
  if (token) { $('boxEmail').style.display = 'none'; $('cuentaNota').style.display = ''; }
  if (clave === 'empresa') $('empresaNota').style.display = '';

  function msg(t) { var m = $('msg'); m.textContent = t || ''; m.className = 'msg' + (t ? ' err' : ''); }
  function clamp(v, min) { v = parseInt(v, 10); if (isNaN(v)) v = min; return Math.max(min, Math.min(MAX, v)); }
  function fila(texto, monto) {
    var d = document.createElement('div'); d.className = 'sline';
    var a = document.createElement('span'); a.textContent = texto;
    var b = document.createElement('span'); b.textContent = monto;
    d.appendChild(a); d.appendChild(b); return d;
  }

  function render() {
    if (!cat) return;
    var conLic = S.plan !== 'ninguno';
    var unit = S.plan === 'mensual' ? cat.monthlyCents : cat.annualCents;
    var lic = conLic ? S.lic : 0;
    var totalBandas = S.bands * cat.bandCents, totalLic = lic * (conLic ? unit : 0);

    document.querySelectorAll('#segTipo button').forEach(function (b) { b.classList.toggle('on', b.dataset.tipo === S.tipo); });
    document.querySelectorAll('#segPlan button').forEach(function (b) { b.classList.toggle('on', b.dataset.plan === S.plan); });
    var inst = S.tipo === 'institucion';
    $('hintTipo').textContent = inst
      ? 'Podrás capturar los datos fiscales de la institución en la página de pago.'
      : 'Compra para uso personal, con los derechos que te da la Ley Federal de Protección al Consumidor.';
    $('lPol').setAttribute('href', inst ? 'legal.html#instituciones' : 'legal.html#consumidores');
    $('lPol').textContent = inst ? 'políticas para instituciones (cambios, devoluciones, cancelaciones, garantías y reembolsos)' : 'políticas de cambios, devoluciones, cancelaciones, garantías y reembolsos';
    var R = inst
      ? ['Cancelas sin costo antes del envío, con reembolso total.', 'Puedes devolver bandas sin uso en 15 días naturales (cargo por reposición del 15 %).', 'Si llega con defecto, avisas en 7 días naturales y la reponemos o te devolvemos el precio.', 'Garantía de 12 meses contra defectos de fabricación.']
      : ['Cancelas sin costo antes del envío, con reembolso total.', 'Tienes 5 días hábiles después de la entrega para arrepentirte de la compra.', 'Si llega con defecto, avisas en 7 días naturales y la reponemos o te devolvemos el precio.', 'Garantía de 12 meses contra defectos de fabricación.'];
    var ul = $('resumenPol'); ul.textContent = '';
    R.forEach(function (t) { var li = document.createElement('li'); li.textContent = '✓ ' + t; ul.appendChild(li); });

    $('bands').value = S.bands;
    $('licenses').value = S.lic;
    $('pBanda').textContent = money(cat.bandCents) + ' por banda · pago único';
    $('boxLic').style.display = conLic ? '' : 'none';
    $('hintLic').style.display = conLic ? 'none' : '';
    $('pLic').textContent = conLic ? money(unit) + (S.plan === 'mensual' ? ' al mes' : ' al año') + ' por licencia' : '';

    var ahorro = 1 - cat.annualCents / (cat.monthlyCents * 12);
    $('ahorro').textContent = ahorro > 0.01 ? 'Ahorras ' + Math.round(ahorro * 100) + '%' : '';

    var L = $('lineas'); L.textContent = '';
    if (S.bands > 0) L.appendChild(fila('Banda de monitoreo × ' + S.bands, money(totalBandas)));
    if (conLic) L.appendChild(fila('Plan premium ' + S.plan + ' × ' + lic, money(totalLic)));
    if (!S.bands && !conLic) L.appendChild(fila('Aún no eliges nada', '—'));
    $('total').textContent = money(totalBandas + totalLic);
    $('notaRenov').textContent = conLic
      ? 'El plan premium se renueva solo cada ' + (S.plan === 'mensual' ? 'mes' : 'año') + ' por ' + money(totalLic) + '. Te avisaremos por correo antes de cada renovación y puedes cancelar cuando quieras.'
      : '';
    var acepta = $('terms').checked, hayItems = !(!S.bands && !conLic);
    $('pagar').disabled = !(hayItems && acepta);
    $('accept').classList.toggle('ok', acepta);
    var falta = !hayItems ? 'Elige al menos una banda o una licencia.' : (!acepta ? 'Marca la casilla de aceptación para continuar.' : '');
    $('need').textContent = falta; $('need').style.display = falta ? '' : 'none';
  }
  $('terms').addEventListener('change', function () { if (cat) render(); else $('pagar').disabled = true; });

  document.querySelectorAll('#segTipo button').forEach(function (b) {
    b.addEventListener('click', function () { S.tipo = b.dataset.tipo; render(); });
  });
  document.querySelectorAll('#segPlan button').forEach(function (b) {
    b.addEventListener('click', function () {
      S.plan = b.dataset.plan;
      if (S.plan !== 'ninguno' && !S.licTocada) S.lic = Math.max(1, S.bands);
      render();
    });
  });
  document.querySelectorAll('.stepper button').forEach(function (b) {
    b.addEventListener('click', function () {
      var campo = b.dataset.step, dir = parseInt(b.dataset.dir, 10);
      if (campo === 'bands') {
        S.bands = clamp(S.bands + dir, 0);
        if (S.plan !== 'ninguno' && !S.licTocada) S.lic = Math.max(1, S.bands);
      } else { S.lic = clamp(S.lic + dir, 1); S.licTocada = true; }
      render();
    });
  });
  $('bands').addEventListener('change', function () {
    S.bands = clamp($('bands').value, 0);
    if (S.plan !== 'ninguno' && !S.licTocada) S.lic = Math.max(1, S.bands);
    render();
  });
  $('licenses').addEventListener('change', function () { S.lic = clamp($('licenses').value, 1); S.licTocada = true; render(); });

  fetch('/shop/catalog').then(function (r) { return r.json(); }).then(function (c) { cat = c; MAX = c.maxQty || 200; render(); })
    .catch(function () { msg('No se pudieron cargar los precios. Revisa tu conexión e inténtalo de nuevo.'); });

  $('form').addEventListener('submit', function (ev) {
    ev.preventDefault(); msg('');
    var conLic = S.plan !== 'ninguno', lic = conLic ? S.lic : 0;
    if (!S.bands && !lic) return msg('Elige al menos una banda o una licencia.');
    if (!token && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($('email').value.trim())) return msg('Escribe un correo electrónico válido.');
    if (!$('terms').checked) { $('pagar').disabled = true; return msg('Para continuar, acepta los términos, el aviso de privacidad y las políticas.'); }
    var btn = $('pagar'); btn.disabled = true; btn.textContent = 'Abriendo pago seguro…';
    var headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    fetch('/shop/checkout', {
      method: 'POST', headers: headers,
      body: JSON.stringify({ bands: S.bands, plan: S.plan, licenses: lic, email: $('email').value.trim(), acceptTerms: true, customerType: S.tipo })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        if (!x.ok || !x.j.url) throw new Error(x.j.error || 'No se pudo abrir la página de pago.');
        window.location.href = x.j.url;
      })
      .catch(function (e) { msg(e.message); btn.disabled = false; btn.textContent = 'Continuar al pago seguro'; });
  });
})();