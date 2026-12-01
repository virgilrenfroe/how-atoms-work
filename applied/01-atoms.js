import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, fmt, params, CAPTURE, reduceMotion, isPhone, fail, makeRenderer, watchSize, runLoop, wireCardToggle, ready } from '../assets/applied-common.js';
import * as MS from '../assets/massspec-core.js';

if (CAPTURE) document.body.classList.add('capture');
wireCardToggle();

const R0 = 30;                     // cm, radius of the lightest isotope's path
const V = 3000;                    // accelerating voltage, volts
const TOTAL = isPhone ? 1800 : 3000;
const IN_FLIGHT = isPhone ? 260 : 600;
const COLS = 2, TILE = 0.3, LAYER = 0.02;   // one tile per ion, four to a layer
const EL_ORDER = ['B', 'C', 'Ne', 'Mg', 'Cl', 'Cu', 'Br'];
const state = { el: EL_ORDER.includes(params.get('el')) ? params.get('el') : 'Cl', fired: 0, landed: [], firing: false, acc: 0 };

// ---------- renderer ----------
const canvas = $('scene'), stage = $('stage');
let renderer, isLost;
try { ({ renderer, isLost } = makeRenderer(canvas)); } catch (e) { fail('This spectrometer needs a browser that can draw 3D graphics. Here is a still of the scene.'); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 1, 800);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 50; controls.maxDistance = 320; controls.maxPolarAngle = 1.45;
function frameCamera(w, h) {
  const portrait = h > w;
  camera.fov = portrait ? 52 : 36;
  camera.position.set(portrait ? 4 : 36, portrait ? 120 : 82, portrait ? 92 : 96);
  controls.target.set(portrait ? 8 : 4, 0, portrait ? -32 : -30);
  camera.updateProjectionMatrix(); controls.update();
}
scene.add(new THREE.HemisphereLight(0xffffff, 0xc4ccd6, 1.7));
const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(40, 120, 80); scene.add(key);

// ---------- instrument ----------
// Ions leave the source moving +x, pass the slit at the origin, and turn through a
// half circle in the magnet (field along y). Each lands at z = −2r on the detector line x = 0.
const bench = new THREE.Mesh(new THREE.BoxGeometry(150, 3, 110), new THREE.MeshStandardMaterial({ color: 0xe9edf1, roughness: 0.8 }));
bench.position.set(10, -6, -32); scene.add(bench);
const steel = new THREE.MeshStandardMaterial({ color: 0xc3c9cf, roughness: 0.35, metalness: 0.5 });
const darkSteel = new THREE.MeshStandardMaterial({ color: 0x5b636c, roughness: 0.45, metalness: 0.4 });
// magnet pole pieces: half discs above and below the flight plane
const pole = (y) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(R0 * 1.25, R0 * 1.25, 3, 64, 1, false, 0, Math.PI), darkSteel); m.position.set(0, y, -R0); m.rotation.y = 0; scene.add(m); return m; };
const poleTop = pole(6); pole(-4.2);
poleTop.material = poleTop.material.clone(); poleTop.material.transparent = true; poleTop.material.opacity = 0.18; poleTop.material.depthWrite = false;
// source and accelerator plates
const source = new THREE.Mesh(new THREE.BoxGeometry(10, 8, 8), steel); source.position.set(-46, 0, 0); scene.add(source);
for (let i = 0; i < 4; i += 1) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8, 8), steel); p.position.set(-36 + i * 7, 0, 0); scene.add(p); }
const slit = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6, 3), darkSteel); slit.position.set(-1.5, 0, 2.2); scene.add(slit);
const slit2 = slit.clone(); slit2.position.z = -2.2; scene.add(slit2);
// detector strip along z at x = 0
const det = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 70), new THREE.MeshStandardMaterial({ color: 0x1f2328, roughness: 0.5 }));
det.position.set(-1.5, -1.6, -2 * R0 - 10); scene.add(det);
const scale = new THREE.Group(); scene.add(scale);
// faint flight paths, one per isotope, so the two arcs read even between ions
const traces = new THREE.Group(); scene.add(traces);
// the detector zoom: a second camera looking across the landing points from the magnet side
const zoomCam = new THREE.PerspectiveCamera(20, 2, 1, 400);
const zoomEl = $('zoom'), zoomWin = $('zoom-win');
const ZOOM_BG = new THREE.Color(0xf4f1ea);
const zoomAim = new THREE.Vector3(); let zoomSpan = 2;
// a 1 cm scale bar laid on the detector, seen only at zoom scale
const ruler = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1), new THREE.MeshBasicMaterial({ color: 0xffffff })); scene.add(ruler);

