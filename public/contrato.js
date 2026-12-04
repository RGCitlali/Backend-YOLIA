(function () {
  var root = document.getElementById('lista');
  var pre = document.getElementById('preambulo');
  fetch('contrato.txt').then(function (r) { if (!r.ok) throw 0; return r.text(); })
    .then(function (t) { YoliaAcc.render(root, t, { toolbar: true, pre: pre }); })
    .catch(function () { root.textContent = 'No se pudo cargar el contrato. Inténtalo de nuevo más tarde.'; });
})();