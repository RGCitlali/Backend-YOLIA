(function () {
  var main = document.getElementById('legal');
  fetch('legal.txt').then(function (r) { return r.text(); }).then(function (t) {
    main.textContent = '';
    t.split(/\n\s*\n/).forEach(function (blk) {
      blk = blk.trim(); if (!blk) return;
      var m = blk.match(/^##\s*([a-z]+)\|(.*)$/);
      if (m) { var h = document.createElement('h2'); h.id = m[1]; h.textContent = m[2]; main.appendChild(h); }
      else { var p = document.createElement('p'); p.textContent = blk; main.appendChild(p); }
    });
    if (location.hash) { var e = document.getElementById(location.hash.slice(1)); if (e) e.scrollIntoView(); }
  }).catch(function () { main.textContent = 'No se pudo cargar la información legal.'; });
})();