import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, fmt, params, CAPTURE, reduceMotion, isPhone, fail, makeRenderer, watchSize, runLoop, wireCardToggle, ready } from '../assets/applied-common.js';
import * as BR from '../assets/breath-core.js';
import { N_A } from '../assets/constants-core.js';

if (CAPTURE) document.body.classList.add('capture');
wireCardToggle();

const SAMPLE_ML = 1.0, E_PER = 4, BLOW_S = 3.2, TAU = 1.4, RUN_S = 9;
const N_AIR = isPhone ? 1100 : 2600, N_ETH_MAX = isPhone ? 260 : 620, N_E = isPhone ? 500 : 1200, N_H = isPhone ? 300 : 700;
const STD_Q = BR.charge(0.08, SAMPLE_ML, E_PER), SLOPE = BR.calibrate(0.08, STD_Q);
const state = { bac: Number(params.get('bac') ?? 0.08), t: -1, converted: 0, steps: 0 };
if (!(state.bac >= 0 && state.bac <= 0.2)) state.bac = 0.08;
$('bac').value = state.bac;

const canvas = $('scene'), stage = $('stage');
let renderer, isLost;
try { ({ renderer, isLost } = makeRenderer(canvas)); } catch (e) { fail('This sensor needs a browser that can draw 3D graphics. Here is a still of the scene.'); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 1, 900);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 60; controls.maxDistance = 360;
function frameCamera(w, h) {
  const portrait = h > w;
  camera.fov = portrait ? 52 : 34;
  camera.position.set(portrait ? -10 : 4, portrait ? 60 : 50, portrait ? 220 : 192);
  controls.target.set(portrait ? -14 : -4, portrait ? 4 : 2, 0);
  camera.updateProjectionMatrix(); controls.update();
}
scene.add(new THREE.HemisphereLight(0xffffff, 0xcfd6cc, 1.6));
const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(40, 90, 120); scene.add(key);

// ---------- device ----------
const shellMat = new THREE.MeshStandardMaterial({ color: 0xf2f3f1, roughness: 0.45 });
const glass = new THREE.MeshPhysicalMaterial({ color: 0xe9f3f6, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
const back = new THREE.Mesh(new THREE.BoxGeometry(70, 46, 2), shellMat); back.position.set(6, 6, -15); scene.add(back);
const chamber = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 26, 48, 1, true), glass); chamber.rotation.z = Math.PI / 2; chamber.position.set(-12, 0, 0); scene.add(chamber);
const tube = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.6, 58, 32, 1, true), glass); tube.rotation.z = Math.PI / 2; tube.position.set(-54, 0, 0); scene.add(tube);
const mouth = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.8, 12, 40), shellMat); mouth.rotation.y = Math.PI / 2; mouth.position.set(-83, 0, 0); scene.add(mouth);
// fuel cell: platinum black | acid-soaked membrane | platinum black
const disc = (x, w, color, rough = 0.6) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, w, 48), new THREE.MeshStandardMaterial({ color, roughness: rough })); m.rotation.z = Math.PI / 2; m.position.set(x, 0, 0); scene.add(m); return m; };
disc(0.2, 1.4, 0x2b2e31, 0.9);          // anode Pt black
disc(2.6, 3.4, 0xf1e6c8, 0.7);          // membrane
disc(5.0, 1.4, 0x2b2e31, 0.9);          // cathode Pt black
const vent = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 10, 48, 1, true), glass); vent.rotation.z = Math.PI / 2; vent.position.set(11, 0, 0); scene.add(vent);
// wire from anode to cathode, through the meter
const wirePath = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.2, 12, 0), new THREE.Vector3(-2, 24, 0), new THREE.Vector3(2, 34, 0), new THREE.Vector3(16, 36, 0),
  new THREE.Vector3(30, 34, 0), new THREE.Vector3(32, 22, 0), new THREE.Vector3(20, 16, 0), new THREE.Vector3(5, 12, 0)]);
