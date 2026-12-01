import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, fmt, params, CAPTURE, reduceMotion, isPhone, fail, makeRenderer, watchSize, runLoop, wireCardToggle, ready } from '../assets/applied-common.js';
import * as AB from '../assets/airbag-core.js';
import { N_A } from '../assets/constants-core.js';

if (CAPTURE) document.body.classList.add('capture');
wireCardToggle();

const END_MS = 80, TRIGGER_MS = 15, CONTACT_MS = 52;
const SLOWMO = 100;                 // 80 ms plays over 8 s
const N_GAS = isPhone ? 1400 : 3600;
const N_PELLET = isPhone ? 120 : 260;
const MPH30 = 30 * 0.44704;         // m/s, exact mph conversion
const PULSE_MS = 100;               // modeled half-sine barrier pulse

const state = { ms: 0, playing: false, litres: AB.DRIVER_BAG_L, tempC: 25 };
$('vol').value = state.litres.toFixed(1);

// modeled crash pulse: half sine of duration T with Δv = 30 mph → peak = π Δv / (2T)
const PEAK_G = (Math.PI * MPH30) / (2 * PULSE_MS / 1000) / 9.80665;
const decelG = (ms) => (ms >= 0 && ms <= PULSE_MS ? PEAK_G * Math.sin((Math.PI * ms) / PULSE_MS) : 0);
const fillAt = (ms) => AB.fillFraction(ms - TRIGGER_MS);

// ---------- renderer ----------
const canvas = $('scene'), stage = $('stage');
let renderer, isLost;
try { ({ renderer, isLost } = makeRenderer(canvas)); } catch (e) { fail('This test cell needs a browser that can draw 3D graphics. Here is a still of the scene.'); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 1, 1000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.enablePan = false;
controls.minDistance = 90; controls.maxDistance = 420;
controls.minAzimuthAngle = -1.1; controls.maxAzimuthAngle = 1.1; controls.maxPolarAngle = 1.75;
function frameCamera(w, h) {
  const portrait = h > w;
  camera.fov = portrait ? 50 : 34;
  camera.position.set(portrait ? 30 : 60, portrait ? 30 : 34, portrait ? 300 : 230);
  controls.target.set(portrait ? 22 : 8, portrait ? 4 : 12, 0);
  camera.updateProjectionMatrix(); controls.update();
}
scene.add(new THREE.HemisphereLight(0xffffff, 0xc9c6bd, 1.7));
const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(60, 120, 160); scene.add(sun);

// ---------- crash-lab backdrop: grid board used for high-speed film ----------
const gridCanvas = document.createElement('canvas'); gridCanvas.width = 1024; gridCanvas.height = 512;
{
  const g = gridCanvas.getContext('2d');
  g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, 1024, 512);
  for (let x = 0; x <= 1024; x += 32) { g.fillStyle = x % 160 === 0 ? '#2a2a2a' : '#c9c9c2'; g.fillRect(x, 0, x % 160 === 0 ? 3 : 1.5, 512); }
  for (let y = 0; y <= 512; y += 32) { g.fillStyle = y % 160 === 0 ? '#2a2a2a' : '#c9c9c2'; g.fillRect(0, y, 1024, y % 160 === 0 ? 3 : 1.5); }
  g.fillStyle = '#1a1a1a'; g.font = '700 22px Space Mono, monospace';
  for (let x = 0; x <= 1024; x += 160) g.fillText(String(x / 32 * 10), x + 6, 28);
}
const gridTex = new THREE.CanvasTexture(gridCanvas); gridTex.colorSpace = THREE.SRGBColorSpace; gridTex.anisotropy = 4;
const board = new THREE.Mesh(new THREE.PlaneGeometry(320, 160), new THREE.MeshStandardMaterial({ map: gridTex, roughness: 0.9 }));
board.position.set(10, 30, -70); scene.add(board);
const floorM = new THREE.Mesh(new THREE.PlaneGeometry(400, 220), new THREE.MeshStandardMaterial({ color: 0xdedbd2, roughness: 0.95 }));
floorM.rotation.x = -Math.PI / 2; floorM.position.y = -48; scene.add(floorM);

// ---------- quadrant target texture (crash-test photo markers) ----------
function targetTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#ffd400'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#111';
  g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const tgtMat = new THREE.MeshBasicMaterial({ map: targetTex() });
const addTarget = (parent, x, y, z, s = 7, ry = 0) => { const m = new THREE.Mesh(new THREE.CircleGeometry(s / 2, 32), tgtMat); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m; };

