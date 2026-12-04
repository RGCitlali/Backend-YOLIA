(function () {
  var page = (location.pathname.split('/').pop() || 'index.html').replace('.html', '') || 'index';
  var activo = { index: 'plataforma', legal: 'legales', contrato: 'contrato', precios: 'precios', comprar: 'precios', nosotros: 'nosotros' }[page] || '';

  var LINKS = [
    ['plataforma', 'index.html', 'Plataforma'],
    ['legales', 'legal.html', 'Aspectos legales'],
    ['nosotros', 'nosotros.html', 'Nosotros'],
    ['contrato', 'contrato.html', 'Contrato'],
    ['precios', 'precios.html', 'Precios y planes']
  ];

  var nav = LINKS.map(function (l) {
    return '<a href="' + l[1] + '"' + (l[0] === activo ? ' class="on"' : '') + '>' + l[2] + '</a>';
  }).join('');

  var header =
    '<header class="site-header" id="sh"><div class="wrap bar">' +
    '<a class="brand" href="index.html" aria-label="YOLIA, inicio"><img src="img/logo.png" alt="YOLIA"></a>' +
    '<nav class="nav" aria-label="Principal">' + nav + '</nav>' +
    '<a class="btn-login" href="cuenta.html">Iniciar sesión</a>' +
    '<button class="burger" id="burger" type="button" aria-label="Abrir menú" aria-expanded="false">' +
    '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>' +
    '</div></header>';

  var footer =
    '<footer class="site-footer"><div class="wrap">' +
    '<div class="foot">' +
    '<div><a class="brand" href="index.html"><img src="img/logo.png" alt="YOLIA"></a>' +
    '<p>Tecnología que cuida, acompaña y conecta.</p></div>' +
    '<div><h4>YOLIA</h4><a href="index.html">Plataforma</a><a href="precios.html">Precios y planes</a><a href="cuenta.html">Iniciar sesión</a></div>' +
    // '<div><h4>Información</h4><a href="legal.html#terminos">Términos y condiciones</a><a href="legal.html#privacidad">Aviso de privacidad</a>' +
    '<div><h4>Información</h4><a href="nosotros.html">Nosotros</a><a href="legal.html#terminos">Términos y condiciones</a>' +
    '<a href="legal.html#consumidores">Políticas para consumidores</a><a href="legal.html#instituciones">Políticas para instituciones</a><a href="contrato.html">Contrato institucional</a><a href="mailto:yolia_contacto@gmail.com">yolia_contacto@gmail.com</a></div>' +
    '</div><div class="copy">© 2026 YOLIA. Todos los derechos reservados. Rioverde, San Luis Potosí, México.</div>' +
    '</div></footer>';

  var h = document.getElementById('site-header');
  var f = document.getElementById('site-footer');
  if (h) h.outerHTML = header;
  if (f) f.outerHTML = footer;

  // Si el logo aún no se ha subido, se muestra una marca de texto.
  document.querySelectorAll('.brand img').forEach(function (img) {
    img.addEventListener('error', function () {
      var fb = document.createElement('span');
      fb.className = 'brand-fb';
      fb.innerHTML = '<i>Y</i>YOLIA';
      img.replaceWith(fb);
    });
    if (img.complete && img.naturalWidth === 0) img.dispatchEvent(new Event('error'));
  });

  var sh = document.getElementById('sh'), b = document.getElementById('burger');
  if (b && sh) {
    b.addEventListener('click', function () {
      var abierto = sh.classList.toggle('open');
      b.setAttribute('aria-expanded', abierto ? 'true' : 'false');
    });
  }
})();