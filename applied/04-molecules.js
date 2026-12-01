import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, fmt, params, CAPTURE, reduceMotion, isPhone, fail, makeRenderer, watchSize, runLoop, wireCardToggle, ready } from '../assets/applied-common.js';
import * as SV from '../assets/sieve-core.js';
import { GEOMETRIES } from '../demos/04-molecules/geometries.js';

if (CAPTURE) document.body.classList.add('capture');
wireCardToggle();

const SPECIES = ['water', 'ammonia', 'carbon-dioxide', 'carbon-monoxide', 'methane', 'benzene'];
const MIX = isPhone ? [18, 8, 12, 8, 18, 6] : [36, 18, 24, 18, 36, 14];
const N_BEADS = isPhone ? 900 : 2600;
const state = { grade: Object.keys(SV.SIEVES).includes(params.get('grade')) ? params.get('grade') : '3A', t: -1 };

const canvas = $('scene'), stage = $('stage');
let renderer, isLost;
try { ({ renderer, isLost } = makeRenderer(canvas)); } catch (e) { fail('This dryer needs a browser that can draw 3D graphics. Here is a still of the scene.'); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 800);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 25; controls.maxDistance = 200;
const SHARE = CAPTURE && params.get('view') === 'share';
function frameCamera(w, h) {
  const portrait = h > w;
  camera.fov = portrait ? 56 : 36;
  camera.position.set(portrait ? -14 : -2, portrait ? 14 : 12, portrait ? 122 : 92);
  controls.target.set(portrait ? -12 : 2, portrait ? -6 : -4, 0);
  // landscape: the tower sits lower and smaller so it clears the idea box in the top left
  tower.position.set(-36, portrait ? -8 : -15, -10); tower.scale.setScalar(portrait ? 0.85 : 0.6);
  lens.position.set(-21, portrait ? -6 : -8.5, -6); lens.rotation.z = Math.PI / 2 + (portrait ? 0 : 0.22);
  if (SHARE) {
    // share-image framing: the whole tower up beside the pore, leaving the lower left for the title card
    tower.position.set(-33, 3.5, -10); tower.scale.setScalar(0.6);
    lens.position.set(-19, 2, -6); lens.rotation.z = Math.PI / 2 - 0.12;
    camera.position.set(-2, 6, 76); controls.target.set(0, -5, 0);
  }
  camera.updateProjectionMatrix(); controls.update();
}
scene.add(new THREE.HemisphereLight(0xffffff, 0xc8d2da, 1.6));
const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(30, 60, 80); scene.add(key);

// ---------- dryer tower full of instanced sieve beads (left) ----------
const tower = new THREE.Group(); tower.position.set(-36, -8, -10); tower.scale.setScalar(0.85); scene.add(tower);
const steel = new THREE.MeshStandardMaterial({ color: 0xbfc7cf, roughness: 0.35, metalness: 0.55, side: THREE.DoubleSide });
const shell = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 30, 48, 1, true, Math.PI * 0.15, Math.PI * 1.7), steel); tower.add(shell);
const capT = new THREE.Mesh(new THREE.SphereGeometry(7, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), steel); capT.position.y = 15; tower.add(capT);
const capB = capT.clone(); capB.rotation.x = Math.PI; capB.position.y = -15; tower.add(capB);
for (const y of [-19.5, 19.5]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 5, 16), steel); p.position.y = y; tower.add(p); }
const beads = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 1), new THREE.MeshStandardMaterial({ color: 0xd9c9a3, roughness: 0.85 }), N_BEADS);
{
  let s = 3; const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  for (let i = 0; i < N_BEADS; i += 1) {
    const rad = 6.4 * Math.sqrt(r()), a = Math.PI * 0.15 + r() * Math.PI * 1.7, y = -14 + r() * 28;
    const k = 0.85 + r() * 0.3;
    v.set(Math.cos(a) * rad, y, Math.sin(a) * rad); m.compose(v, q, sc.set(k, k, k)); beads.setMatrixAt(i, m);
    beads.setColorAt(i, new THREE.Color().setHSL(0.11, 0.35, 0.68 + r() * 0.12));
  }
}
tower.add(beads);
// magnifier cone from one bead to the pore view
const lens = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 0.6, 26, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x8fa3b4, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
lens.rotation.z = Math.PI / 2; lens.position.set(-20, -6, -6); lens.rotation.y = -0.38; scene.add(lens);