// ---------- instanced ions in flight and ion piles ----------
const ionGeo = new THREE.IcosahedronGeometry(0.42, 1);
const ions = new THREE.InstancedMesh(ionGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, emissive: 0x000000 }), IN_FLIGHT);
ions.instanceMatrix.setUsage(THREE.DynamicDrawUsage); ions.frustumCulled = false; scene.add(ions);
const PILE_MAX = TOTAL + 8;
const pile = new THREE.InstancedMesh(new THREE.BoxGeometry(TILE * 0.92, LAYER * 0.9, TILE * 0.92), new THREE.MeshStandardMaterial({ roughness: 0.55 }), PILE_MAX);
pile.instanceMatrix.setUsage(THREE.DynamicDrawUsage); pile.frustumCulled = false; scene.add(pile);
const ISO_COLORS = [new THREE.Color(0xd01212), new THREE.Color(0x1f5fd1), new THREE.Color(0x1d8a54)];   // red is the lightest isotope only
const ISO_CSS = ['#d01212', '#1f5fd1', '#1d8a54'];
const flight = [];   // { iso, s }  s = distance travelled along the path
const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), q0 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);

let iso = [], radii = [], B = 0;
function setElement(el) {
  state.el = el; state.fired = 0; state.landed = []; flight.length = 0; state.acc = 0;
  const data = MS.ISOTOPES[el];
  iso = data.iso.map(([A, m, p]) => ({ A, m, p }));
  // choose the field so the lightest isotope runs on R0
  B = Math.sqrt((2 * iso[0].m * MS.U_KG * V) / MS.E_C) / (R0 / 100);
  radii = iso.map((i) => MS.sectorRadius(i.m, V, B) * 100);
  state.landed = iso.map(() => 0);
  buildTraces(); aimZoom();
  for (const b of document.querySelectorAll('#elements button')) b.setAttribute('aria-pressed', String(b.dataset.el === el));
  rows(); drawPiles(); readout();
}
// ion i of the run is assigned by a low-discrepancy sequence, so the piles follow the abundances
function isotopeFor(n) {
  const u = (n * 0.6180339887498949) % 1;
  let c = 0;
  for (let k = 0; k < iso.length; k += 1) { c += iso[k].p / 100; if (u < c) return k; }
  return iso.length - 1;
}
const PRE = 48;   // straight run from source to slit
function pathPoint(k, s, out) {
  if (s < PRE) return out.set(-46 + s, 0, 0);
  const r = radii[k], th = (s - PRE) / r;
  return out.set(r * Math.sin(th), 0, -r + r * Math.cos(th));
}
const pathLen = (k) => PRE + Math.PI * radii[k];
function buildTraces() {
  for (const c of [...traces.children]) { c.geometry.dispose(); traces.remove(c); }
  iso.forEach((_, k) => {
    const pts = [];
    for (let i = 0; i <= 120; i += 1) pts.push(pathPoint(k, PRE + (i / 120) * Math.PI * radii[k], new THREE.Vector3()));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.1, 6), new THREE.MeshBasicMaterial({ color: ISO_COLORS[k % 3], transparent: true, opacity: 0.55 }));
    traces.add(tube);
  });
}
function aimZoom() {
  const zs = radii.map((r) => -2 * r), zc = (Math.min(...zs) + Math.max(...zs)) / 2;
  zoomSpan = Math.max(...zs) - Math.min(...zs);
  zoomAim.set(-1.5, 1.8, zc); zoomCam.position.set(34, 11, zc); zoomCam.lookAt(zoomAim);
  ruler.position.set(-1.5 + 1.2, -0.85, zc + zoomSpan / 2 + 1.4);
  const d = radii.map((r) => 2 * r);
  $('zoom-cap').innerHTML = 'radius ' + iso.map((i, k) => `<span style="color:${ISO_CSS[k % 3]}"><sup>${i.A}</sup>${state.el}</span> ${fmt(radii[k], 1)}`).join(' · ')
    + ` cm<br>${iso.length > 2 ? 'neighbours' : 'piles'} ${fmt(d[1] - d[0], 1)} cm apart on the detector`;
}
function renderZoom() {
  if (!zoomWin || zoomEl.hidden) return;
  const r = zoomWin.getBoundingClientRect(), c = canvas.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return;
  const x = r.left - c.left, y = c.bottom - r.bottom, w = r.width, h = r.height;
  zoomCam.aspect = w / h;
  // the zoom follows the tallest pile, so the first few ions already read as two piles
  const tall = Math.max(...state.landed) / (COLS * COLS) * LAYER;
  const half = Math.max(1.1, tall * 0.62 + 0.4, (zoomSpan / 2 + 0.9) / zoomCam.aspect);
  zoomAim.y = -0.9 + Math.max(0.6, tall * 0.5); zoomCam.position.y = zoomAim.y + 9; zoomCam.lookAt(zoomAim);
  zoomCam.fov = 2 * Math.atan(half / zoomCam.position.distanceTo(zoomAim)) * 180 / Math.PI; zoomCam.updateProjectionMatrix();
  const bg = scene.background; scene.background = ZOOM_BG; poleTop.visible = false; traces.visible = false; ions.visible = false;
  renderer.setScissorTest(true); renderer.setScissor(x, y, w, h); renderer.setViewport(x, y, w, h);
  renderer.render(scene, zoomCam);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, c.width, c.height);
  scene.background = bg; poleTop.visible = true; traces.visible = true; ions.visible = true;
}
function pileBase(k) { return new THREE.Vector3(-1.5, -0.9, -2 * radii[k]); }
function drawPiles() {
  let n = 0;
  for (let k = 0; k < iso.length; k += 1) {
    const base = pileBase(k);
    for (let i = 0; i < state.landed[k] && n < PILE_MAX; i += 1) {
      const layer = Math.floor(i / (COLS * COLS)), cell = i % (COLS * COLS);
      v3.set(base.x + ((cell % COLS) - 1) * TILE, base.y + layer * LAYER, base.z + (Math.floor(cell / COLS) - 1) * TILE);
      m4.compose(v3, q0, one); pile.setMatrixAt(n, m4); pile.setColorAt(n, ISO_COLORS[k % 3]); n += 1;
    }
  }
  pile.count = n; pile.instanceMatrix.needsUpdate = true; if (pile.instanceColor) pile.instanceColor.needsUpdate = true;
}

