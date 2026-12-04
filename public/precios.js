(function () {
  // Muestra los mismos precios que se cobran (vienen del servidor).
  function money(c) {
    var v = c / 100;
    return v.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  }
  fetch('/shop/catalog').then(function (r) { return r.json(); }).then(function (c) {
    var map = { band: c.bandCents, monthly: c.monthlyCents };
    document.querySelectorAll('[data-price]').forEach(function (e) {
      var v = map[e.getAttribute('data-price')];
      if (v) {
        var t = money(v), cur = document.createElement('span');
        cur.className = 'cur'; cur.textContent = '$';
        e.textContent = ''; e.appendChild(cur); e.appendChild(document.createTextNode(t.replace(/^\$/, '')));
      }
    });
    var a = document.querySelector('[data-annual]');
    if (a && c.annualCents) a.textContent = 'o ' + money(c.annualCents) + ' al año';
  }).catch(function () { /* se quedan los precios de la página */ });
})();