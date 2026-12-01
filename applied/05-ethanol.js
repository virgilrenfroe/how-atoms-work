import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, fmt, params, CAPTURE, reduceMotion, isPhone, fail, makeRenderer, watchSize, runLoop, wireCardToggle, ready } from '../assets/applied-common.js';
import * as BR from '../assets/breath-core.js';
import { N_A } from '../assets/constants-core.js';

if (CAPTURE) document.body.classList.add('capture');
wireCardToggle();

const SAMPLE_ML = BR.SAMPLE_ML, E_PER = 4, BLOW_S = 3.2, TAU = 1.4, RUN_S = 9;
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
controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 60; controls.maxDistance = 520;
function frameCamera(w, h) {
  const portrait = h > w;
  camera.fov = portrait ? 50 : 32;
  // the whole handheld lies in the open band between the idea card and the plot
  if (portrait) { camera.position.set(-16, 90, 365); controls.target.set(-14, 4, 0); }
  else { camera.position.set(14, 72, 254); controls.target.set(17, 7, 0); }
  camera.updateProjectionMatrix(); controls.update();
}
scene.add(new THREE.HemisphereLight(0xffffff, 0xcfd6cc, 1.6));
const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(40, 90, 120); scene.add(key);

// ---------- the handheld, cut away along its length ----------
// Breath enters the mouthpiece (left), most of it leaves through the exhaust port; at the end of
// the blow the sample piston pulls 1.0 mL through the fuel cell. Electrons from the anode run up
// the wire to the circuit board and the display, and back to the cathode.
const caseMat = new THREE.MeshStandardMaterial({ color: 0x353b42, roughness: 0.5 });
const caseIn = new THREE.MeshStandardMaterial({ color: 0x5d646c, roughness: 0.8 });
const cutEdge = new THREE.MeshStandardMaterial({ color: 0xe6e8e4, roughness: 0.6 });
const glass = new THREE.MeshPhysicalMaterial({ color: 0xe9f3f6, roughness: 0.05, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide });
const bx = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); scene.add(b); return b; };
const X0 = -62, X1 = 62, YT = 17, YB = -17, ZB = -13;
bx(X1 - X0, YT - YB, 2, caseIn, 0, 0, ZB);                         // back wall (inside face)
for (const [y, h] of [[YT, 2.4], [YB, 2.4]]) { bx(X1 - X0 + 4, h, -ZB, caseMat, 0, y, ZB / 2); bx(X1 - X0 + 4, h, 0.6, cutEdge, 0, y, 0.2); }
for (const x of [X0, X1]) { bx(2.4, YT - YB, -ZB, caseMat, x, 0, ZB / 2); bx(2.4, YT - YB, 0.6, cutEdge, x, 0, 0.2); }
// grille holes on the back wall, instanced
const grille = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.7, 0.7, 0.6, 12), new THREE.MeshStandardMaterial({ color: 0x1a1d21 }), 40);
{ const mm = new THREE.Matrix4(), rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)); let k = 0;
  for (let i = 0; i < 8; i += 1) for (let j = 0; j < 5; j += 1) { mm.compose(new THREE.Vector3(42 + i * 2.4, -12 + j * 2.4, ZB + 1.05), rot, new THREE.Vector3(1, 1, 1)); grille.setMatrixAt(k++, mm); } }