// ---------- spectrum plot ----------
const plot = $('plot'), pg = plot.getContext('2d');
function drawPlot() {
  const W = plot.width, H = plot.height, L = 70, R = W - 24, T = 26, Bt = H - 46;
  pg.fillStyle = '#fff'; pg.fillRect(0, 0, W, H);
  const lo = iso[0].A - 1.5, hi = iso[iso.length - 1].A + 1.5;
  const X = (mz) => L + ((mz - lo) / (hi - lo)) * (R - L);
  const total = state.landed.reduce((a, b) => a + b, 0);
  const yMax = Math.max(8, ...state.landed, ...iso.map((i) => (total * i.p) / 100)) * 1.45;   // tall bars at every stage of a run
  const Y = (c) => Bt - (c / yMax) * (Bt - T);
  pg.strokeStyle = '#e3e7eb'; pg.lineWidth = 1;
  for (let k = 1; k <= 4; k += 1) { const y = Bt - (k / 4) * (Bt - T); pg.beginPath(); pg.moveTo(L, y); pg.lineTo(R, y); pg.stroke(); }
  pg.strokeStyle = '#1a1f1a'; pg.lineWidth = 2; pg.beginPath(); pg.moveTo(L, T - 10); pg.lineTo(L, Bt); pg.lineTo(R, Bt); pg.stroke();
  pg.fillStyle = '#4a524a'; pg.font = '20px Space Mono, monospace'; pg.textAlign = 'center';
  for (let a = Math.ceil(lo); a <= hi; a += 1) { pg.fillText(String(a), X(a), Bt + 24); pg.beginPath(); pg.moveTo(X(a), Bt); pg.lineTo(X(a), Bt + 6); pg.stroke(); }
  pg.fillText('m/z', R - 20, H - 4);
  iso.forEach((i, k) => {
    const x = X(i.m), c = state.landed[k];
    pg.strokeStyle = ISO_CSS[k % 3]; pg.lineWidth = 16; pg.beginPath(); pg.moveTo(x, Bt); pg.lineTo(x, Y(c)); pg.stroke();
    // expected height tick from natural abundance
    pg.strokeStyle = 'rgba(26,31,26,.35)'; pg.setLineDash([5, 5]); pg.lineWidth = 2;
    const e = (total * i.p) / 100; pg.beginPath(); pg.moveTo(x - 26, Y(e)); pg.lineTo(x + 26, Y(e)); pg.stroke(); pg.setLineDash([]);
    pg.fillStyle = '#1a1f1a'; pg.font = '700 22px Space Mono, monospace';
    pg.fillText(fmt(c), x, Math.min(Y(c), Y(e)) - 30);
    pg.fillStyle = '#1a1f1a'; pg.font = '18px Space Mono, monospace';
    pg.fillText(`${i.A}${state.el} ${fmt(i.p, i.p < 1 ? 2 : 1)}%`, x, Math.min(Y(c), Y(e)) - 8);
  });
  pg.textAlign = 'left';
}