// ---------- pore window (right), in ångströms ----------
const pore = new THREE.Group(); scene.add(pore);
const ringAtoms = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ roughness: 0.4 }), 64);
const cation = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ color: 0x8e5ad6, roughness: 0.3 }));
pore.add(ringAtoms); pore.add(cation);
const frame = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xc9d2da, roughness: 0.6 }), 400);
pore.add(frame);
const apertureRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 64), new THREE.MeshBasicMaterial({ color: 0xd01212 }));
pore.add(apertureRing);
function buildPore() {
  const ap = SV.SIEVES[state.grade];
  const R = ap / 2 + 1.35;                         // framework O radius 1.35 Å lines the opening
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const ring = state.grade === '13X' ? 12 : 8;
  let n = 0;
  for (let i = 0; i < ring * 2; i += 1) {
    const a = (i / (ring * 2)) * Math.PI * 2, isO = i % 2 === 0;
    const rr = isO ? R : R + 0.7, size = isO ? 1.35 : 0.9;
    v.set(Math.cos(a) * rr, Math.sin(a) * rr, 0); m.compose(v, q, s.set(size, size, size));
    ringAtoms.setMatrixAt(n, m); ringAtoms.setColorAt(n, new THREE.Color(isO ? 0xe0322a : 0xf0c24a)); n += 1;
  }
  ringAtoms.count = n; ringAtoms.instanceMatrix.needsUpdate = true; ringAtoms.instanceColor.needsUpdate = true;
  // the cation that sets the grade sits at the rim; 13X has none in the window
  const cat = { '3A': [1.38, 0x8e5ad6], '4A': [1.02, 0xb08a3e], '5A': [1.0, 0x5a8f3c] }[state.grade];
  cation.visible = !!cat;
  if (cat) { cation.scale.setScalar(cat[0]); cation.material.color.set(cat[1]); cation.position.set(R + 0.2, 0.6, 0.6); }
  apertureRing.scale.setScalar(ap / 2); 
  // a slab of framework around the window, cut away in front so the cage shows
  let f = 0;
  for (let gx = -4; gx <= 4; gx += 1) for (let gy = -4; gy <= 4; gy += 1) {
    const x = gx * 2.6, y = gy * 2.6, d = Math.hypot(x, y);
    if (d < R + 2.2 || f >= 400) continue;
    v.set(x, y, -0.6 + Math.sin(gx * 1.7 + gy) * 0.3); m.compose(v, q, s.set(1.1, 1.1, 1.1)); frame.setMatrixAt(f++, m);
  }
  frame.count = f; frame.instanceMatrix.needsUpdate = true;
}

// ---------- the gas: lesson models, one InstancedMesh per element ----------
const CPK = { H: [0xffffff, 0.32], C: [0x4a4f55, 0.55], N: [0x3050f8, 0.52], O: [0xe0322a, 0.5] };
const atomMesh = {};
for (const [el, [color]] of Object.entries(CPK)) {
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ color, roughness: 0.35 }), 2400);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh); atomMesh[el] = mesh;
}
const MODELS = {};
for (const id of SPECIES) {
  const g = GEOMETRIES[id];
  const c = g.atoms.reduce((a, t) => [a[0] + t.x, a[1] + t.y, a[2] + t.z], [0, 0, 0]).map((x) => x / g.atoms.length);
  MODELS[id] = g.atoms.map((t) => ({ el: t.el, p: new THREE.Vector3(t.x - c[0], t.y - c[1], t.z - c[2]) }));
}
let seed = 9; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const mols = [];
function resetGas() {
  seed = 9; mols.length = 0;
  SPECIES.forEach((id, k) => { for (let i = 0; i < MIX[k]; i += 1) mols.push({ id, t0: rnd() * 14, y: (rnd() - 0.5) * 11, z: 5 + rnd() * 7, spin: new THREE.Vector3(rnd() * 3, rnd() * 3, rnd() * 3), tries: rnd() < 0.55, slot: 0 }); });
  mols.sort((a, b) => a.t0 - b.t0);
  let inside = 0; mols.forEach((m) => { if (m.tries && SV.passes(m.id, state.grade)) m.slot = inside++; });
}
const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), w3 = new THREE.Vector3(), q = new THREE.Quaternion(), eul = new THREE.Euler(), s3 = new THREE.Vector3();
const SPEED = 7;  // Å per second on screen
function molPos(m, t, out) {
  const s = (t - m.t0) * SPEED;
  if (s < 0) return null;
  const x0 = -26 + s;
  if (!m.tries || Math.abs(m.y) > 9) { if (x0 > 30) return null; return out.set(x0, m.y, m.z); }
  // try the window: swing toward it as it passes
  const pass = SV.passes(m.id, state.grade);
  const phase = Math.min(1, Math.max(0, (x0 + 8) / 8));       // 0 → 1 while approaching
  if (phase < 1) return out.set(x0, m.y * (1 - phase), m.z * (1 - phase) + 2.2 * phase);
  const tIn = (x0 - 0) / SPEED;                                 // seconds since reaching the window
  if (pass) {
    // straight through the opening and into the cage, then settle in its slot
    const depth = Math.min(1, tIn / 1.4);
    const a = m.slot * 2.39996, rr = 1.6 + (m.slot % 7) * 0.9;
    return out.set(Math.cos(a) * rr * depth, Math.sin(a) * rr * depth, 2.2 - depth * (8 + (m.slot % 5) * 1.4));
  }
  // too wide: knock against the rim and drift away downstream
  const back = Math.min(1, tIn / 0.6);
  const x = tIn * SPEED * 0.8, out2 = out.set(x, m.y * back * 0.9, 2.2 + back * (m.z - 2.2 + 1));
  return out2.x > 30 ? null : out2;
}
function pose(t) {
  const counts = { H: 0, C: 0, N: 0, O: 0 };
  for (const m of mols) {
    if (t < 0 || !molPos(m, t, v3)) continue;
    eul.set(m.spin.x * t, m.spin.y * t, m.spin.z * t); q.setFromEuler(eul);
    for (const a of MODELS[m.id]) {
      w3.copy(a.p).applyQuaternion(q).add(v3);
      const r = CPK[a.el][1]; m4.compose(w3, q, s3.set(r, r, r));
      const mesh = atomMesh[a.el]; if (counts[a.el] < 2400) mesh.setMatrixAt(counts[a.el]++, m4);
    }
  }
  for (const [el, mesh] of Object.entries(atomMesh)) { mesh.count = counts[el]; mesh.instanceMatrix.needsUpdate = true; }
}
function tally(t) {
  const res = {}; SPECIES.forEach((id) => { res[id] = { inside: 0, by: 0 }; });
  for (const m of mols) {
    const s = (t - m.t0) * SPEED; if (t < 0 || s < 26) continue;
    if (m.tries && SV.passes(m.id, state.grade) && Math.abs(m.y) <= 9) res[m.id].inside += 1; else res[m.id].by += 1;
  }
  return res;
}