// ---------- vehicle parts: column, wheel, module ----------
const car = new THREE.Group(); scene.add(car);
const dark = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.55 });
const metal = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.35, metalness: 0.6 });
const column = new THREE.Mesh(new THREE.CylinderGeometry(4, 5, 70, 20), dark);
column.rotation.z = Math.PI / 2 + 0.45; column.position.set(-38, -2, 0); car.add(column);
const wheelG = new THREE.Group(); wheelG.position.set(-6, 14, 0); wheelG.rotation.z = -0.45 + Math.PI / 2; car.add(wheelG);
const rim = new THREE.Mesh(new THREE.TorusGeometry(19, 2.2, 16, 64), dark); rim.rotation.y = Math.PI / 2; wheelG.add(rim);
const hub = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 5, 32), dark); hub.rotation.z = Math.PI / 2; wheelG.add(hub);
for (const a of [0, 2.4, 3.9]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(2.5, 18, 3), dark); sp.position.set(0, Math.cos(a) * 11, Math.sin(a) * 11); sp.rotation.x = -a; wheelG.add(sp); }
// inflator canister, cut away so the pellets show
const can = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 3.4, 32, 1, true, 0, Math.PI * 1.4), metal);
can.rotation.z = Math.PI / 2; can.position.x = 3.6; wheelG.add(can);
// NaN3 pellets, instanced
const pellets = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.42, 0.35, 10), new THREE.MeshStandardMaterial({ color: 0xece8de, roughness: 0.7 }), N_PELLET);
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const pelletM = [];
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1);
for (let i = 0; i < N_PELLET; i += 1) {
  const r = 4.6 * Math.sqrt(rnd()), th = rnd() * Math.PI * 2;
  v.set(2.4 + rnd() * 2.4, r * Math.cos(th), r * Math.sin(th));
  q.setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3));
  pelletM.push(new THREE.Matrix4().compose(v.clone(), q.clone(), s3));
}
pellets.frustumCulled = false; wheelG.add(pellets);

// ---------- bag: fabric skin + instanced N2 ----------
const bagMat = new THREE.MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.85, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false });
const bag = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), bagMat); wheelG.add(bag);
const seams = new THREE.Mesh(new THREE.SphereGeometry(1.002, 24, 12), new THREE.MeshBasicMaterial({ color: 0x9a978c, wireframe: true, transparent: true, opacity: 0.35 }));
bag.add(seams);
const n2Geo = (() => {
  const a = new THREE.IcosahedronGeometry(0.55, 1); a.translate(0.5, 0, 0);
  const b = new THREE.IcosahedronGeometry(0.55, 1); b.translate(-0.5, 0, 0);
  const pos = new Float32Array([...a.toNonIndexed().attributes.position.array, ...b.toNonIndexed().attributes.position.array]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
})();
const gas = new THREE.InstancedMesh(n2Geo, new THREE.MeshStandardMaterial({ color: 0x2f5bd3, roughness: 0.4 }), N_GAS);
gas.instanceMatrix.setUsage(THREE.DynamicDrawUsage); gas.frustumCulled = false; wheelG.add(gas);
const gasHome = [], gasSpin = [];
for (let i = 0; i < N_GAS; i += 1) {
  // uniform point inside a unit sphere
  let x, y, z; do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; } while (x * x + y * y + z * z > 1);
  gasHome.push(new THREE.Vector3(x, y, z)); gasSpin.push(new THREE.Vector3(rnd() * 6.28, rnd() * 6.28, rnd() * 9 + 3));
}
// the bag is an oblate ellipsoid: depth 0.55 × radius. Its volume sets its radius.
const bagRadius = (litres) => Math.cbrt((litres * 1000) / ((4 / 3) * Math.PI * 0.55));

// ---------- dummy ----------
const dummy = new THREE.Group(); scene.add(dummy);
const skin = new THREE.MeshStandardMaterial({ color: 0xe9a23b, roughness: 0.6 });
const suit = new THREE.MeshStandardMaterial({ color: 0x3d4652, roughness: 0.8 });
const head = new THREE.Mesh(new THREE.SphereGeometry(10, 40, 28), skin); head.scale.set(1, 1.15, 0.95); head.position.set(0, 52, 0); dummy.add(head);
const neck = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4, 10, 16), skin); neck.position.set(2, 39, 0); dummy.add(neck);
const torso = new THREE.Mesh(new THREE.BoxGeometry(22, 44, 34), suit); torso.position.set(6, 12, 0); torso.geometry.translate(0, 0, 0); dummy.add(torso);
const arm = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 38, 12), suit); arm.position.set(-14, 16, 16); arm.rotation.z = 1.2; dummy.add(arm);
addTarget(head, 0, 1, 9.6, 6);
addTarget(torso, 0, 8, 17.2, 8);
const dummyX0 = 64;
dummy.position.set(dummyX0, -14, 0);