// ---------- readout ----------
function rows() {
  const Z = MS.ISOTOPES[state.el].Z;
  $('iso-rows').innerHTML = iso.map((i, k) => `<tr><td>${state.el}-${i.A}</td><td>${Z} · ${MS.neutrons(state.el, i.A)}</td><td>${fmt(i.m, 3)}</td><td>${fmt(i.p, 2)}%</td><td id="c${k}">0</td></tr>`).join('');
}
function readout() {
  const total = state.landed.reduce((a, b) => a + b, 0);
  state.landed.forEach((c, k) => { const td = $(`c${k}`); if (td) td.textContent = total ? `${fmt(c)} · ${fmt((100 * c) / total, 1)}%` : '0'; });
  $('r-avg').textContent = `${fmt(MS.averageMass(state.el), 3)} u`;
  $('r-std').textContent = `${MS.ISOTOPES[state.el].standard} u`;
  $('r-vb').textContent = `${fmt(V / 1000, 2)} kV · ${fmt(B, 3)} T`;
  const hk = iso.length - 1;
  $('r-r1-label').innerHTML = `<sup>${iso[hk].A}</sup>${state.el} radius${iso.length > 2 ? ', heaviest' : ''}`;
  $('r-r1').textContent = `${fmt(radii[hk], 1)} cm`;
  $('p-total').textContent = `${fmt(total)} ions`;
  $('t-el').textContent = `${state.el} · Z ${MS.ISOTOPES[state.el].Z}`;
  $('t-n').textContent = fmt(total);
  const big = [...state.landed].sort((a, b) => b - a);
  $('t-ratio').textContent = big[1] ? `${fmt(big[0] / big[1], 2)} : 1` : '—';
  drawPlot();
}

// ---------- element buttons ----------
const seg = $('elements');
seg.innerHTML = EL_ORDER.map((el) => `<button type="button" data-el="${el}" aria-pressed="false">${el}</button>`).join('');
seg.addEventListener('click', () => { if (idle) { idle = false; state.firing = false; } }, { capture: true });
seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; setElement(b.dataset.el); if (reduceMotion) { fillInstant(); render(); } });

