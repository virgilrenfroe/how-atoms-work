import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, fmt, params, CAPTURE, reduceMotion, isPhone, fail, makeRenderer, watchSize, runLoop, wireCardToggle, ready } from '../assets/applied-common.js';
import * as P from '../assets/pool-core.js';

if (CAPTURE) document.body.classList.add('capture');
wireCardToggle();

const CA = 0.1, VA = 25, CB = 0.1;              // mol/L, mL
const PLAY_S = 14;
const clampPool = (x) => Math.min(8.4, Math.max(7.5, x));
const state = {
  vb: params.has('vb') ? Math.min(50, Math.max(0, Number(params.get('vb')))) : 0, playing: -1,
  pool: params.has('pp') ? clampPool(Number(params.get('pp'))) : 7.9, feeding: !params.has('pp'), idle: !params.has('pp'),
};

const ions = (vb) => {
  const ph = P.titrationPH(CA, VA / 1000, CB, vb / 1000), h = P.hFromPH(ph);
  return { ph, h, oh: P.KW / h };
};

const canvas = $('scene'), stage = $('stage');
let renderer, isLost;
try { ({ renderer, isLost } = makeRenderer(canvas)); } catch (e) { fail('This pool controller needs a browser that can draw 3D graphics. Here is a still of the scene.'); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 600);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 20; controls.maxDistance = 200;
function frameCamera(w, h) {
  const portrait = h > w;
  camera.fov = portrait ? 52 : 36;
  camera.position.set(portrait ? 2 : -8, portrait ? 40 : 34, portrait ? 92 : 74);
  controls.target.set(portrait ? 2 : 0, portrait ? -9 : -6, portrait ? -14 : -16);
  camera.updateProjectionMatrix(); controls.update();
}
scene.add(new THREE.HemisphereLight(0xffffff, 0xbfdbe2, 1.5));
const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(30, 60, 40); scene.add(key);

// ---------- the pool (hero backdrop): coping, tiled basin, water ----------
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o });
const POOL = { x0: -46, x1: 46, z0: -86, z1: -36, y: -6, depth: 7 };
const deck = new THREE.Mesh(new THREE.BoxGeometry(150, 1, 120), mat(0xe9e4da)); deck.position.set(0, -11.5, -34); scene.add(deck);
const coping = mat(0xf6f3ee);
const pw = POOL.x1 - POOL.x0, pd = POOL.z1 - POOL.z0, cx = (POOL.x0 + POOL.x1) / 2, cz = (POOL.z0 + POOL.z1) / 2;
for (const [w, d, x, z] of [[pw + 4, 2, cx, POOL.z0 - 1], [pw + 4, 2, cx, POOL.z1 + 1], [2, pd, POOL.x0 - 1, cz], [2, pd, POOL.x1 + 1, cz]]) {
  const c = new THREE.Mesh(new THREE.BoxGeometry(w, 5.5, d), coping); c.position.set(x, -8.3, z); scene.add(c);
}
const water = new THREE.Mesh(new THREE.BoxGeometry(pw, 4.6, pd), new THREE.MeshPhysicalMaterial({ color: 0x7fd3e6, roughness: 0.08, transparent: true, opacity: 0.72 }));
water.position.set(cx, -8.6, cz); scene.add(water);
// tile lane lines on the floor of the pool, instanced
const lanes = new THREE.InstancedMesh(new THREE.BoxGeometry(pw - 6, 0.2, 0.9), mat(0x2b5f86), 4);
for (let i = 0; i < 4; i += 1) { const m = new THREE.Matrix4().makeTranslation(cx, -10.8, POOL.z0 + (i + 0.5) * pd / 4); lanes.setMatrixAt(i, m); }
scene.add(lanes);

// ---------- equipment pad: return pipe, probe flow cell, controller, acid feed ----------
const pad = new THREE.Mesh(new THREE.BoxGeometry(44, 1.2, 20), mat(0xd7d3cb)); pad.position.set(-4, -10.6, 4); scene.add(pad);
const pvc = mat(0xf2f2ef, { roughness: 0.4 });
const pipeAlong = (x0, x1, y, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, x1 - x0, 24), pvc); m.rotation.z = Math.PI / 2; m.position.set((x0 + x1) / 2, y, z); scene.add(m); };
pipeAlong(-24, 22, -8, 0);                            // return line
{ const m = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 36, 24), pvc); m.rotation.x = Math.PI / 2; m.position.set(22, -8, -18); scene.add(m);
  const elbow = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 14), pvc); elbow.position.set(22, -8, 0); scene.add(elbow); }  // ... back to the pool wall