scene.add(new THREE.Mesh(new THREE.TubeGeometry(wirePath, 120, 0.55, 10), new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.35, metalness: 0.6 })));
const meter = new THREE.Mesh(new THREE.BoxGeometry(16, 9, 3), new THREE.MeshStandardMaterial({ color: 0x2c3034, roughness: 0.5 })); meter.position.set(16, 36, 0); scene.add(meter);
const lcdCanvas = document.createElement('canvas'); lcdCanvas.width = 256; lcdCanvas.height = 128;
const lcdTex = new THREE.CanvasTexture(lcdCanvas); lcdTex.colorSpace = THREE.SRGBColorSpace;
const lcd = new THREE.Mesh(new THREE.PlaneGeometry(13, 6.5), new THREE.MeshBasicMaterial({ map: lcdTex })); lcd.position.set(16, 36, 1.6); scene.add(lcd);
function drawLcd(v, live) {
  const g = lcdCanvas.getContext('2d');
  g.fillStyle = '#cfe0c3'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#1d2a1d'; g.font = '700 64px Space Mono, monospace'; g.textAlign = 'center'; g.fillText(v.toFixed(3), 128, 78);
  g.font = '700 20px Space Mono, monospace'; g.fillText(live ? 'SAMPLING' : 'BAC  g/100 mL', 128, 112);
  lcdTex.needsUpdate = true;
}

// ---------- molecule models (instanced) ----------
function ballModel(atoms) {
  const parts = [];
  const C = { C: [0x4a4f55, 0.42], O: [0xe0322a, 0.4], H: [0xffffff, 0.27] };
  for (const [el, x, y, z] of atoms) {
    const g = new THREE.IcosahedronGeometry(C[el][1], 1).toNonIndexed(); g.translate(x, y, z);
    const col = new Float32Array(g.attributes.position.count * 3), c = new THREE.Color(C[el][0]);
    for (let i = 0; i < col.length; i += 3) { col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(g);
  }
  const pos = [], col = [];
  parts.forEach((g) => { pos.push(...g.attributes.position.array); col.push(...g.attributes.color.array); });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); out.computeVertexNormals();
  return out;
}
// Approximate ball models with the right atom counts: C2H6O, C2H4O, C2H4O2.
const ETH = [['C', -0.75, 0, 0], ['C', 0.75, 0, 0], ['O', 1.25, 1.2, 0], ['H', 2.1, 1.25, 0], ['H', -1.1, -0.55, 0.9], ['H', -1.1, -0.55, -0.9], ['H', -1.15, 1.0, 0], ['H', 1.1, -0.55, 0.9], ['H', 1.1, -0.55, -0.9]];
const ALD = [['C', -0.75, 0, 0], ['C', 0.75, 0, 0], ['O', 1.4, 1.05, 0], ['H', 1.3, -0.95, 0], ['H', -1.1, -0.55, 0.9], ['H', -1.1, -0.55, -0.9], ['H', -1.15, 1.0, 0]];
const ACE = [['C', -0.75, 0, 0], ['C', 0.75, 0, 0], ['O', 1.4, 1.05, 0], ['O', 1.4, -1.05, 0], ['H', 2.25, -1.0, 0], ['H', -1.1, -0.55, 0.9], ['H', -1.1, -0.55, -0.9], ['H', -1.15, 1.0, 0]];
const molMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 });
const mk = (geo, n) => { const m = new THREE.InstancedMesh(geo, molMat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
const ethMesh = mk(ballModel(ETH), N_ETH_MAX), aldMesh = mk(ballModel(ALD), N_ETH_MAX), aceMesh = mk(ballModel(ACE), N_ETH_MAX);
const air = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.34, 0), new THREE.MeshStandardMaterial({ color: 0x9fb4c4, roughness: 0.6, transparent: true, opacity: 0.75 }), N_AIR);
air.instanceMatrix.setUsage(THREE.DynamicDrawUsage); air.frustumCulled = false; scene.add(air);
const elec = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.55, 1), new THREE.MeshBasicMaterial({ color: 0x1f5fd1 }), N_E);
elec.instanceMatrix.setUsage(THREE.DynamicDrawUsage); elec.frustumCulled = false; elec.count = 0; scene.add(elec);
const prot = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 0), new THREE.MeshBasicMaterial({ color: 0xd01212 }), N_H);
prot.instanceMatrix.setUsage(THREE.DynamicDrawUsage); prot.frustumCulled = false; prot.count = 0; scene.add(prot);