scene.add(grille);
// disposable mouthpiece and breath tube
const tubeX = (x0, x1, r, m) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, x1 - x0, 32, 1, true), m); t.rotation.z = Math.PI / 2; t.position.set((x0 + x1) / 2, 0, 0); scene.add(t); return t; };
tubeX(-92, X0 - 1, 4.4, new THREE.MeshPhysicalMaterial({ color: 0xf4f6f8, roughness: 0.2, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
for (let i = 0; i < 5; i += 1) { const rib = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.35, 8, 32), cutEdge); rib.rotation.y = Math.PI / 2; rib.position.set(-90 + i * 5, 0, 0); scene.add(rib); }
tubeX(X0 - 1, -12, 3.8, glass);
// exhaust port: most of the breath turns down and out of the case
const exh = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 15, 24, 1, true), glass); exh.position.set(-38, -9, 0); scene.add(exh);
// fuel-cell chamber with the platinum discs, shown big
tubeX(-12, -1, 9.5, glass);
const disc = (x, w, color, rough = 0.6, metal = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, w, 48), new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal })); m.rotation.z = Math.PI / 2; m.position.set(x, 0, 0); scene.add(m); return m; };
disc(0.2, 1.4, 0x3a3d40, 0.55, 0.5);   // anode, platinum black
disc(2.6, 3.4, 0xf1e6c8, 0.7);         // electrolyte wafer
disc(5.0, 1.4, 0x3a3d40, 0.55, 0.5);   // cathode, platinum black
for (const x of [-0.6, 5.8]) { const r = new THREE.Mesh(new THREE.TorusGeometry(9.2, 0.5, 10, 64), new THREE.MeshStandardMaterial({ color: 0xc9ced3, metalness: 0.7, roughness: 0.3 })); r.rotation.y = Math.PI / 2; r.position.x = x; scene.add(r); }
// sample piston behind the cell
const PIST0 = 9, PIST1 = 30;
tubeX(6, 34, 6.2, glass);
const piston = new THREE.Mesh(new THREE.CylinderGeometry(5.9, 5.9, 2.4, 32), new THREE.MeshStandardMaterial({ color: 0xc4c9ce, metalness: 0.6, roughness: 0.3 })); piston.rotation.z = Math.PI / 2; scene.add(piston);
const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 30, 12), new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.7, roughness: 0.3 })); rod.rotation.z = Math.PI / 2; scene.add(rod);
const solenoid = bx(8, 10, 9, new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.5 }), 50, 0, -4);
// circuit board and display
bx(42, 1.2, 10, new THREE.MeshStandardMaterial({ color: 0x1f6b45, roughness: 0.6 }), 32, 12, -6);
const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 1, 3), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.4 }), 6);
{ const mm = new THREE.Matrix4(); [[16, -7], [21, -4], [27, -8], [33, -5], [40, -8], [46, -5]].forEach(([x, z], k) => { mm.makeTranslation(x, 13.1, z); chips.setMatrixAt(k, mm); }); }
scene.add(chips);
const lcdCanvas = document.createElement('canvas'); lcdCanvas.width = 320; lcdCanvas.height = 128;
const lcdTex = new THREE.CanvasTexture(lcdCanvas); lcdTex.colorSpace = THREE.SRGBColorSpace;
// the display stands on the top of the case, facing the reader
const bezel = bx(30, 13.5, 2, caseMat, 32, YT + 8, -6); bezel.rotation.x = -0.18;
const lcd = new THREE.Mesh(new THREE.PlaneGeometry(26, 10.4), new THREE.MeshBasicMaterial({ map: lcdTex })); lcd.position.set(32, YT + 8.2, -4.9); lcd.rotation.x = -0.18; scene.add(lcd);
function drawLcd(v, live) {
  const g = lcdCanvas.getContext('2d');
  g.fillStyle = '#cfe0c3'; g.fillRect(0, 0, 320, 128);
  g.fillStyle = '#1d2a1d'; g.font = '700 70px Space Mono, monospace'; g.textAlign = 'center'; g.fillText(v.toFixed(3), 160, 80);
  g.font = '700 20px Space Mono, monospace'; g.fillText(live ? 'SAMPLING' : 'g / 210 L breath', 160, 114);
  lcdTex.needsUpdate = true;
}
// wire pair: anode up to the board and display, back down to the cathode
const wirePath = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.2, 9, 1), new THREE.Vector3(0, 12.5, 1), new THREE.Vector3(10, 14.5, 0), new THREE.Vector3(24, 15.5, -2),
  new THREE.Vector3(30, 19.5, -4), new THREE.Vector3(40, 15.5, -2), new THREE.Vector3(26, 13.8, 2), new THREE.Vector3(8, 12.5, 2), new THREE.Vector3(5, 9, 1)]);
scene.add(new THREE.Mesh(new THREE.TubeGeometry(wirePath, 140, 0.45, 10), new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.35, metalness: 0.6 })));