const riser = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 4, 20), pvc); riser.position.set(0, -6, 0); scene.add(riser);
// the probe flow cell: a clear cylinder with the sample water and its ions
const CELL_R = 4.6, CELL_H = 11, CELL_Y = 1.5;
const glass = new THREE.MeshPhysicalMaterial({ color: 0xf4fcff, roughness: 0.04, transmission: 0.6, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
const cell = new THREE.Mesh(new THREE.CylinderGeometry(CELL_R, CELL_R, CELL_H, 64, 1, true), glass); cell.position.y = CELL_Y; scene.add(cell);
const sample = new THREE.Mesh(new THREE.CylinderGeometry(CELL_R - 0.15, CELL_R - 0.15, CELL_H - 0.6, 48), new THREE.MeshPhysicalMaterial({ color: 0xbfe9f2, roughness: 0.1, transparent: true, opacity: 0.2, depthWrite: false }));
sample.position.y = CELL_Y; scene.add(sample);
for (const y of [CELL_Y - CELL_H / 2, CELL_Y + CELL_H / 2]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(CELL_R + 0.5, CELL_R + 0.5, 0.9, 48), mat(0x30373d, { roughness: 0.35 })); cap.position.y = y; scene.add(cap); }
const probe = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 11, 20), mat(0x23282c, { roughness: 0.3 })); probe.position.set(0, CELL_Y + 4, 0); scene.add(probe);
const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 14), new THREE.MeshPhysicalMaterial({ color: 0xe9f5f7, roughness: 0.05, transparent: true, opacity: 0.85 })); bulb.position.set(0, CELL_Y - 1.6, 0); scene.add(bulb);
// controller with a live display
const box = new THREE.Mesh(new THREE.BoxGeometry(11, 13, 3.2), mat(0xfafafa, { roughness: 0.4 })); box.position.set(10, 3, -4); scene.add(box);
const post = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 10, 12), mat(0x9aa3aa)); post.position.set(10, -5.5, -4); scene.add(post);
const lcd = document.createElement('canvas'); lcd.width = 320; lcd.height = 220;
const lg = lcd.getContext('2d'), lcdTex = new THREE.CanvasTexture(lcd); lcdTex.colorSpace = THREE.SRGBColorSpace;
const screen = new THREE.Mesh(new THREE.PlaneGeometry(9, 6.2), new THREE.MeshBasicMaterial({ map: lcdTex })); screen.position.set(10, 4.6, -2.38); scene.add(screen);
const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, CELL_Y + 9.5, 0), new THREE.Vector3(4, CELL_Y + 12, -2), new THREE.Vector3(8, 9.5, -3.8)]), 24, 0.25, 8), mat(0x2a2f33)); scene.add(cable);
// acid feed: a carboy, a peristaltic pump, a feed line to an injection fitting downstream of the probe
const carboy = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 10, 32), mat(0xf3f1e8, { roughness: 0.6 })); carboy.position.set(-15, -5, 6); scene.add(carboy);
const capC = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 1.4, 20), mat(0x2b5f86)); capC.position.set(-15, 0.6, 6); scene.add(capC);
const band = new THREE.Mesh(new THREE.CylinderGeometry(3.65, 3.65, 2.2, 32, 1, true), mat(0xf0c419, { roughness: 0.5 })); band.position.set(-15, -4, 6); scene.add(band);
const pump = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.2, 3), mat(0x5b646b, { roughness: 0.4 })); pump.position.set(-8, -7.6, 7); scene.add(pump);
const head = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.8, 24), mat(0xe6e8ea)); head.rotation.x = Math.PI / 2; head.position.set(-8, -7.4, 8.6); scene.add(head);
const feedCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-15, 1.2, 6), new THREE.Vector3(-12, 3, 7), new THREE.Vector3(-8, -5.2, 8.7), new THREE.Vector3(-2, -4, 6), new THREE.Vector3(6, -6.2, 1.2)]);
const feed = new THREE.Mesh(new THREE.TubeGeometry(feedCurve, 60, 0.28, 8), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1, transparent: true, opacity: 0.55 })); scene.add(feed);
const slugs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.32, 10, 8), mat(0xe8c95a, { roughness: 0.2 }), 8);
slugs.frustumCulled = false; scene.add(slugs);

