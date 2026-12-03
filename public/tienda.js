(function () {
  var $ = function (id) { return document.getElementById(id); };
  var cat = null;
  var money = function (c) { return (c / 100).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' }); };
  var token = null;
  try { token = sessionStorage.getItem('yolia_web_token'); } catch (e) {}

  function msg(text, kind) { var m = $('msg'); m.textContent = text || ''; m.className = 'msg' + (text ? ' ' + kind : ''); }
  function num(id) { var v = parseInt($(id).value, 10); return isNaN(v) ? 0 : v; }

  function render() {
    if (!cat) return;
    var plan = $('plan').value, bands = num('bands'), lic = plan === 'ninguno' ? 0 : num('licenses');
    var unit = plan === 'mensual' ? cat.monthlyCents : cat.annualCents;
    $('boxLic').style.display = plan === 'ninguno' ? 'none' : '';
    $('pBanda').textContent = money(cat.bandCents) + ' por banda';
    $('pLic').textContent = plan === 'ninguno' ? '' : money(unit) + (plan === 'mensual' ? ' al mes' : ' al año') + ' por licencia';
    $('total').textContent = money(bands * cat.bandCents + lic * (plan === 'ninguno' ? 0 : unit));
    $('notaRenov').textContent = plan === 'ninguno' ? '' :
      'La licencia se renueva sola cada ' + (plan === 'mensual' ? 'mes' : 'año') + ' por ' + money(lic * unit) +
      '. Te avisaremos por correo antes de cada renovación y puedes cancelar cuando quieras; no se harán más cobros.';
  }

  $('bands').addEventListener('input', function () { if ($('plan').value !== 'ninguno' && !$('licenses').dataset.tocada) $('licenses').value = Math.max(1, num('bands')); render(); });
  $('licenses').addEventListener('input', function () { $('licenses').dataset.tocada = '1'; render(); });
  $('plan').addEventListener('change', render);

  fetch('/shop/catalog').then(function (r) { return r.json(); }).then(function (c) { cat = c; render(); })
    .catch(function () { msg('No se pudo cargar el catálogo. Revisa tu conexión e inténtalo de nuevo.', 'err'); });

  $('form').addEventListener('submit', function (ev) {
    ev.preventDefault(); msg('');
    var plan = $('plan').value, bands = num('bands'), lic = plan === 'ninguno' ? 0 : num('licenses');
    if (bands === 0 && lic === 0) return msg('Elige al menos una banda o una licencia.', 'err');
    if (!token && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($('email').value.trim())) return msg('Escribe un correo electrónico válido.', 'err');
    if (!$('terms').checked) return msg('Debes aceptar los términos, el aviso de privacidad y las políticas para continuar.', 'err');
    $('pagar').disabled = true; $('pagar').textContent = 'Abriendo pago seguro…';
    var headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    fetch('/shop/checkout', {
      method: 'POST', headers: headers,
      body: JSON.stringify({
        bands: bands, plan: plan, licenses: lic, email: $('email').value.trim(), acceptTerms: true,
        customerType: document.querySelector('input[name=tipo]:checked').value
      })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        if (!x.ok || !x.j.url) throw new Error(x.j.error || 'No se pudo abrir la página de pago.');
        window.location.href = x.j.url;
      })
      .catch(function (e) { msg(e.message, 'err'); $('pagar').disabled = false; $('pagar').textContent = 'Continuar al pago seguro'; });
  });
})();