// ---------- readout ----------
const gseg = $('grades');
gseg.innerHTML = Object.keys(SV.SIEVES).map((g) => `<button type="button" data-g="${g}" aria-pressed="false">${g}</button>`).join('');
function readout(t) {
  const ap = SV.SIEVES[state.grade], res = tally(t);
  for (const b of gseg.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.g === state.grade));
  $('mol-rows').innerHTML = SPECIES.map((id) => {
    const k = SV.KINETIC[id], pass = SV.passes(id, state.grade);
    return `<tr><td>${k.label} ${k.formula}</td><td>${fmt(k.d, 2)} Å</td><td class="${pass ? 'red' : ''}">${pass ? 'enters' : 'too wide'}</td><td>${res[id].inside}</td></tr>`;
  }).join('');
  const inside = Object.values(res).reduce((a, r) => a + r.inside, 0), by = Object.values(res).reduce((a, r) => a + r.by, 0);
  $('t-grade').textContent = `${state.grade} · ${fmt(ap, 1)} Å`; $('t-in').textContent = inside; $('t-out').textContent = by;
}
gseg.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  state.grade = b.dataset.g; buildPore(); resetGas();
  if (reduceMotion) { state.t = 40; pose(40); readout(40); render(); } else { readout(state.t); }
});

// ---------- loop ----------
const size = watchSize(stage, renderer, camera, frameCamera);
const render = () => { controls.update(); renderer.render(scene, camera); };
$('flow').addEventListener('click', () => {
  resetGas();
  if (reduceMotion) { state.t = 40; pose(40); readout(40); render(); return; }
  state.t = 0;
});
buildPore(); resetGas();
const tAt = params.has('t') ? Number(params.get('t')) : null;
if (reduceMotion || (CAPTURE && tAt !== null)) {
  state.t = tAt ?? 40; pose(state.t); readout(state.t);
  controls.enableDamping = false;
  controls.addEventListener('change', () => renderer.render(scene, camera));
  window.addEventListener('resize', () => requestAnimationFrame(render));
  window.addEventListener('atoms-webgl-resume', render);
  render(); ready();
} else {
  // the gas is already flowing when the page opens; the button runs a fresh batch
  state.t = 0;
  let acc = 0;
  runLoop({
    isLost, size,
    frame: (t, dt) => {
      if (state.t >= 0) { state.t += dt; acc += dt; if (acc > 0.25) { acc = 0; readout(state.t); } }
      pose(state.t);
      beads.rotation.y = 0;
      controls.update(); renderer.render(scene, camera);
    },
    onSecond: (fps) => { $('fps').textContent = `${Math.round(fps)} fps`; },
  });
}
window.__ready = true;