// ---------- ions in the probe cell: red H3O+ (the one red), blue OH-; each dot the same mol/L ----------
const PER_DOT = 2.5e-9;                                    // mol/L per dot
const MAX_OH = isPhone ? 700 : 1100;
const hMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 1), new THREE.MeshStandardMaterial({ color: 0xd01212, roughness: 0.3 }), 60);
const ohMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshStandardMaterial({ color: 0x1f6fd6, roughness: 0.35 }), MAX_OH);
[hMesh, ohMesh].forEach((m) => { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; scene.add(m); });
let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const slots = Array.from({ length: MAX_OH + 60 }, () => ({ r: (CELL_R - 0.6) * Math.sqrt(rnd()), a: rnd() * 6.283, u: rnd(), w: rnd() * 6.283 }));
const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
const poolIons = (p) => { const h = P.hFromPH(p); return { h, oh: P.KW / h, nh: Math.min(60, Math.round(h / PER_DOT)), no: Math.min(MAX_OH, Math.round(P.KW / h / PER_DOT)) }; };
function pose(clock) {
  const { nh, no } = poolIons(state.pool);
  const place = (mesh, n, off) => {
    for (let i = 0; i < n; i += 1) {
      const s = slots[i + off], a = s.a + clock * (0.5 + s.u * 0.4);
      v3.set(Math.cos(a) * s.r, CELL_Y - CELL_H / 2 + 0.6 + s.u * (CELL_H - 1.2) + Math.sin(clock * 1.3 + s.w) * 0.15, Math.sin(a) * s.r);
      m4.compose(v3, q, one); mesh.setMatrixAt(i, m4);
    }
    mesh.count = n; mesh.instanceMatrix.needsUpdate = true;
  };
  place(hMesh, nh, MAX_OH); place(ohMesh, no, 0);
  let n = 0;
  if (state.feeding) for (let i = 0; i < 6; i += 1) { feedCurve.getPointAt((clock * 0.35 + i / 6) % 1, v3); m4.compose(v3, q, one); slugs.setMatrixAt(n++, m4); }
  slugs.count = n; slugs.instanceMatrix.needsUpdate = true;
  head.rotation.y = state.feeding ? clock * 4 : head.rotation.y;
  drawLcd();
}
function drawLcd() {
  lg.fillStyle = '#dfe9dc'; lg.fillRect(0, 0, 320, 220);
  lg.fillStyle = '#1a1f1a'; lg.font = '700 26px "Space Mono", monospace'; lg.fillText('pH', 22, 46);
  lg.font = '700 92px "Space Mono", monospace'; lg.fillText(state.pool.toFixed(2), 22, 140);
  lg.font = '700 24px "Space Mono", monospace'; lg.fillText(state.feeding ? 'ACID FEED ON' : 'set 7.50  hold', 22, 194);
  lcdTex.needsUpdate = true;
}
// ---------- the curve ----------
const plot = $('plot'), g = plot.getContext('2d');
function drawPlot(vb) {
  const W = plot.width, H = plot.height, L = 60, R = 20, T = 14, B = 44;
  const X = (v) => L + (v / 50) * (W - L - R), Y = (p) => T + (1 - p / 14) * (H - T - B);
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(20,40,50,.14)'; g.lineWidth = 1;
  for (let p = 0; p <= 14; p += 2) { g.beginPath(); g.moveTo(L, Y(p)); g.lineTo(W - R, Y(p)); g.stroke(); }
  g.fillStyle = 'rgba(20,40,50,.7)'; g.font = '700 22px "Space Mono", monospace';
  for (let p = 0; p <= 14; p += 2) g.fillText(String(p), 10, Y(p) + 8);
  for (let v = 0; v <= 50; v += 10) g.fillText(String(v), X(v) - 12, H - 14);
  g.fillText('pool 7.2–7.8', L + 10, Y(7.8) - 8);
  // pool band 7.2–7.8
  g.fillStyle = 'rgba(31,111,214,.12)'; g.fillRect(L, Y(7.8), W - L - R, Y(7.2) - Y(7.8));
  g.strokeStyle = '#1a1f1a'; g.lineWidth = 3; g.beginPath();
  for (let v = 0; v <= 50; v += 0.05) { const p = ions(v).ph; if (v === 0) g.moveTo(X(v), Y(p)); else g.lineTo(X(v), Y(p)); }
  g.stroke();
  const p = ions(vb).ph;
  $('plot-ph').innerHTML = `<span class="unit">pH</span> ${fmt(p, 2)} at ${fmt(vb, 1)} <span class="unit">mL</span>`;   // pH and mL keep their case under the uppercase header
  g.fillStyle = '#1a1f1a'; g.beginPath(); g.arc(X(vb), Y(p), 8, 0, 6.283); g.fill();
  g.setLineDash([6, 6]); g.strokeStyle = 'rgba(20,40,50,.45)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(X(25), T); g.lineTo(X(25), H - B); g.stroke(); g.setLineDash([]);
}

