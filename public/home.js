(function () {
  // Duplica los iconos para que el carrusel avance sin cortes.
  var t = document.getElementById('track');
  if (t) t.innerHTML += t.innerHTML;

  // ---- Notificaciones flotantes sobre la imagen ----
  var box = document.getElementById('chips');
  if (!box) return;

  var I = {
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    gauge: '<path d="M4.5 17a8.5 8.5 0 1 1 15 0"/><path d="M12 15l3.6-4.4"/><circle cx="12" cy="15.2" r="1.1"/>',
    alert: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4"/><path d="M12 17.2h.01"/>',
    pulse: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.4"/><path d="M17.2 14.4a5 5 0 0 1 4.3 5.1"/>',
    shield: '<path d="M12 3l7 3v5c0 5-3.2 8.5-7 10-3.8-1.5-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/>',
    drop: '<path d="M12 3s6 6.2 6 10.5a6 6 0 0 1-12 0C6 9.2 12 3 12 3z"/><path d="M9.5 14a2.6 2.6 0 0 0 2.5 2.4"/>',
    temp: '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/><path d="M12 9v7"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'
  };
  var MSG = [
    ['heart', 'Frecuencia cardiaca', '72 lpm'],
    ['bell', 'Tu familia recibe', 'alertas al instante'],
    ['gauge', 'Alerta de presión alta', '148/95 mmHg'],
    ['alert', 'Caída detectada', 'Aviso enviado a tu familia'],
    ['pulse', 'Seguimiento remoto', 'en tiempo real'],
    ['trend', 'Alertas predictivas', 'Cambios detectados a tiempo'],
    ['users', 'Conexión directa', 'con cuidadores y médicos'],
    ['shield', 'Detección temprana', 'de riesgos médicos'],
    ['file', 'Historial clínico', 'a un toque de distancia'],
    ['drop', 'Oxigenación', '97 %'],
    ['temp', 'Temperatura', '36.6 °C']
  ];
  var ZONES = ['tl', 'mr', 'bl', 'tr', 'ml', 'br'];
  var SIZES = [1, 1.06, 1.12, 1.17];
  var LIFE = 5600;       // cuánto dura cada aviso en pantalla (ms)
  var active = [];
  var lastMsg = [], lastZone = null, timer = null;

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function make(msg, zone, size) {
    var el = document.createElement('div');
    el.className = 'chip z-' + zone;
    el.style.setProperty('--s', size);
    el.innerHTML = '<span class="dot"><svg viewBox="0 0 24 24">' + I[msg[0]] + '</svg></span><span>' + msg[1] + '<b>' + msg[2] + '</b></span>';
    return el;
  }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) {            // sin animación: dos avisos fijos
    [[MSG[0], 'bl'], [MSG[1], 'tr']].forEach(function (x) {
      var e = make(x[0], x[1], 1); e.className += ' still'; box.appendChild(e);
    });
    return;
  }

  function quitar(c) {
    if (c.gone) return; c.gone = true;
    c.el.classList.add('bye');
    setTimeout(function () {
      if (c.el.parentNode) c.el.parentNode.removeChild(c.el);
      active = active.filter(function (x) { return x !== c; });
    }, 650);
  }

  function aparecer() {
    var usadas = active.map(function (c) { return c.zone; });
    var zonas = ZONES.filter(function (z) { return usadas.indexOf(z) < 0 && z !== lastZone; });
    var msgs = MSG.filter(function (m) { return lastMsg.indexOf(m) < 0 && !active.some(function (c) { return c.msg === m; }); });
    if (!zonas.length || !msgs.length) return;
    var zone = pick(zonas), msg = pick(msgs);
    lastZone = zone; lastMsg.push(msg); if (lastMsg.length > 5) lastMsg.shift();
    var el = make(msg, zone, pick(SIZES));
    var c = { el: el, zone: zone, msg: msg, gone: false };
    el.addEventListener('click', function () { quitar(c); });
    box.appendChild(el);
    active.push(c);
    setTimeout(function () { quitar(c); }, LIFE + Math.random() * 900);
  }

  // Siempre hay 2 avisos; de vez en cuando aparece un tercero (nunca más).
  function ciclo() {
    var vivos = active.filter(function (c) { return !c.gone; }).length;
    if (!document.hidden) {
      if (vivos < 2) aparecer();
      else if (vivos < 3 && Math.random() < 0.25) aparecer();
    }
    timer = setTimeout(ciclo, 1500 + Math.random() * 1200);
  }

  setTimeout(aparecer, 500);
  setTimeout(aparecer, 1900);
  timer = setTimeout(ciclo, 3200);
})();