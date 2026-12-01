import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, fmt, params, CAPTURE, reduceMotion, isPhone, fail, makeRenderer, watchSize, runLoop, wireCardToggle, ready } from '../assets/applied-common.js';
import * as SA from '../assets/salt-core.js';

if (CAPTURE) document.body.classList.add('capture');
wireCardToggle();

const N = isPhone ? 9 : 12;                 // ions along an edge
const D = SA.nearest();                     // 2.82 Å
const N_BRINE = isPhone ? 34 : 70;      // a few dissolved ions of each, so the cube reads first
const GROW_S = 12, HOLD_S = 3.5;
const state = { t: -1 };

const canvas = $('scene'), stage = $('stage');
let renderer, isLost;
try { ({ renderer, isLost } = makeRenderer(canvas)); } catch (e) { fail('This crystallizer needs a browser that can draw 3D graphics. Here is a still of the scene.'); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 1, 900);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 40; controls.maxDistance = 260;
function frameCamera(w, h) {
  const portrait = h > w;
  // the crystal sits in the open gap between the idea card and the readout
  camera.fov = portrait ? 50 : 32;
  camera.position.set(portrait ? 74 : 112, portrait ? 92 : 84, portrait ? 160 : 157);
  controls.target.set(portrait ? 4 : -6, portrait ? 12 : 2, portrait ? 0 : 9);
  camera.updateProjectionMatrix(); controls.update();
}
scene.add(new THREE.HemisphereLight(0xffffff, 0xcad4dc, 1.5));
const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(50, 90, 60); scene.add(key);
const rim = new THREE.DirectionalLight(0xdfe9ff, 0.7); rim.position.set(-70, 20, -40); scene.add(rim);

// ---------- lattice sites, ordered as a hopper cube grows: edges and corners run ahead ----------
const sites = [];
const half = (N - 1) / 2;
for (let i = 0; i < N; i += 1) for (let j = 0; j < N; j += 1) for (let k = 0; k < N; k += 1) {
  const x = i - half, y = j - half, z = k - half;
  const shell = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
  const edgeness = [Math.abs(x), Math.abs(y), Math.abs(z)].filter((c) => Math.abs(c - shell) < 0.01).length; // 1 face, 2 edge, 3 corner
  sites.push({ p: new THREE.Vector3(x * D, y * D, z * D), el: SA.ionAt(i, j, k), order: shell - edgeness * 0.35 + ((i * 7 + j * 13 + k * 5) % 11) * 0.01 });
}
sites.sort((a, b) => a.order - b.order);
const nNa = sites.filter((s) => s.el === 'Na').length, nCl = sites.length - nNa;
const naMat = new THREE.MeshStandardMaterial({ color: 0x8e5ad6, roughness: 0.28 });
const clMat = new THREE.MeshStandardMaterial({ color: 0x3fae6a, roughness: 0.32 });
const na = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(SA.R_NA, 2), naMat, nNa + N_BRINE);
const cl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(SA.R_CL, 3), clMat, nCl + N_BRINE);
[na, cl].forEach((m) => { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; scene.add(m); });