// ---------- particles ----------
let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const airP = [], ethP = [], electrons = [], protons = [];
function resetParticles() {
  seed = 5; airP.length = 0; ethP.length = 0; electrons.length = 0; protons.length = 0; state.converted = 0; state.steps = 0;
  for (let i = 0; i < N_AIR; i += 1) airP.push({ t0: rnd() * BLOW_S, r: rnd(), a: rnd() * 6.283, sp: 0.85 + rnd() * 0.4, spin: rnd() * 6 });
  const nEth = Math.round((state.bac / 0.2) * N_ETH_MAX);
  for (let i = 0; i < nEth; i += 1) ethP.push({ t0: rnd() * BLOW_S, r: rnd(), a: rnd() * 6.283, sp: 0.8 + rnd() * 0.3, stage: 0, hit: 0, spin: rnd() * 6, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)) });
}
const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), eul = new THREE.Euler();
// a breath particle travels from the mouth (x = −84) down the tube and spreads in the chamber
function breathPos(p, t, out) {
  const s = (t - p.t0) * 46 * p.sp;            // cm travelled
  if (s < 0) return null;
  const x = -84 + s;
  const rad = x < -25 ? 3.6 : Math.min(11.5, 3.6 + (x + 25) * 0.55);
  const wob = Math.sin(s * 0.3 + p.a) * 0.6;
  out.set(x, Math.cos(p.a) * rad * Math.sqrt(p.r) + wob, Math.sin(p.a) * rad * Math.sqrt(p.r));
  return out;
}
function pose(t) {
  let n = 0;
  for (const p of airP) {
    if (!breathPos(p, t, v3)) continue;
    if (v3.x > 26) continue;                     // air leaves through the vent
    if (v3.x > -1 && v3.x < 7) v3.y += 0;        // air passes through the porous cell
    eul.set(p.spin + t, p.spin, 0); q.setFromEuler(eul); m4.compose(v3, q, one); air.setMatrixAt(n++, m4);
  }
  air.count = n; air.instanceMatrix.needsUpdate = true;
  const counts = [0, 0, 0], meshes = [ethMesh, aldMesh, aceMesh];
  for (const p of ethP) {
    if (!p.hit) {
      if (!breathPos(p, t, v3)) continue;
      if (v3.x >= -1.2) { p.hit = t; p.hx = -1.0; p.hy = v3.y; p.hz = v3.z; }
    }
    if (p.hit) {
      const age = t - p.hit;
      const stageNow = age > 0.9 ? 2 : age > 0.25 ? 1 : 0;
      while (p.stage < stageNow) { p.stage += 1; release(p); }
      v3.set(p.hx - Math.min(6, age * 3), p.hy, p.hz);   // product drifts back off the platinum
      if (age > 4) continue;
    }
    eul.set(p.spin + t * 1.5, p.spin * 0.7, t * 0.4); q.setFromEuler(eul);
    m4.compose(v3, q, one.set(1.15, 1.15, 1.15)); one.set(1, 1, 1);
    meshes[p.stage].setMatrixAt(counts[p.stage]++, m4);
  }
  meshes.forEach((m, i) => { m.count = counts[i]; m.instanceMatrix.needsUpdate = true; });
  // electrons run anode → wire → meter → cathode
  let e = 0;
  for (let i = electrons.length - 1; i >= 0; i -= 1) {
    const u = (t - electrons[i].t0) / 2.4;
    if (u > 1) { electrons.splice(i, 1); continue; }
    wirePath.getPointAt(Math.max(0, u), v3); m4.compose(v3, q.identity(), one); if (e < N_E) elec.setMatrixAt(e++, m4);
  }
  elec.count = e; elec.instanceMatrix.needsUpdate = true;
  let h = 0;
  for (let i = protons.length - 1; i >= 0; i -= 1) {
    const u = (t - protons[i].t0) / 1.6;
    if (u > 1) { protons.splice(i, 1); continue; }
    v3.set(0.2 + u * 4.8, protons[i].y, protons[i].z); m4.compose(v3, q.identity(), one); if (h < N_H) prot.setMatrixAt(h++, m4);
  }
  prot.count = h; prot.instanceMatrix.needsUpdate = true;
}
function release(p) {
  state.steps += 1;
  for (let k = 0; k < 2; k += 1) {
    electrons.push({ t0: p.hit + (p.stage === 1 ? 0.25 : 0.9) + k * 0.05 });
    protons.push({ t0: p.hit + (p.stage === 1 ? 0.25 : 0.9) + k * 0.05, y: p.hy * 0.9, z: p.hz * 0.9 });
  }
}