// ---------- timeline plot ----------
const plot = $('plot'), pg = plot.getContext('2d');
function drawPlot() {
  const W = plot.width, H = plot.height, L = 64, R = W - 70, T = 18, B = H - 42;
  pg.clearRect(0, 0, W, H); pg.fillStyle = '#ffffff'; pg.fillRect(0, 0, W, H);
  const X = (ms) => L + (ms / END_MS) * (R - L);
  pg.strokeStyle = '#e2e2dc'; pg.lineWidth = 1;
  for (let ms = 0; ms <= END_MS; ms += 10) { pg.beginPath(); pg.moveTo(X(ms), T); pg.lineTo(X(ms), B); pg.stroke(); }
  pg.fillStyle = '#4a524a'; pg.font = '20px Space Mono, monospace'; pg.textAlign = 'center';
  for (let ms = 0; ms <= END_MS; ms += 20) pg.fillText(`${ms}`, X(ms), H - 14);
  pg.textAlign = 'left';
  // trigger → full window
  pg.fillStyle = 'rgba(208,18,18,0.08)'; pg.fillRect(X(TRIGGER_MS), T, X(TRIGGER_MS + AB.FILL_MS) - X(TRIGGER_MS), B - T);
  pg.fillStyle = '#d01212'; pg.font = '700 20px Space Mono, monospace';
  pg.fillText('30 ms fill', X(TRIGGER_MS) + 6, T + 22);
  // deceleration (g)
  const gMax = 25;
  pg.strokeStyle = '#1a1f1a'; pg.lineWidth = 3; pg.beginPath();
  for (let ms = 0; ms <= END_MS; ms += 0.5) { const y = B - (decelG(ms) / gMax) * (B - T); ms ? pg.lineTo(X(ms), y) : pg.moveTo(X(ms), y); }
  pg.stroke();
  // bag volume (L)
  const vMax = 160;
  pg.strokeStyle = '#d01212'; pg.lineWidth = 4; pg.beginPath();
  for (let ms = 0; ms <= END_MS; ms += 0.5) { const y = B - (fillAt(ms) * state.litres / vMax) * (B - T); ms ? pg.lineTo(X(ms), y) : pg.moveTo(X(ms), y); }
  pg.stroke();
  pg.font = '700 19px Space Mono, monospace';
  pg.fillStyle = '#1a1f1a'; pg.fillText(`sensor g (peak ${fmt(PEAK_G, 1)})`, X(52), B - (decelG(52) / gMax) * (B - T) - 12);
  pg.fillStyle = '#d01212'; pg.fillText(`bag ${fmt(state.litres, 1)} L`, X(TRIGGER_MS + AB.FILL_MS) + 8, B - (state.litres / vMax) * (B - T) + 26);
  // trigger + contact markers
  pg.strokeStyle = '#1a1f1a'; pg.setLineDash([6, 6]); pg.lineWidth = 2;
  for (const [ms, label] of [[TRIGGER_MS, 'trigger'], [CONTACT_MS, 'occupant']]) {
    pg.beginPath(); pg.moveTo(X(ms), T); pg.lineTo(X(ms), B); pg.stroke();
    pg.fillStyle = '#1a1f1a'; pg.font = '18px Space Mono, monospace'; pg.fillText(label, X(ms) + 5, B - 8);
  }
  pg.setLineDash([]);
  // playhead
  pg.strokeStyle = '#d01212'; pg.lineWidth = 3; pg.beginPath(); pg.moveTo(X(state.ms), T - 6); pg.lineTo(X(state.ms), B + 4); pg.stroke();
  pg.strokeStyle = '#1a1f1a'; pg.lineWidth = 2; pg.strokeRect(L, T, R - L, B - T);
  pg.fillStyle = '#4a524a'; pg.font = '18px Space Mono, monospace'; pg.fillText('ms', R + 10, H - 14);
}

