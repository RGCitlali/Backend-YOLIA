(function () {
  // Duplica los iconos para que el carrusel avance sin cortes.
  var t = document.getElementById('track');
  if (t) t.innerHTML += t.innerHTML;
})();