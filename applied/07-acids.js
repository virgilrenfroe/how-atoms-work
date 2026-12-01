import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, fmt, params, CAPTURE, reduceMotion, isPhone, fail, makeRenderer, watchSize, runLoop, wireCardToggle, ready } from '../assets/applied-common.js';
import * as P from '../assets/pool-core.js';

if (CAPTURE) document.body.classList.add('capture');
wireCardToggle();

const CA = 0.1, VA = 25, CB = 0.1;              // mol/L, mL
const MAX_DOTS = isPhone ? 1600 : 4000;          // dots at 0.100 M
const PER_DOT = CA / MAX_DOTS;                   // mol/L per dot
const PLAY_S = 14;
const state = { vb: params.has('vb') ? Math.min(50, Math.max(0, Number(params.get('vb')))) : 0, playing: -1, pool: 7.9 };

const ions = (vb) => {
  const ph = P.titrationPH(CA, VA / 1000, CB, vb / 1000), h = P.hFromPH(ph);
  return { ph, h, oh: P.KW / h };
};

const canvas = $('scene'), stage = $('stage');
let renderer, isLost;
try { ({ renderer, isLost } = makeRenderer(canvas)); } catch (e) { fail('This beaker needs a browser that can draw 3D graphics. Here is a still of the scene.'); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 500);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 20; controls.maxDistance = 140;
function frameCamera(w, h) {
  const portrait = h > w;
  camera.fov = portrait ? 52 : 34;
  camera.position.set(portrait ? 0 : -4, portrait ? 16 : 16, portrait ? 88 : 66);
  controls.target.set(portrait ? 0 : -6, portrait ? 2 : 6, 0);
  camera.updateProjectionMatrix(); controls.update();
}
scene.add(new THREE.HemisphereLight(0xffffff, 0xbfdbe2, 1.5));
const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(30, 50, 40); scene.add(key);

// beaker, liquid, stir bar, burette
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xf2fbff, roughness: 0.04, transmission: 0.6, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
const beaker = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 18, 64, 1, true), glassMat); beaker.position.y = 0; scene.add(beaker);
const base = new THREE.Mesh(new THREE.CircleGeometry(9, 64), glassMat); base.rotation.x = -Math.PI / 2; base.position.y = -9; scene.add(base);
const liquid = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 8.8, 1, 64), new THREE.MeshPhysicalMaterial({ color: 0xd8eef5, roughness: 0.1, transparent: true, opacity: 0.22, depthWrite: false }));
scene.add(liquid);
const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 3.2, 6, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
bar.rotation.z = Math.PI / 2; bar.position.y = -8.4; scene.add(bar);
const plate = new THREE.Mesh(new THREE.BoxGeometry(24, 1.6, 22), new THREE.MeshStandardMaterial({ color: 0xdfe5e8, roughness: 0.5 })); plate.position.y = -9.9; scene.add(plate);
const burette = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 26, 24, 1, true), glassMat); burette.position.set(0, 26, 0); scene.add(burette);
const tip = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.5, 24, 1, true), glassMat); tip.rotation.x = Math.PI; tip.position.set(0, 11.8, 0); scene.add(tip);
const tap = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.6, 0.6), new THREE.MeshStandardMaterial({ color: 0x2c7bb6 })); tap.position.set(0, 13.6, 0); scene.add(tap);
const baseCol = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1, 24), new THREE.MeshStandardMaterial({ color: 0xbfd9f2, transparent: true, opacity: 0.55 })); scene.add(baseCol);
const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshStandardMaterial({ color: 0xa9cbe8, roughness: 0.1 }), 6);
drops.frustumCulled = false; scene.add(drops);