// ---------- plot: current vs time | calibration ----------
const plot = $('plot'), pg = plot.getContext('2d');
const current = (Q, t) => (t <= 0 ? 0 : (Q / (TAU * TAU)) * t * Math.exp(-t / TAU));   // area = Q
function drawPlot(t) {
  const W = plot.width, H = plot.height;
  pg.fillStyle = '#fff'; pg.fillRect(0, 0, W, H);
  const Q = BR.charge(state.bac, SAMPLE_ML, E_PER);
  // left: current, mA vs s
  const L = 64, R = 560, T = 26, B = H - 44;
  const iMax = current(BR.charge(0.2, SAMPLE_ML, E_PER), TAU) * 1000 * 1.1;
  const X = (s) => L + (s / RUN_S) * (R - L), Y = (mA) => B - (mA / iMax) * (B - T);
  pg.strokeStyle = '#1a1f1a'; pg.lineWidth = 2; pg.beginPath(); pg.moveTo(L, T - 8); pg.lineTo(L, B); pg.lineTo(R, B); pg.stroke();
  pg.fillStyle = '#4a524a'; pg.font = '18px Space Mono, monospace'; pg.textAlign = 'center';
  for (let s = 0; s <= RUN_S; s += 3) pg.fillText(`${s} s`, X(s), B + 24);
  pg.textAlign = 'left'; pg.fillText('current, mA', L + 6, T + 4);
  const tNow = Math.max(0, t - 1.0);
  pg.fillStyle = 'rgba(208,18,18,0.12)'; pg.beginPath(); pg.moveTo(X(0), B);
  for (let s = 0; s <= Math.min(tNow, RUN_S); s += 0.05) pg.lineTo(X(s), Y(current(Q, s) * 1000));
  pg.lineTo(X(Math.min(tNow, RUN_S)), B); pg.fill();
  pg.strokeStyle = '#d01212'; pg.lineWidth = 4; pg.beginPath();
  for (let s = 0; s <= Math.min(tNow, RUN_S); s += 0.05) { const y = Y(current(Q, s) * 1000); s ? pg.lineTo(X(s), y) : pg.moveTo(X(s), y); }
  pg.stroke();
  pg.fillStyle = '#1a1f1a'; pg.font = '700 18px Space Mono, monospace';
  pg.fillText(`peak ${fmt(current(Q, TAU) * 1000, 2)} mA`, X(TAU) + 10, Y(current(Q, TAU) * 1000) - 6);
  // right: calibration line, charge (mC) vs BAC
  const L2 = 650, R2 = W - 28;
  const X2 = (b) => L2 + (b / 0.2) * (R2 - L2), qMax = BR.charge(0.2, SAMPLE_ML, E_PER) * 1000 * 1.08, Y2 = (mC) => B - (mC / qMax) * (B - T);
  pg.strokeStyle = '#1a1f1a'; pg.lineWidth = 2; pg.beginPath(); pg.moveTo(L2, T - 8); pg.lineTo(L2, B); pg.lineTo(R2, B); pg.stroke();
  pg.fillStyle = '#4a524a'; pg.font = '18px Space Mono, monospace'; pg.textAlign = 'center';
  for (const b of [0, 0.08, 0.16]) pg.fillText(b.toFixed(2), X2(b), B + 24);
  pg.textAlign = 'left'; pg.fillText('charge, mC', L2 + 6, T + 4);
  pg.strokeStyle = '#1a1f1a'; pg.lineWidth = 3; pg.beginPath(); pg.moveTo(X2(0), Y2(0)); pg.lineTo(X2(0.2), Y2(BR.charge(0.2, SAMPLE_ML, E_PER) * 1000)); pg.stroke();
  pg.fillStyle = '#1a1f1a'; pg.beginPath(); pg.arc(X2(0.08), Y2(STD_Q * 1000), 7, 0, 7); pg.fill();
  pg.font = '16px Space Mono, monospace'; pg.fillText('0.080 standard', X2(0.08) + 10, Y2(STD_Q * 1000) + 22);
  pg.fillStyle = '#d01212'; pg.beginPath(); pg.arc(X2(state.bac), Y2(Q * 1000), 9, 0, 7); pg.fill();
}