// ---------- brine: dissolved ions drifting, half of each ----------
// the crystallizer: a heavy glass crystallizing dish of brine on a hot plate. Salt hopper cubes
// grow at the evaporating surface, so the crystal floats with its top just above the brine.
const FLOOR = -30, BRINE_TOP = 6, RIM = 16, DISH_R = 58;
let seed = 4; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const brine = [];
for (let i = 0; i < N_BRINE * 2; i += 1) {
  // dissolved ions drawn sparsely in the lower brine so the crystal stays in view
  // kept to the far half of the dish so no dissolved ion swells in front of the crystal
  const r = 25 + 22 * Math.sqrt(rnd()), th = Math.atan2(-132, -92) + (rnd() - 0.5) * Math.PI * 0.8;
  brine.push({ el: i % 2 ? 'Cl' : 'Na', p: new THREE.Vector3(r * Math.cos(th), FLOOR + 4 + rnd() * 14, r * Math.sin(th)), w: rnd() * 6.28 });
}
// the one red accent: the outline of the finished cube, which the ions fill as it grows
// the finished crystal's outer faces: the farthest ion centre plus that ion's radius, on each axis
const envelope = Math.max(...sites.map((s) => Math.max(Math.abs(s.p.x), Math.abs(s.p.y), Math.abs(s.p.z)) + (s.el === 'Na' ? SA.R_NA : SA.R_CL)));
const edge = 2 * envelope;
// drawn as 12 slim red rods so it still reads in a small thumbnail (thicker in stills and share images)
const outline = new THREE.Group(); scene.add(outline);
{
  const rod = CAPTURE ? 0.6 : 0.34, h = envelope + rod;   // rods hug the outside of the final faces, same axes as the lattice
  const rodMat = new THREE.MeshBasicMaterial({ color: 0xd01212 });
  const rodGeo = new THREE.CylinderGeometry(rod, rod, edge + rod * 2, 10);
  for (const a of [-h, h]) for (const b of [-h, h]) {
    const y = new THREE.Mesh(rodGeo, rodMat); y.position.set(a, 0, b); outline.add(y);
    const x = new THREE.Mesh(rodGeo, rodMat); x.rotation.z = Math.PI / 2; x.position.set(0, a, b); outline.add(x);
    const z = new THREE.Mesh(rodGeo, rodMat); z.rotation.x = Math.PI / 2; z.position.set(a, b, 0); outline.add(z);
  }
}
{
  // dish wall: a lathe profile with real thickness, a rounded lip and a thick base
  const W = 2.2, prof = [
    [0, FLOOR - 3], [DISH_R - 4, FLOOR - 3], [DISH_R, FLOOR], [DISH_R, RIM], [DISH_R - W / 2, RIM + 1.1], [DISH_R - W, RIM],
    [DISH_R - W, FLOOR + 2.2], [DISH_R - W - 3, FLOOR + W - 0.6], [0, FLOOR + W - 0.6],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xd3e6ec, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false });
  scene.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 96), glassMat));
  const lip = new THREE.Mesh(new THREE.TorusGeometry(DISH_R - W / 2, W / 2 + 0.25, 12, 120), new THREE.MeshPhysicalMaterial({ color: 0xbcd8e2, roughness: 0.1, transparent: true, opacity: 0.75 }));
  lip.rotation.x = Math.PI / 2; lip.position.y = RIM + 0.4; scene.add(lip);
  // the brine: a body of liquid and its evaporating surface
  const brineMat = new THREE.MeshPhysicalMaterial({ color: 0x9fd0de, roughness: 0.15, transparent: true, opacity: 0.2, depthWrite: false });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(DISH_R - W - 0.1, DISH_R - W - 0.1, BRINE_TOP - FLOOR - 1.6, 96), brineMat);
  body.position.y = (BRINE_TOP + FLOOR + 1.6) / 2; scene.add(body);
  const top = new THREE.Mesh(new THREE.RingGeometry(envelope * 1.45, DISH_R - W - 0.1, 96), new THREE.MeshPhysicalMaterial({ color: 0xb9e0ea, roughness: 0.05, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
  top.rotation.x = -Math.PI / 2; top.position.y = BRINE_TOP; scene.add(top);
  // hot plate: steel body and a ceramic top
  const plate = new THREE.Mesh(new THREE.BoxGeometry(140, 8, 140), new THREE.MeshStandardMaterial({ color: 0xc9ced3, roughness: 0.4, metalness: 0.45 }));
  plate.position.y = FLOOR - 7.2; scene.add(plate);
  const ceramic = new THREE.Mesh(new THREE.BoxGeometry(128, 0.8, 128), new THREE.MeshStandardMaterial({ color: 0xf1f1ee, roughness: 0.7 }));
  ceramic.position.y = FLOOR - 2.9; scene.add(ceramic);
}

const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
function placedAt(t) { return t < 0 ? Math.round(sites.length * 0.3) : Math.min(sites.length, Math.round(sites.length * (0.04 + 0.96 * Math.min(1, t / GROW_S)))); }
function pose(t, clock) {
  const placed = placedAt(t);
  let a = 0, b = 0;
  for (let i = 0; i < placed; i += 1) {
    const s = sites[i];
    // the newest ions fly in from the brine over their last half second
    const age = t < 0 ? 9 : t - (((i / sites.length) - 0.04) / 0.96) * GROW_S;
    const f = Math.min(1, Math.max(0, age / 0.5));
    v3.copy(s.p).multiplyScalar(1 + (1 - f) * 0.9);
    m4.compose(v3, q, one);
    if (s.el === 'Na') na.setMatrixAt(a++, m4); else cl.setMatrixAt(b++, m4);
  }
  // brine thins as the crystal takes ions out of it
  const left = Math.round(N_BRINE * (1 - 0.7 * placed / sites.length));
  for (let i = 0; i < left * 2; i += 1) {
    const s = brine[i];
    v3.set(s.p.x + Math.sin(clock * 0.4 + s.w) * 1.2, s.p.y + Math.cos(clock * 0.33 + s.w) * 1.2, s.p.z + Math.sin(clock * 0.27 + s.w * 2) * 1.2);
    m4.compose(v3, q, one);
    if (s.el === 'Na') na.setMatrixAt(a++, m4); else cl.setMatrixAt(b++, m4);
  }
  na.count = a; cl.count = b; na.instanceMatrix.needsUpdate = true; cl.instanceMatrix.needsUpdate = true;
  return placed;
}
function readout(t) {
  const placed = placedAt(t);
  let pn = 0; for (let i = 0; i < placed; i += 1) if (sites[i].el === 'Na') pn += 1;
  const pc = placed - pn;
  $('r-count').textContent = `${fmt(pn)} · ${fmt(pc)}`;
  const q = pn - pc;
  $('r-charge').textContent = q === 0 ? '0 · balanced' : `${q > 0 ? '+' : '−'}${Math.abs(q)} (finishing a layer)`;
  $('r-d').textContent = `${fmt(SA.nearest(), 3)} Å`;
  $('r-rr').textContent = `${fmt(SA.R_NA + SA.R_CL, 2)} Å`;
  $('r-rho').textContent = `${fmt(SA.density(), 3)} g/cm³ (measured 2.165)`;
  const g = SA.ionsInCube(1e-3), e = Math.floor(Math.log10(g));
  $('r-grain').textContent = `${fmt(g / 10 ** e, 2)} × 10^${e}`;
  $('r-bh').textContent = `${fmt(SA.formationEnthalpy(), 1)} kJ/mol`;
  $('t-na').textContent = fmt(pn); $('t-cl').textContent = fmt(pc);
}

const size = watchSize(stage, renderer, camera, frameCamera);
const render = () => { controls.update(); renderer.render(scene, camera); };
$('grow').addEventListener('click', () => {
  if (reduceMotion) { state.t = GROW_S; pose(state.t, 0); readout(state.t); render(); return; }
  state.t = 0; $('grow').textContent = 'Grow it again';
});
const tAt = params.has('t') ? Number(params.get('t')) : null;
if (reduceMotion || (CAPTURE && tAt !== null)) {
  state.t = tAt ?? GROW_S; pose(state.t, 0); readout(state.t);
  controls.enableDamping = false;
  controls.addEventListener('change', () => renderer.render(scene, camera));
  window.addEventListener('resize', () => requestAnimationFrame(render));
  window.addEventListener('atoms-webgl-resume', render);
  render(); ready();
} else {
  state.t = 0;   // the idle state is the growth itself: the cube fills its red outline, holds, and grows again
  readout(state.t);
  let acc = 0;
  runLoop({
    isLost, size,
    frame: (t, dt) => {
      state.t += dt; acc += dt;
      if (state.t > GROW_S + HOLD_S) state.t = 0;
      if (acc > 0.15) { acc = 0; readout(state.t); }
      pose(state.t, t);
      controls.update(); renderer.render(scene, camera);
    },
  });
}
window.__ready = true;
