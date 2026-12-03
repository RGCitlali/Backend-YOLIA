(function () {
  var id = new URLSearchParams(location.search).get('session_id');
  var t = document.getElementById('titulo'), x = document.getElementById('texto');
  var intentos = 0;
  function ok() { t.textContent = 'Pago confirmado'; x.textContent = 'Gracias por tu compra. Prepararemos tu pedido y te avisaremos cuando salga el envío.'; }
  function tick() {
    intentos++;
    fetch('/shop/checkout-status?session_id=' + encodeURIComponent(id || ''))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j.status && j.status !== 'pendiente' && j.status !== 'cancelado') return ok();
        if (j.status === 'cancelado') { t.textContent = 'El pago no se completó'; x.textContent = 'No se hizo ningún cargo. Puedes intentarlo de nuevo desde la tienda.'; return; }
        if (intentos < 15) setTimeout(tick, 2000);
        else { t.textContent = 'Pago en proceso'; x.textContent = 'Aún no vemos la confirmación. Si ya pagaste, llegará a tu correo en unos minutos.'; }
      })
      .catch(function () { if (intentos < 15) setTimeout(tick, 3000); });
  }
  if (id) tick(); else { t.textContent = 'Gracias'; x.textContent = ''; }
})();