// ---------- readout ----------
function readout(t) {
  const Q = BR.charge(state.bac, SAMPLE_ML, E_PER);
  const n = BR.ethanolMoles(state.bac, SAMPLE_ML);
  const done = t < 0 ? 0 : Math.min(1, Math.max(0, (t - 1.0) / RUN_S) * 1.0);
  // fraction of the charge collected so far: integral of the gamma curve
  const s = Math.max(0, t - 1.0), frac = t < 0 ? 0 : 1 - Math.exp(-s / TAU) * (1 + s / TAU);
  const live = t >= 0 && frac < 0.995;
  const reading = (frac * Q) / SLOPE;
  $('bac-out').textContent = state.bac.toFixed(3);
  $('r-brac').textContent = `${state.bac.toFixed(3)} g / 210 L`;
  $('r-mol').textContent = n ? `${fmt(n * 1e9, 2)} nmol` : '0';
  const ne = n * E_PER * N_A, ex = ne ? Math.floor(Math.log10(ne)) : 0;
  $('r-e').textContent = ne ? `${fmt(ne / 10 ** ex, 2)} × 10^${ex}` : '0';
  $('r-q').textContent = `${fmt(Q * 1000, 3)} mC`;
  $('r-k').textContent = `${fmt((SLOPE * 1000) / 100, 3)} mC per 0.010`;
  $('r-read').textContent = t < 0 ? 'blow to test' : reading.toFixed(3);
  $('t-bac').textContent = state.bac.toFixed(3);
  $('t-q').textContent = fmt(frac * Q * 1000, 2);
  $('t-state').textContent = t < 0 ? 'ready' : live ? 'sampling' : 'done';
  $('p-read').textContent = t < 0 ? 'ready' : `${reading.toFixed(3)} · ${fmt(frac * Q * 1000, 2)} mC`;
  drawLcd(t < 0 ? 0 : reading, live);
  drawPlot(t);
  void done;
}

// ---------- loop ----------
const size = watchSize(stage, renderer, camera, frameCamera);
const render = () => { controls.update(); renderer.render(scene, camera); };
function startBlow() { resetParticles(); state.t = 0; if (!idle) $('blow').textContent = 'Blow again'; }
// Before anyone touches a control, a sample breath runs and repeats, so the first frame
// already shows ethanol reaching the platinum and the current rising.
let idle = false;
const IDLE_GAP_S = 2.5;
['blow', 'bac'].forEach((id) => $(id).addEventListener(id === 'bac' ? 'input' : 'click', () => { idle = false; }, { capture: true }));
$('blow').addEventListener('click', () => {
  if (reduceMotion) { resetParticles(); state.t = 2.6; pose(state.t); readout(RUN_S + 1); render(); return; }
  startBlow();
});
$('bac').addEventListener('input', (e) => {
  state.bac = Number(e.target.value);
  if (reduceMotion) { resetParticles(); pose(2.6); readout(RUN_S + 1); render(); return; }
  readout(state.t);
});

resetParticles();
const tAt = params.has('t') ? Number(params.get('t')) : null;
if (reduceMotion || (CAPTURE && tAt !== null)) {
  const tt = tAt ?? 2.6;
  state.t = tt;
  // replay conversions up to tt so the electrons and products are in place
  for (let s = 0; s <= tt; s += 1 / 30) pose(s);
  pose(tt); readout(reduceMotion ? RUN_S + 1 : tt);
  controls.enableDamping = false;
  controls.addEventListener('change', () => renderer.render(scene, camera));
  window.addEventListener('resize', () => requestAnimationFrame(render));
  window.addEventListener('atoms-webgl-resume', render);
  render(); ready();
} else {
  readout(-1);
  if (params.has('blow') || !params.has('ready')) { idle = !params.has('blow'); startBlow(); }
  let acc = 0;
  runLoop({
    isLost, size,
    frame: (t, dt) => {
      if (state.t >= 0) { state.t += dt; acc += dt; if (acc > 0.1) { acc = 0; readout(state.t); } }
      if (idle && state.t > 1.0 + RUN_S + IDLE_GAP_S) startBlow();
      pose(state.t >= 0 ? state.t : -1);
      controls.update(); renderer.render(scene, camera);
    },
    onSecond: (fps) => { $('fps').textContent = `${Math.round(fps)} fps`; },
  });
}
window.__ready = true;