// ---------- readout ----------
function sizing() { return AB.azideFor(state.litres, state.tempC + 273.15); }
function readout() {
  const s = sizing();
  $('vol-out').textContent = `${fmt(state.litres, 1)} L`;
  $('temp-out').textContent = `${fmt(state.tempC, 0)} °C`;
  $('r-n2').textContent = `${fmt(s.nN2, 2)} mol`;
  $('r-naz').textContent = `${fmt(s.nAzide, 2)} mol`;
  $('r-mm').textContent = `${fmt(AB.M_NAN3, 2)} g/mol`;
  $('r-g').textContent = `${fmt(s.grams, 1)} g`;
  $('r-na').textContent = `${fmt(s.gramsNa, 1)} g`;
  const per = (s.nN2 * N_A) / N_GAS;
  const e = Math.floor(Math.log10(per));
  $('r-dot').textContent = `${fmt(per / 10 ** e, 1)} × 10^${e} N₂`;
  const chk = AB.gasFrom(130, 273.15);
  $('r-check').textContent = `${fmt(chk.nN2, 2)} mol · ${fmt(chk.litres, 1)} L`;
  $('t-g').textContent = fmt(s.grams, 0);
  $('t-ms').textContent = `${fmt(state.ms, 0)} ms`;
  $('t-l').textContent = fmt(fillAt(state.ms) * state.litres, 0);
  $('p-now').textContent = `${fmt(state.ms, 1)} ms · ${fmt(fillAt(state.ms) * state.litres, 1)} L`;
  drawPlot();
}

// ---------- pose at a time ----------
function pose(ms, clock = 0) {
  const f = fillAt(ms);
  const rFull = bagRadius(state.litres);
  const r = Math.max(0.01, rFull * Math.cbrt(f));
  bag.visible = f > 0.001;
  bag.scale.set(0.55 * r, r, r);
  bag.position.set(4 + 0.55 * r, 0, 0);
  // pellets burn in proportion to gas made: mass is conserved
  const burnt = Math.round(f * N_PELLET);
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < N_PELLET; i += 1) pellets.setMatrixAt(i, i < burnt ? zero : pelletM[i]);
  pellets.instanceMatrix.needsUpdate = true;
  // gas: the first f·N dots exist; each lives inside the current bag
  const live = Math.round(f * N_GAS);
  gas.count = live;
  for (let i = 0; i < live; i += 1) {
    const h = gasHome[i], sp = gasSpin[i];
    v.set(4 + 0.55 * r * (1 + h.x) * 0.98, r * h.y * 0.96, r * h.z * 0.96);
    q.setFromEuler(new THREE.Euler(sp.x + clock * sp.z, sp.y + clock * sp.z * 0.7, 0));
    m4.compose(v, q, s3);
    gas.setMatrixAt(i, m4);
  }
  gas.instanceMatrix.needsUpdate = true;
  // occupant keeps moving as the car stops; the full bag catches the head
  const u = Math.min(1, ms / CONTACT_MS);
  const lean = 26 * u * u + (ms > CONTACT_MS ? Math.min(8, (ms - CONTACT_MS) * 0.35) : 0);
  dummy.position.x = dummyX0 - lean;
  dummy.rotation.z = Math.min(0.28, lean / 120);
  head.position.x = -Math.min(6, lean * 0.16);
}

// ---------- controls ----------
const size = watchSize(stage, renderer, camera, frameCamera);
const render = () => { controls.update(); renderer.render(scene, camera); };
function setMs(ms) { state.ms = Math.max(0, Math.min(END_MS, ms)); pose(state.ms); readout(); }
$('crash').addEventListener('click', () => {
  if (reduceMotion) { setMs(state.ms >= END_MS - 1 ? 0 : 60); render(); return; }
  state.ms = 0; state.playing = true; $('crash').textContent = 'Run it again';
});
$('vol').addEventListener('input', (e) => { state.litres = Number(e.target.value); pose(state.ms); readout(); if (reduceMotion) render(); });
$('temp').addEventListener('input', (e) => { state.tempC = Number(e.target.value); readout(); if (reduceMotion) render(); });

const startMs = params.has('t') ? Number(params.get('t')) : null;
setMs(startMs ?? (reduceMotion ? 60 : 0));
if (reduceMotion || (CAPTURE && startMs !== null)) {
  controls.enableDamping = false;
  controls.addEventListener('change', () => renderer.render(scene, camera));
  window.addEventListener('resize', () => requestAnimationFrame(render));
  window.addEventListener('atoms-webgl-resume', render);
  render(); ready();
} else {
  if (params.has('play')) state.playing = true;
  runLoop({
    isLost, size,
    frame: (t, dt) => {
      if (state.playing) {
        state.ms += (dt * 1000) / SLOWMO;
        if (state.ms >= END_MS) { state.ms = END_MS; state.playing = false; }
        readout();
      }
      pose(state.ms, t);
      controls.update(); renderer.render(scene, camera);
    },
    onSecond: (fps) => { $('fps').textContent = `${Math.round(fps)} fps`; },
  });
}
window.__ready = true;
