// Tilt the periodic table like a city map as the pointer moves. Skipped for reduced motion and touch.
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(hover: hover)').matches) return;
  var t = document.getElementById('ptable'); if (!t) return;
  addEventListener('pointermove', function (e) {
    var x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
    t.style.setProperty('--tx', (-16 - y * 10).toFixed(2) + 'deg');
    t.style.setProperty('--ty', (x * 10).toFixed(2) + 'deg');
  }, { passive: true });
})();
