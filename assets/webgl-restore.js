/* Shared WebGL restore for lesson and applied pages.
   Safari (and sometimes other browsers) may show a solid black canvas after
   Back from a showcase, because the page was restored from the back-forward
   cache with a discarded or blank WebGL context. pageshow with persisted
   is that restore: reload so the renderer, resize, and animation loop start
   clean. Also listen for webglcontextlost / webglcontextrestored on every
   canvas: prevent the default loss (so a restore can happen), then fire
   resize and a resume event so an in-page loop can redraw. */
(function () {
  const RESUME = 'atoms-webgl-resume';

  function canvases() {
    return document.querySelectorAll('canvas');
  }

  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    if (!document.querySelector('canvas')) return;
    // A restored page can report a live context and still draw black in Safari,
    // so reloading is the reliable fix. persisted is false after the reload.
    location.reload();
  });

  function bind(canvas) {
    if (canvas.dataset.webglRestoreBound === '1') return;
    canvas.dataset.webglRestoreBound = '1';
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      window.dispatchEvent(new Event('resize'));
      window.dispatchEvent(new Event(RESUME));
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (gl && !gl.isContextLost()) {
        const w = canvas.width, h = canvas.height;
        if (w && h) gl.viewport(0, 0, w, h);
      }
    });
  }

  function bindAll() {
    canvases().forEach(bind);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindAll);
  } else {
    bindAll();
  }
  new MutationObserver(bindAll).observe(document.documentElement, { childList: true, subtree: true });
})();
