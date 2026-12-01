// Shared page plumbing for the applied showcases (02 onward): renderer setup with a
// capped pixel ratio, context-loss handling, the no-WebGL poster, the frame loop with
// a one-time step down, the phone readout toggle (see applied-card.js), and the matrix table.
import * as THREE from 'three';

export const $ = (id) => document.getElementById(id);
export const fmt = (n, d = 0) => Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const params = new URLSearchParams(location.search);
export const CAPTURE = params.has('capture');
export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isPhone = matchMedia('(max-width: 760px)').matches || matchMedia('(pointer: coarse)').matches;
export const DPR_CAP = 1.5;  // every screen: sharp enough, and half the pixels of 2×

export function fail(msg) {
  document.body.classList.add('no-webgl');
  const s = $('status');
  s.hidden = false;
  s.textContent = msg;
}

export function makeRenderer(canvas, opts = {}) {
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('no webgl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: CAPTURE, ...opts });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const status = $('status');
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; status.hidden = false; status.textContent = 'The graphics card reset. Restoring the scene…'; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; status.hidden = true; window.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('atoms-webgl-resume')); });
  return { renderer, isLost: () => lost };
}

export function watchSize(stage, renderer, camera, onResize) {
  let dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (w < 2 || h < 2) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    if (onResize) onResize(w, h);
  }
  new ResizeObserver(resize).observe(stage);
  window.addEventListener('resize', resize);
  window.addEventListener('atoms-webgl-resume', resize);
  resize();
  return { resize, stepDown: () => { const floor = Math.min(window.devicePixelRatio || 1, 1.5); if (dpr > floor) { dpr = floor; resize(); return true; } return false; }, dpr: () => dpr };
}

// Frame loop: pauses on a hidden tab or a lost context; measures fps once a second and
// drops the pixel ratio to min(devicePixelRatio, 1.5) if it stays under 30 fps for 3 seconds.
export function runLoop({ frame, isLost, size, onSecond }) {
  let frames = 0, last = performance.now(), prev = performance.now() / 1000, t = 0, slow = 0;
  const state = { fps: 0 };
  function loop() {
    requestAnimationFrame(loop);
    if (isLost() || document.visibilityState === 'hidden') { prev = performance.now() / 1000; return; }
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, now - prev); prev = now; t += dt;
    frame(t, dt);
    frames += 1;
    const ms = performance.now();
    if (ms - last >= 1000) {
      state.fps = (frames * 1000) / (ms - last); frames = 0; last = ms;
      if (state.fps < 30) { slow += 1; if (slow >= 3) size.stepDown(); } else slow = 0;
      if (onSecond) onSecond(state.fps);
      const s = $('status'); if (s.dataset.ready !== '1') { s.dataset.ready = '1'; s.hidden = true; }
    }
  }
  loop();
  return state;
}

export { isCompactReadout, wireCardToggle } from './applied-card.js';

// Fill a 4×4 table (rows as the lessons show them) from column-major elements.
export function fillMatrix(table, e) {
  const body = table.tBodies[0];
  for (let r = 0; r < 4; r += 1) for (let c = 0; c < 4; c += 1) {
    const v = e[c * 4 + r];
    body.rows[r].cells[c].textContent = (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
  }
}

export function ready() { const s = $('status'); s.dataset.ready = '1'; s.hidden = true; }