// thousands of instanced ions, each dot the same mol/L
const ionGeo = new THREE.IcosahedronGeometry(0.22, 1);
const hMesh = new THREE.InstancedMesh(ionGeo, new THREE.MeshStandardMaterial({ color: 0xd01212, roughness: 0.35 }), MAX_DOTS);
const ohMesh = new THREE.InstancedMesh(ionGeo, new THREE.MeshStandardMaterial({ color: 0x1f6fd6, roughness: 0.35 }), MAX_DOTS);
[hMesh, ohMesh].forEach((m) => { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; scene.add(m); });
let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const slots = Array.from({ length: MAX_DOTS * 2 }, () => ({ r: 8.4 * Math.sqrt(rnd()), a: rnd() * 6.283, u: rnd(), w: rnd() * 6.283 }));
const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
function levelFor(vb) { return -8.6 + 7 + (vb / 50) * 7; }   // liquid top: 25 mL → about the bottom third, 75 mL → 2/3 up
function pose(vb, clock) {
  const { h, oh } = ions(vb);
  const top = levelFor(vb), depth = top + 8.6;
  liquid.scale.y = depth; liquid.position.y = -8.6 + depth / 2;
  baseCol.scale.y = 20 * (1 - vb / 50) + 0.01; baseCol.position.y = 14.5 + baseCol.scale.y / 2;
  const nh = Math.min(MAX_DOTS, Math.round(h / PER_DOT)), no = Math.min(MAX_DOTS, Math.round(oh / PER_DOT));
  const place = (mesh, n, off) => {
    for (let i = 0; i < n; i += 1) {
      const s = slots[i + off], a = s.a + clock * (0.6 + s.u * 0.4) * (1 - 0.6 * s.r / 8.4);
      v3.set(Math.cos(a) * s.r, -8.4 + s.u * (depth - 0.4) + Math.sin(clock * 1.3 + s.w) * 0.12, Math.sin(a) * s.r);
      m4.compose(v3, q, one); mesh.setMatrixAt(i, m4);
    }
    mesh.count = n; mesh.instanceMatrix.needsUpdate = true;
  };
  place(hMesh, nh, 0); place(ohMesh, no, MAX_DOTS);
  bar.rotation.y = clock * 6;
  return { nh, no };
}
function poseDrops(clock, on) {
  let n = 0;
  if (on) for (let i = 0; i < 3; i += 1) {
    const f = ((clock * 1.6 + i / 3) % 1);
    v3.set(0, 10.4 - f * (10.4 - levelFor(state.vb)), 0); m4.compose(v3, q, one); drops.setMatrixAt(n++, m4);
  }
  drops.count = n; drops.instanceMatrix.needsUpdate = true;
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
  $('plot-ph').textContent = `pH ${fmt(p, 2)} at ${fmt(vb, 1)} mL`;
  g.fillStyle = '#d01212'; g.beginPath(); g.arc(X(vb), Y(p), 8, 0, 6.283); g.fill();
  g.setLineDash([6, 6]); g.strokeStyle = 'rgba(208,18,18,.6)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(X(25), T); g.lineTo(X(25), H - B); g.stroke(); g.setLineDash([]);
}

// ---------- readouts ----------
const sci = (x) => { const e = Math.floor(Math.log10(x)); return `${fmt(x / 10 ** e, 1)}e${e}`; };
function readout() {
  const vb = state.vb, { ph, h, oh } = ions(vb);
  const nh = Math.min(MAX_DOTS, Math.round(h / PER_DOT)), no = Math.min(MAX_DOTS, Math.round(oh / PER_DOT));
  $('vb').value = vb; $('vb-val').textContent = `${fmt(vb, 1)} mL`; $('t-vb').textContent = fmt(vb, 1);
  $('r-ph').textContent = fmt(ph, 2); $('t-ph').textContent = fmt(ph, 2);
  $('r-ions').textContent = `${sci(h)} · ${sci(oh)}`;
  $('r-dots').textContent = `${fmt(nh)} · ${fmt(no)}`;
  const pp = state.pool, VOL = 50000;
  $('pp-val').textContent = fmt(pp, 1);
  if (pp <= 7.5) { $('r-dose').textContent = 'none, already at 7.5'; $('r-nobuf').textContent = '—'; }
  else {
    const molPerL = P.acidToReach(pp, 7.5, 100), litres = molPerL * VOL / P.MURIATIC_M;
    $('r-dose').textContent = `${fmt(litres, 2)} L`;
    const pure = (P.hFromPH(7.5) - P.hFromPH(pp)) * VOL / P.MURIATIC_M;   // unbuffered: just add the H+ difference
    $('r-nobuf').textContent = `${fmt(pure * 1000, 2)} mL`;
  }
}
$('vb').addEventListener('input', (e) => { state.vb = Number(e.target.value); state.playing = -1; readout(); drawPlot(state.vb); if (reduceMotion) { pose(state.vb, 0); render(); } });
$('pp').addEventListener('input', (e) => { state.pool = Number(e.target.value); readout(); });

const size = watchSize(stage, renderer, camera, frameCamera);
const render = () => { controls.update(); renderer.render(scene, camera); };
$('play').addEventListener('click', () => {
  if (reduceMotion) { state.vb = 50; readout(); drawPlot(50); pose(50, 0); render(); return; }
  state.playing = 0; $('play').textContent = 'Run it again';
});
readout(); drawPlot(state.vb);
const still = reduceMotion || (CAPTURE && params.has('vb'));
if (still) {
  pose(state.vb, 0); poseDrops(0, false);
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
      if (state.playing >= 0) {
        state.playing += dt;
        // slow through the jump so the crash in red dots is visible
        const u = Math.min(1, state.playing / PLAY_S);
        state.vb = 25 + 25 * Math.sign(2 * u - 1) * Math.abs(2 * u - 1) ** 2.2;
        acc += dt; if (acc > 0.1) { acc = 0; readout(); drawPlot(state.vb); }
        if (u >= 1) { state.playing = -1; readout(); drawPlot(state.vb); }
      }
      pose(state.vb, t); poseDrops(t, state.playing >= 0);
      controls.update(); renderer.render(scene, camera);
    },
    onSecond: (fps) => { $('fps').textContent = `${Math.round(fps)} fps`; },
  });
}
window.__ready = true;
