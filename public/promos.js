(function () {
  var root = document.getElementById('promo');
  if (!root) return;

  var money = function (c) { return (c / 100).toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }); };

  // ------ EDITA AQUÍ LAS OFERTAS ------
  // imagen: archivo dentro de public/img/ que se muestra a la derecha del banner.
  function ofertas(cat) {
    var lista = [{
      kicker: 'Para instituciones',
      titulo: 'Los datos de todos tus pacientes, en un solo lugar',
      texto: 'Hospitales, centros de día y asilos: signos vitales, medicación y citas de cada adulto mayor, con la información ordenada. Precio por volumen y factura fiscal.',
      cta: 'Ver paquetes para instituciones', href: 'comprar.html?producto=empresa', imagen: 'img/mockup.png'
    }];
    if (cat && cat.monthlyCents && cat.annualCents) {
      var ahorro = Math.round((1 - cat.annualCents / (cat.monthlyCents * 12)) * 100);
      if (ahorro >= 1) lista.push({
        kicker: 'Plan anual',
        titulo: 'Ahorra ' + ahorro + ' % con el plan anual',
        texto: 'Paga ' + money(cat.annualCents) + ' al año por licencia, en lugar de ' + money(cat.monthlyCents * 12) + ' pagando cada mes. Cancelas cuando quieras.',
        cta: 'Elegir plan anual', href: 'comprar.html?producto=premium', imagen: 'img/otra.png'
      });
    }
    lista.push({
      kicker: 'Para tu familia',
      titulo: 'Empieza gratis con el plan básico',
      texto: 'La aplicación básica no tiene costo. Suma la banda de monitoreo y, cuando lo necesites, el plan premium con análisis avanzado.',
      cta: 'Conocer los planes', href: 'precios.html', imagen: 'img/manga.png'
    });
    return lista;
  }
  // -------------------------------------

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function pintar(list) {
    var slides = list.map(function (o, i) {
      var visual = '<div class="pv"><img src="' + esc(o.imagen) + '" alt="" loading="lazy"></div>';
      return '<article class="slide' + (i === 0 ? ' on' : '') + '" aria-hidden="' + (i === 0 ? 'false' : 'true') + '">' +
        '<div class="pt"><span class="kicker">' + esc(o.kicker) + '</span><h3>' + esc(o.titulo) + '</h3><p>' + esc(o.texto) + '</p>' +
        '<a class="pcta" href="' + esc(o.href) + '" tabindex="' + (i === 0 ? '0' : '-1') + '">' + esc(o.cta) + ' <span aria-hidden="true">&rarr;</span></a></div>' + visual + '</article>';
    }).join('');
    var dots = list.map(function (o, i) { return '<button type="button" class="dot-b' + (i === 0 ? ' on' : '') + '" aria-label="Oferta ' + (i + 1) + '"></button>'; }).join('');
    root.innerHTML = '<div class="slides">' + slides + '</div><div class="dots-b">' + dots + '</div>';

    var items = root.querySelectorAll('.slide'), pts = root.querySelectorAll('.dot-b'), cur = 0, timer = null;
    function ir(n) {
      cur = (n + items.length) % items.length;
      items.forEach(function (s, i) {
        var on = i === cur;
        s.classList.toggle('on', on); s.setAttribute('aria-hidden', on ? 'false' : 'true');
        s.querySelector('.pcta').tabIndex = on ? 0 : -1;
      });
      pts.forEach(function (d, i) { d.classList.toggle('on', i === cur); });
    }
    pts.forEach(function (d, i) { d.addEventListener('click', function () { ir(i); play(); }); });
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    function play() { stop(); if (!reduce && items.length > 1) timer = setInterval(function () { if (!document.hidden) ir(cur + 1); }, 7000); }
    root.addEventListener('mouseenter', stop); root.addEventListener('mouseleave', play);
    root.addEventListener('focusin', stop); root.addEventListener('focusout', play);
    play();
  }

  var hecho = false;
  function iniciar(cat) { if (hecho) return; hecho = true; pintar(ofertas(cat)); }
  setTimeout(function () { iniciar(null); }, 1800);
  fetch('/shop/catalog').then(function (r) { return r.json(); }).then(iniciar).catch(function () { iniciar(null); });
})();