// ---------- loop ----------
const size = watchSize(stage, renderer, camera, frameCamera);
const render = () => { controls.update(); renderer.render(scene, camera); renderZoom(); };
function fillInstant() {
  state.landed = iso.map(() => 0);
  for (let n = 0; n < TOTAL; n += 1) state.landed[isotopeFor(n)] += 1;
  state.fired = TOTAL; drawPiles(); readout(); poseFlight(true);
}
function poseFlight(frozen = false) {
  let n = 0;
  if (frozen) {
    // a still: a steady beam spread along each isotope's path
    for (let k = 0; k < iso.length && n < IN_FLIGHT; k += 1) {
      const share = Math.max(6, Math.round((IN_FLIGHT * iso[k].p) / 100));
      for (let j = 0; j < share && n < IN_FLIGHT; j += 1) {
        pathPoint(k, (j / share) * pathLen(k), v3); m4.compose(v3, q0, one); ions.setMatrixAt(n, m4); ions.setColorAt(n, ISO_COLORS[k % 3]); n += 1;
      }
    }
  } else {
    for (const f of flight) { pathPoint(f.k, f.s, v3); m4.compose(v3, q0, one); ions.setMatrixAt(n, m4); ions.setColorAt(n, ISO_COLORS[f.k % 3]); n += 1; }
  }
  ions.count = n; ions.instanceMatrix.needsUpdate = true; if (ions.instanceColor) ions.instanceColor.needsUpdate = true;
}
// Before anyone presses a button a slow pilot beam runs: ions curve through the magnet and
// the two piles build at 3 to 1, then the run clears and starts again.
let idle = false, idleWait = 0;
const IDLE_RUN_S = 16, IDLE_GAP_S = 3;
function step(dt) {
  const speed = 90;            // cm per second on screen
  if (idle && state.fired >= TOTAL && !flight.length) {
    idleWait += dt;
    if (idleWait > IDLE_GAP_S) { idleWait = 0; setElement(state.el); state.firing = true; }
  }
  if (state.firing && state.fired < TOTAL) {
    state.acc += dt * (TOTAL / (idle ? IDLE_RUN_S : 9));   // a full run takes about 9 s
    while (state.acc >= 1 && state.fired < TOTAL && flight.length < IN_FLIGHT) {
      flight.push({ k: isotopeFor(state.fired), s: Math.random() * 4 }); state.fired += 1; state.acc -= 1;
    }
  }
  let landed = false;
  for (let i = flight.length - 1; i >= 0; i -= 1) {
    const f = flight[i]; f.s += speed * dt;
    if (f.s >= pathLen(f.k)) { state.landed[f.k] += 1; flight.splice(i, 1); landed = true; }
  }
  if (state.fired >= TOTAL && !flight.length && state.firing) { state.firing = false; if (!idle) $('fire').textContent = 'Fire again'; }
  if (landed) { drawPiles(); readout(); }
  poseFlight();
}
$('fire').addEventListener('click', () => { idle = false; }, { capture: true });
$('fire').addEventListener('click', () => {
  if (reduceMotion) { fillInstant(); render(); return; }
  setElement(state.el); state.firing = true; $('fire').textContent = 'Firing…';
});

setElement(state.el);
if (reduceMotion || (CAPTURE && params.has('full'))) {
  fillInstant();
  controls.enableDamping = false;
  controls.addEventListener('change', render);
  window.addEventListener('resize', () => requestAnimationFrame(render));
  window.addEventListener('atoms-webgl-resume', render);
  render(); ready();
} else {
  if (params.has('fire')) { state.firing = true; }
  else if (!params.has('ready')) { idle = true; state.firing = true; }
  runLoop({ isLost, size, frame: (t, dt) => { step(dt); controls.update(); renderer.render(scene, camera); renderZoom(); } });
}
window.__ready = true;