// ---------- molecule models (instanced) ----------
function ballModel(atoms) {
  const parts = [];
  const C = { C: [0x4a4f55, 0.42], O: [0x2f7fbf, 0.4], H: [0xffffff, 0.27] };   // O drawn blue here: red is kept for electrons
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
const elec = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.55, 1), new THREE.MeshBasicMaterial({ color: 0xd01212 }), N_E);   // electrons: the one red thing
elec.instanceMatrix.setUsage(THREE.DynamicDrawUsage); elec.frustumCulled = false; elec.count = 0; scene.add(elec);
const prot = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 0), new THREE.MeshBasicMaterial({ color: 0xe0a526 }), N_H);   // H+ crossing the wafer
prot.instanceMatrix.setUsage(THREE.DynamicDrawUsage); prot.frustumCulled = false; prot.count = 0; scene.add(prot);

// ---------- particles ----------
let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const airP = [], ethP = [], electrons = [], protons = [];
function resetParticles() {
  seed = 5; airP.length = 0; ethP.length = 0; electrons.length = 0; protons.length = 0; state.converted = 0; state.steps = 0;
  for (let i = 0; i < N_AIR; i += 1) airP.push({ t0: rnd() * BLOW_S, r: rnd(), a: rnd() * 6.283, sp: 0.85 + rnd() * 0.4, spin: rnd() * 6, sampled: rnd() < 0.22 });
  const nEth = Math.round((state.bac / 0.2) * N_ETH_MAX);
  for (let i = 0; i < nEth; i += 1) ethP.push({ sampled: true, t0: rnd() * BLOW_S, r: rnd(), a: rnd() * 6.283, sp: 0.8 + rnd() * 0.3, stage: 0, hit: 0, spin: rnd() * 6, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)) });
}
const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), eul = new THREE.Euler();
// a breath particle travels from the mouth (x = −84) down the tube and spreads in the chamber
function breathPos(p, t, out) {
  const s = (t - p.t0) * 46 * p.sp;            // cm travelled
  if (s < 0) return null;
  const x = -84 + s;
  if (!p.sampled && x > -38) {                   // the unsampled breath turns down the exhaust
    const d = x + 38; if (d > 20) return null;
    out.set(-38 + Math.cos(p.a) * 2.4 * Math.sqrt(p.r), -1 - d, Math.sin(p.a) * 2.4 * Math.sqrt(p.r)); return out;
  }
  const rad = x < -12 ? 3.2 : Math.min(8.2, 3.2 + (x + 12) * 0.6);
  const wob = Math.sin(s * 0.3 + p.a) * 0.6;
  out.set(x, Math.cos(p.a) * rad * Math.sqrt(p.r) + wob, Math.sin(p.a) * rad * Math.sqrt(p.r));
  return out;
}
const pistonX = (t) => PIST0 + (PIST1 - PIST0) * Math.min(1, Math.max(0, (t - 0.6) / 2.2));
function pose(t) {
  const px = pistonX(Math.max(0, t)); piston.position.set(px, 0, 0); rod.position.set(px + 15, 0, 0);
  let n = 0;
  for (const p of airP) {
    if (!breathPos(p, t, v3)) continue;
    if (v3.x > pistonX(t) - 1.5) continue;        // sampled air stops at the piston face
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
  pg.fillStyle = 'rgba(26,31,26,0.1)'; pg.beginPath(); pg.moveTo(X(0), B);
  for (let s = 0; s <= Math.min(tNow, RUN_S); s += 0.05) pg.lineTo(X(s), Y(current(Q, s) * 1000));
  pg.lineTo(X(Math.min(tNow, RUN_S)), B); pg.fill();
  pg.strokeStyle = '#1a1f1a'; pg.lineWidth = 4; pg.beginPath();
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
  pg.strokeStyle = '#1a1f1a'; pg.lineWidth = 3; pg.beginPath(); pg.arc(X2(state.bac), Y2(Q * 1000), 9, 0, 7); pg.stroke();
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
  $('r-piston').textContent = `${fmt(BR.PISTON_BORE_MM, 0)} mm bore × ${fmt(BR.pistonStroke(SAMPLE_ML), 1)} mm = ${fmt(SAMPLE_ML, 1)} mL`;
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
  });
}
window.__ready = true;
