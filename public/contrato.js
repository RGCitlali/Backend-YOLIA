(function () {
  var root = document.getElementById('lista');
  fetch('contrato.txt').then(function (r) { if (!r.ok) throw 0; return r.text(); })
    .then(function (t) { YoliaAcc.render(root, t, { toolbar: true }); })
    .catch(function () { root.textContent = 'No se pudo cargar el contrato. Inténtalo de nuevo más tarde.'; });
})();