// ---------- readouts ----------
const VOL = 50000;
function readTitration() {
  const vb = state.vb, { ph, h, oh } = ions(vb);
  $('vb').value = vb; $('vb-val').textContent = `${fmt(vb, 1)} mL`;
  $('r-ph').textContent = fmt(ph, 2);
  $('r-ions').textContent = `${P.sci(h)} · ${P.sci(oh)}`;
}
function readPool() {
  const pp = Math.round(state.pool * 100) / 100, { h, oh, nh, no } = poolIons(pp);
  $('pp').value = pp; $('pp-val').textContent = fmt(pp, 2); $('t-pp').textContent = fmt(pp, 2);
  $('t-feed').textContent = state.feeding ? 'acid feed on' : 'holding';
  $('r-pions').textContent = `${P.sci(h)} · ${P.sci(oh)}`;
  $('r-dots').textContent = `${fmt(nh)} · ${fmt(no)}`;
  if (pp <= 7.5) { $('r-dose').textContent = 'none, at 7.5'; $('r-nobuf').textContent = 'none'; }
  else {
    $('r-dose').textContent = `${fmt(P.acidToReach(pp, 7.5, 100) * VOL / P.MURIATIC_M, 2)} L`;
    $('r-nobuf').textContent = `${fmt(P.unbufferedAcid(pp, 7.5) * VOL / P.MURIATIC_M * 1000, 2)} mL`;
  }
}
const readout = () => { readTitration(); readPool(); };
$('vb').addEventListener('input', (e) => { state.vb = Number(e.target.value); state.playing = -1; readTitration(); drawPlot(state.vb); });
$('pp').addEventListener('input', (e) => { state.idle = false; state.feeding = false; state.pool = clampPool(Number(e.target.value)); readPool(); if (still) { pose(0); render(); } });

const size = watchSize(stage, renderer, camera, frameCamera);
const render = () => { controls.update(); renderer.render(scene, camera); };
$('play').addEventListener('click', () => {
  if (reduceMotion) { state.vb = 50; readTitration(); drawPlot(50); return; }
  state.playing = 0; $('play').textContent = 'Run it again';
});
readout(); drawPlot(state.vb);
const still = reduceMotion || (CAPTURE && params.has('still'));
if (still) {
  pose(0);
  controls.enableDamping = false;
  controls.addEventListener('change', () => renderer.render(scene, camera));
  window.addEventListener('resize', () => requestAnimationFrame(render));
  window.addEventListener('atoms-webgl-resume', render);
  render(); ready();
} else {
  if (params.has('play')) state.playing = 0;
  let acc = 0;
  runLoop({
    isLost, size,
    frame: (t, dt) => {
      if (state.idle) {
        // the controller's cycle, sped up: dose 7.9 → 7.5, then the pool drifts back up (CO₂ leaves the water)
        if (state.feeding) { state.pool -= 0.07 * dt; if (state.pool <= 7.5) { state.pool = 7.5; state.feeding = false; } }
        else { state.pool += 0.03 * dt; if (state.pool >= 7.9) { state.pool = 7.9; state.feeding = true; } }
      }
      if (state.playing >= 0) {
        state.playing += dt;
        const u = Math.min(1, state.playing / PLAY_S);
        state.vb = 25 + 25 * Math.sign(2 * u - 1) * Math.abs(2 * u - 1) ** 2.2;
        if (u >= 1) state.playing = -1;
      }
      acc += dt;
      if (acc > 0.12) { acc = 0; readPool(); if (state.playing >= 0 || state.vb !== Number($('vb').value)) { readTitration(); drawPlot(state.vb); } }
      pose(t);
      controls.update(); renderer.render(scene, camera);
    },
  });
}
window.__ready = true;
