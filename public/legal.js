(function () {
  var root = document.getElementById('lista');
  fetch('legal.txt').then(function (r) { if (!r.ok) throw 0; return r.text(); })
    .then(function (t) { YoliaAcc.render(root, t, { toolbar: true }); })
    .catch(function () { root.textContent = 'No se pudo cargar la información legal. Inténtalo de nuevo más tarde.'; });
})();