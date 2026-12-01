import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, fmt, params, CAPTURE, reduceMotion, isPhone, fail, makeRenderer, watchSize, runLoop, wireCardToggle, ready } from '../assets/applied-common.js';
import * as SV from '../assets/sieve-core.js';
import { GEOMETRIES } from '../demos/04-molecules/geometries.js';

if (CAPTURE) document.body.classList.add('capture');
wireCardToggle();

// Three levels, one scale each: the dryer column (metres), one bead (3 mm) and, filling the
// main view, one eight-ring window of one LTA cage in ångströms. The K+ in that window is the red.
const SPECIES = ['water', 'ammonia', 'carbon-dioxide', 'methane'];
const PERIOD = 26, ADS_END = 19, PRELOAD = 2;
const state = { t: 0 };

const canvas = $('scene'), stage = $('stage');
let renderer, isLost;
try { ({ renderer, isLost } = makeRenderer(canvas)); } catch (e) { fail('This dryer needs a browser that can draw 3D graphics. Here is a still of the scene.'); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.autoClear = false;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 600);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 22; controls.maxDistance = 140;
const light = (sc) => {
  sc.add(new THREE.HemisphereLight(0xffffff, 0xc8d2da, 1.7));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(30, 50, 70); sc.add(key);
};
light(scene);

// ---------- the cage (Å) ----------
const CAGE = SV.ltaCage();
const W = CAGE.window;                                   // the front eight-ring sits in the plane z = W
const opening = SV.GRADE_3A, kY = SV.kOffsetFor(opening);
const holeY = -SV.RING8_FREE / 2 + opening / 2;          // centre of the 3.0 Å opening left beside the K+
const HOLE = new THREE.Vector3(0, holeY, W);
const cage = new THREE.Group(); scene.add(cage);
const V = CAGE.T.map((p) => new THREE.Vector3(...p));
// Si and Al alternate around every ring (Si/Al = 1 in zeolite A): two-colour the cage graph
const side = new Array(V.length).fill(-1); side[0] = 0;
const adj = V.map(() => []); CAGE.edges.forEach(([i, j]) => { adj[i].push(j); adj[j].push(i); });
for (const queue = [0]; queue.length;) { const i = queue.shift(); for (const j of adj[i]) if (side[j] < 0) { side[j] = 1 - side[i]; queue.push(j); } }
const SI = new THREE.Color(0xd2b25a), AL = new THREE.Color(0x8d9aa8), OX = new THREE.Color(0xe6e9ec);
// The front eight-ring (8 Si/Al, 8 O) is drawn at full colour; the rest of the cage steps back as pale ink.
const inRing = (p) => Math.abs(p.z - W) < 1e-6;
const ringT = V.map((p, i) => i).filter((i) => inRing(V[i])), restT = V.map((p, i) => i).filter((i) => !inRing(V[i]));
const ringE = CAGE.edges.filter(([i, j]) => inRing(V[i]) && inRing(V[j])), restE = CAGE.edges.filter(([i, j]) => !(inRing(V[i]) && inRing(V[j])));
// pale ink: one 35% layer (a depth-only pass first, so overlapping atoms do not stack darker)
const PALE = new THREE.MeshStandardMaterial({ color: 0x525d68, roughness: 0.8, transparent: true, opacity: 0.35, depthWrite: false, depthFunc: THREE.LessEqualDepth });
const PALE_DEPTH = new THREE.MeshBasicMaterial({ colorWrite: false });
const ball = new THREE.IcosahedronGeometry(1, 2), stick = new THREE.CylinderGeometry(0.16, 0.16, 1, 8);
const tMesh = new THREE.InstancedMesh(ball, new THREE.MeshStandardMaterial({ roughness: 0.45 }), ringT.length);
const oMesh = new THREE.InstancedMesh(ball, new THREE.MeshStandardMaterial({ roughness: 0.5 }), ringE.length);
const sticks = new THREE.InstancedMesh(stick, new THREE.MeshStandardMaterial({ color: 0xb9c1c8, roughness: 0.5 }), ringE.length * 2);
const paleT = new THREE.InstancedMesh(ball, PALE, restT.length), paleO = new THREE.InstancedMesh(ball, PALE, restE.length), paleS = new THREE.InstancedMesh(stick, PALE, restE.length * 2);
paleT.renderOrder = paleO.renderOrder = paleS.renderOrder = -1;   // the pale cage draws first, so the window always sits on top of it
const paleDepth = [paleT, paleO, paleS].map((pm) => { const d = new THREE.InstancedMesh(pm.geometry, PALE_DEPTH, pm.count); d.instanceMatrix = pm.instanceMatrix; d.renderOrder = -2; return d; });
cage.add(...paleDepth, paleT, paleO, paleS, tMesh, oMesh, sticks);
{
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  ringT.forEach((i, n) => { m.compose(V[i], q, s.setScalar(0.5)); tMesh.setMatrixAt(n, m); tMesh.setColorAt(n, side[i] ? AL : SI); });
  restT.forEach((i, n) => { m.compose(V[i], q, s.setScalar(0.5)); paleT.setMatrixAt(n, m); });
  for (const [list, oM, sM, ring] of [[ringE, oMesh, sticks, true], [restE, paleO, paleS, false]]) {
    let n = 0;
    list.forEach(([i, j], e) => {
      const mid = V[i].clone().add(V[j]).multiplyScalar(0.5);
      // bridging O bows outward (T–O–T about 145°); the window's own eight O keep the true 1.35 Å radius
      if (!ring) mid.addScaledVector(mid.clone().normalize(), 0.42);
      m.compose(mid, q, s.setScalar(ring ? SV.O_RADIUS : 0.62)); oM.setMatrixAt(e, m); if (ring) oM.setColorAt(e, OX);
      for (const k of [i, j]) {
        const d = mid.clone().sub(V[k]), len = d.length();
        q.setFromUnitVectors(up, d.clone().normalize());
        m.compose(V[k].clone().addScaledVector(d, 0.5), q, s.set(1, len, 1)); sM.setMatrixAt(n++, m);
      }
      q.identity();
    });
  }
}
// K+ in the window: the one thing to watch. It sits in the ring's own plane at its upper edge, narrowing the opening.
const kIon = new THREE.Mesh(new THREE.IcosahedronGeometry(SV.K_RADIUS, 3), new THREE.MeshStandardMaterial({ color: 0xd01212, roughness: 0.3 }));
kIon.position.set(...SV.kSite(CAGE, opening)); cage.add(kIon);
// labels and the Å scale bar, in ink
function label(text, h = 1.1, bold = true) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), px = 64;
  x.font = `${bold ? 700 : 400} ${px}px "Space Mono", monospace`;
  c.width = Math.ceil(x.measureText(text).width) + 16; c.height = px + 20;
  x.font = `${bold ? 700 : 400} ${px}px "Space Mono", monospace`; x.fillStyle = '#16191d'; x.textBaseline = 'middle'; x.fillText(text, 8, c.height / 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.scale.set(h * c.width / c.height, h, 1); sp.renderOrder = 5; return sp;
}
const ink = new THREE.MeshBasicMaterial({ color: 0x16191d });
const bar = new THREE.Group(); cage.add(bar);
{
  const b = new THREE.Mesh(new THREE.BoxGeometry(opening, 0.12, 0.12), ink); bar.add(b);
  for (const x of [-opening / 2, opening / 2]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.12), ink); t.position.x = x; bar.add(t); }
  const l = label('3 Å'); l.position.set(0, -0.85, 0); bar.add(l);
  bar.position.set(0, -SV.RING8_FREE / 2 - 3.1, W + 0.6);
}
{
  const pts = []; for (let i = 0; i <= 64; i += 1) { const a = (i / 64) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * opening / 2, holeY + Math.sin(a) * opening / 2, W + 0.05)); }
  const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0x16191d, dashSize: 0.28, gapSize: 0.18 }));
  ring.computeLineDistances(); cage.add(ring);
}
const kLab = label('K⁺', 1.05); kLab.position.set(1.95, kY + 1.2, W + 1.6); cage.add(kLab);

// ---------- the gas: the lesson's own models ----------
const CPK = { H: [0xffffff, 0.3], C: [0x4a4f55, 0.52], N: [0x3a62d8, 0.5], O: [0x1f9e8f, 0.5] };
const atomMesh = {};
for (const [el, [color]] of Object.entries(CPK)) {
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ color, roughness: 0.35 }), 600);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh); atomMesh[el] = mesh;
}
// each molecule carries a faint shell of its kinetic diameter: the size the window actually sees
const shells = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 3), new THREE.MeshStandardMaterial({ color: 0x9aa6b2, roughness: 0.9, transparent: true, opacity: 0.1, depthWrite: false }), 120);
shells.instanceMatrix.setUsage(THREE.DynamicDrawUsage); shells.frustumCulled = false; shells.renderOrder = 2; scene.add(shells);
const MODELS = {};
for (const id of SPECIES) {
  const g = GEOMETRIES[id];
  const c = g.atoms.reduce((a, t) => [a[0] + t.x, a[1] + t.y, a[2] + t.z], [0, 0, 0]).map((x) => x / g.atoms.length);
  MODELS[id] = g.atoms.map((t) => ({ el: t.el, p: new THREE.Vector3(t.x - c[0], t.y - c[1], t.z - c[2]) }));
}
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
// slots inside the cage, on a shell just inside the framework
const SLOTS = [];
for (let i = 0; i < 16; i += 1) {
  const y = 1 - (i + 0.5) / 8, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996;
  SLOTS.push(new THREE.Vector3(Math.cos(a) * r * 3.3, y * 3.0, -Math.abs(Math.sin(a) * r) * 2.4 - 0.4 + (i % 3) * 0.6));
}
// one adsorb–regenerate cycle, scripted so the first pass and the first bounce land within 2 s
const ORDER = ['water', 'carbon-dioxide', 'methane', 'ammonia', 'water', 'methane', 'carbon-dioxide', 'water', 'ammonia', 'methane', 'water', 'carbon-dioxide', 'water', 'methane', 'ammonia', 'carbon-dioxide', 'water', 'methane', 'water', 'ammonia', 'carbon-dioxide', 'water'];
const TA = 2.0;  // seconds from the edge of view to the window
const events = [];
function build() {
  seed = 11; events.length = 0;
  let slot = 0;
  for (let k = 0; k < PRELOAD; k += 1) events.push({ id: 'water', pre: true, pass: true, slot: slot++, tHit: -10, spin: new THREE.Vector3(1, 1.4, 0.7) });
  ORDER.forEach((id, k) => {
    const tHit = 0.7 + k * 0.78 + (k === 1 ? -0.3 : 0);
    if (tHit > ADS_END - 0.6) return;
    const pass = SV.KINETIC[id].d < opening;
    const a = rnd() * Math.PI * 2;
    events.push({
      id, pass, tHit, slot: pass ? slot++ : -1,
      from: new THREE.Vector3(-15 + Math.cos(a) * 3, -3 + Math.sin(a) * 5, W + 9),
      kick: new THREE.Vector3(-4 - rnd() * 14, -9 + rnd() * 16, W + 11),
      jit: new THREE.Vector3((rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.4, 0),
      spin: new THREE.Vector3(rnd() * 3, rnd() * 3, rnd() * 3),
    });
  });
  // regeneration: hot purge gas drives the loaded water and ammonia back out, newest first
  const loaded = events.filter((e) => e.pass && !e.pre).reverse();
  loaded.forEach((e, i) => { e.tOut = ADS_END + 0.4 + i * 0.38; e.exit = new THREE.Vector3((rnd() - 0.5) * 22, (rnd() - 0.5) * 12, W + 13); });
  // background gas drifting in front of the crystal
  for (let i = 0; i < (isPhone ? 10 : 18); i += 1) {
    const id = SPECIES[i % 4];
    let bx = -17 + rnd() * 31, by = -9 + rnd() * 15;
    if (Math.abs(bx) < 9 && Math.abs(by) < 9) bx = bx < 0 ? -9 - Math.abs(bx) * 0.9 : 9 + bx * 0.6;
    events.push({ id, drift: true, base: new THREE.Vector3(bx, by, W + 3 + rnd() * 8), ph: rnd() * 6.28, spin: new THREE.Vector3(rnd() * 2, rnd() * 2, rnd() * 2) });
  }
}
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
function molPos(e, t, out) {
  if (e.drift) {
    const s = t * 0.35 + e.ph;
    return out.set(e.base.x + Math.sin(s) * 2.4, e.base.y + Math.cos(s * 0.8) * 1.6, e.base.z + Math.sin(s * 0.6) * 1.8);
  }
  const slot = e.slot >= 0 ? SLOTS[e.slot] : null;
  if (e.pre) return out.copy(slot).add(tmp.set(Math.sin(t * 2 + e.slot) * 0.15, Math.cos(t * 1.7 + e.slot) * 0.15, 0));
  const front = tmp2.copy(HOLE).add(e.jit).setZ(W + 2.2);
  const t0 = e.tHit - TA;
  if (t < t0) return null;
  if (t < e.tHit) {
    const u = (t - t0) / TA;
    return out.copy(e.from).lerp(front, u);
  }
  if (e.pass) {
    if (e.tOut !== undefined && t >= e.tOut) {
      const u = (t - e.tOut) / 2.2;
      if (u >= 1) return null;
      if (u < 0.35) return out.copy(slot).lerp(HOLE, ease(u / 0.35));
      return out.copy(HOLE).lerp(e.exit, (u - 0.35) / 0.65);
    }
    const u = (t - e.tHit) / 1.4;
    if (u < 0.45) return out.copy(front).lerp(tmp.copy(HOLE).setZ(W - 1.2), ease(u / 0.45));
    out.copy(tmp.copy(HOLE).setZ(W - 1.2)).lerp(slot, ease((u - 0.45) / 0.55));
    return out.add(tmp.set(Math.sin(t * 2 + e.slot) * 0.15, Math.cos(t * 1.7 + e.slot) * 0.15, 0));
  }
  // too wide: its shell meets the ring and it rebounds
  const contact = tmp.copy(front).setZ(W + 1.15 + SV.KINETIC[e.id].d / 2 - opening / 2);
  const u = (t - e.tHit) / 2.4;
  if (u >= 1) return null;
  if (u < 0.1) return out.copy(front).lerp(contact, u / 0.1);
  return out.copy(contact).lerp(e.kick, ease((u - 0.1) / 0.9));
}
const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), w3 = new THREE.Vector3(), q = new THREE.Quaternion(), eul = new THREE.Euler(), s3 = new THREE.Vector3();
function pose(t) {
  const counts = { H: 0, C: 0, N: 0, O: 0 }; let ns = 0;
  for (const e of events) {
    if (!molPos(e, t, v3)) continue;
    eul.set(e.spin.x * t, e.spin.y * t, e.spin.z * t); q.setFromEuler(eul);
    for (const a of MODELS[e.id]) {
      w3.copy(a.p).applyQuaternion(q).add(v3);
      const r = CPK[a.el][1]; m4.compose(w3, q, s3.setScalar(r));
      const mesh = atomMesh[a.el]; if (counts[a.el] < 600) mesh.setMatrixAt(counts[a.el]++, m4);
    }
    if (ns < 120) { q.identity(); m4.compose(v3, q, s3.setScalar(SV.KINETIC[e.id].d)); shells.setMatrixAt(ns++, m4); }
  }
  for (const [el, mesh] of Object.entries(atomMesh)) { mesh.count = counts[el]; mesh.instanceMatrix.needsUpdate = true; }
  shells.count = ns; shells.instanceMatrix.needsUpdate = true;
  poseInsets(t);
}
function tally(t) {
  const res = {}; SPECIES.forEach((id) => { res[id] = { inside: 0, bounced: 0 }; });
  for (const e of events) {
    if (e.drift) continue;
    if (e.pass) { if (e.pre || (t >= e.tHit + 0.6 && !(e.tOut !== undefined && t >= e.tOut + 0.8))) res[e.id].inside += 1; }
    else if (t >= e.tHit) res[e.id].bounced += 1;
  }
  return res;
}
const loading = (t) => { const r = tally(t); return SPECIES.reduce((a, id) => a + r[id].inside, 0); };

// ---------- insets: the dryer column and one bead, each its own small scene ----------
const colScene = new THREE.Scene(); light(colScene);
const colCam = new THREE.PerspectiveCamera(26, 1, 1, 400);
const steel = new THREE.MeshStandardMaterial({ color: 0xbfc7cf, roughness: 0.35, metalness: 0.55, side: THREE.DoubleSide });
const tower = new THREE.Group(); colScene.add(tower);
tower.add(new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 30, 48, 1, true, Math.PI * 0.2, Math.PI * 1.6), steel));
{ const capT = new THREE.Mesh(new THREE.SphereGeometry(7, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), steel); capT.position.y = 15; tower.add(capT);
  const capB = capT.clone(); capB.rotation.x = Math.PI; capB.position.y = -15; tower.add(capB);
  for (const y of [-20, 20]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 5, 16), steel); p.position.y = y; tower.add(p); } }
const N_BEADS = isPhone ? 700 : 1800;
const beadMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), N_BEADS);
const beadY = new Float32Array(N_BEADS), beadTone = new Float32Array(N_BEADS);
{
  let s = 3; const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), qq = new THREE.Quaternion(), sc = new THREE.Vector3();
  for (let i = 0; i < N_BEADS; i += 1) {
    const rad = 6.4 * Math.sqrt(r()), a = Math.PI * 0.2 + r() * Math.PI * 1.6, y = -14 + r() * 28;
    v.set(Math.cos(a) * rad, y, Math.sin(a) * rad); m.compose(v, qq, sc.setScalar(0.85 + r() * 0.3)); beadMesh.setMatrixAt(i, m);
    beadY[i] = y; beadTone[i] = r() * 0.1;
  }
}
tower.add(beadMesh);
// the bead picked out for inset 2, ringed in ink
const pick = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.22, 8, 32), ink); pick.position.set(-2.5, 3, 6.6); tower.add(pick);
tower.rotation.y = -0.35;
colCam.position.set(0, 4, 92); colCam.lookAt(0, 0, 0);
const DRY = new THREE.Color(0xe2d4b0), WET = new THREE.Color(0x9c8a64), HOT = new THREE.Color(0xe7b45a), cTmp = new THREE.Color();
let frontShown = -1;
function poseColumn(t) {
  // gas enters at the bottom; the loaded zone climbs as the cage fills, and the hot purge clears it from the top
  const fill = Math.min(1, loading(t) / 13), regen = t > ADS_END ? Math.min(1, (t - ADS_END) / 5) : 0;
  const front = -14 + 28 * fill * (1 - regen);
  const key = Math.round(front * 4) + (regen > 0 ? 1000 + Math.round(regen * 20) : 0);
  if (key === frontShown) return; frontShown = key;
  for (let i = 0; i < N_BEADS; i += 1) {
    const base = beadY[i] < front ? WET : DRY;
    cTmp.copy(base); if (regen > 0 && regen < 1 && beadY[i] > 14 - 28 * regen) cTmp.lerp(HOT, 0.65);
    cTmp.offsetHSL(0, 0, beadTone[i] - 0.05); beadMesh.setColorAt(i, cTmp);
  }
  beadMesh.instanceColor.needsUpdate = true;
}
const beadScene = new THREE.Scene(); light(beadScene);
const beadCam = new THREE.PerspectiveCamera(26, 1, 1, 200);
const crystals = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xe8dcbc, roughness: 0.75 }), isPhone ? 500 : 1100);
{
  let s = 7; const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), qq = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3();
  for (let i = 0; i < crystals.count; i += 1) {
    const u = r() * 2 - 1, a = r() * Math.PI * 2, rr = 10 * Math.cbrt(0.55 + 0.45 * r());
    v.set(Math.sqrt(1 - u * u) * Math.cos(a) * rr, Math.sqrt(1 - u * u) * Math.sin(a) * rr, u * rr);
    e.set(r() * 3, r() * 3, r() * 3); qq.setFromEuler(e); m.compose(v, qq, sc.setScalar(1.2 + r() * 1.3)); crystals.setMatrixAt(i, m);
    crystals.setColorAt(i, new THREE.Color().setHSL(0.12, 0.3, 0.7 + r() * 0.12));
  }
}
const beadG = new THREE.Group(); beadG.add(crystals); beadScene.add(beadG);
const binder = new THREE.Mesh(new THREE.SphereGeometry(9.6, 48, 32), new THREE.MeshStandardMaterial({ color: 0xcdbf9c, roughness: 0.95 })); beadG.add(binder);
// one crystal outlined in ink: the main view is a window in it
const pickC = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.6, 2.6, 2.6)), new THREE.LineBasicMaterial({ color: 0x16191d }));
pickC.position.set(2.6, 3.4, 9.9); beadG.add(pickC);
beadCam.position.set(0, 0, 58); beadCam.lookAt(0, 0, 0);
function poseInsets(t) { poseColumn(t); beadG.rotation.y = 0.35 + Math.sin(t * 0.12) * 0.12; }

// ---------- camera: the window fills the gap between the idea card and the readout ----------
const SHARE = CAPTURE && params.get('view') === 'share';
let vw = 1, vh = 1;
function frameCamera(w, h) {
  vw = w; vh = h;
  const portrait = h > w;
  const aim = new THREE.Vector3(0.6, -0.4, 2.2);
  const dir = new THREE.Vector3(0.2, 0.12, 1).normalize();
  let dist, cx, cy;
  if (portrait) { dist = 54; cx = w / 2; cy = Math.min(h * 0.5, 280 + (h - 400) * 0.32); camera.fov = 44; }
  else {
    const left = Math.min(520, w * 0.42), right = w > 1060 ? w - 380 : w - 20;
    cx = (left + right) / 2 + 10; cy = h * 0.5; dist = 45 * Math.max(1, 760 / Math.min(right - left + 260, 760)); camera.fov = 30;
  }
  if (SHARE) { cx = w * 0.6; cy = h * 0.4; dist = 50; }
  camera.position.copy(aim).addScaledVector(dir, dist); controls.target.copy(aim);
  camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
  camera.updateProjectionMatrix(); controls.update();
}

// ---------- readout ----------
function readout(t) {
  const res = tally(t);
  $('mol-rows').innerHTML = SPECIES.map((id) => {
    const k = SV.KINETIC[id], pass = k.d < opening;
    return `<tr><td>${k.label} ${k.formula}</td><td>${fmt(k.d, 2)} Å</td><td>${pass ? 'enters' : 'too wide'}</td><td>${res[id].inside}</td><td>${res[id].bounced}</td></tr>`;
  }).join('');
  const inside = SPECIES.reduce((a, id) => a + res[id].inside, 0), out = SPECIES.reduce((a, id) => a + res[id].bounced, 0);
  $('t-in').textContent = inside; $('t-out').textContent = out;
  $('phase').textContent = t < ADS_END ? 'drying the gas' : t < ADS_END + 5 ? 'regenerating: hot gas drives the water out' : 'dry again';
}

// ---------- loop ----------
const size = watchSize(stage, renderer, camera, frameCamera);
const BG = new THREE.Color(0xf4f1ea);
function drawInset(el, sc, cam) {
  const r = el.getBoundingClientRect(), c = canvas.getBoundingClientRect();
  if (r.width < 4 || r.height < 4 || getComputedStyle(el.closest('.levels')).display === 'none') return;
  const x = r.left - c.left, y = c.bottom - r.bottom;
  cam.aspect = r.width / r.height; cam.updateProjectionMatrix();
  renderer.setScissorTest(true); renderer.setScissor(x, y, r.width, r.height); renderer.setViewport(x, y, r.width, r.height);
  sc.background = BG; renderer.clear(); renderer.render(sc, cam);
  renderer.setScissorTest(false);
}
const insetCol = $('inset-col'), insetBead = $('inset-bead');
function render() {
  controls.update();
  const c = canvas.getBoundingClientRect();
  renderer.setViewport(0, 0, c.width, c.height); renderer.clear(); renderer.render(scene, camera);
  drawInset(insetCol, colScene, colCam); drawInset(insetBead, beadScene, beadCam);
  renderer.setViewport(0, 0, c.width, c.height);
}
build();
$('flow').addEventListener('click', () => {
  state.t = 0; frontShown = -1;
  if (reduceMotion) { state.t = 12; pose(12); readout(12); render(); }
});
const tAt = params.has('t') ? Number(params.get('t')) : null;
if (reduceMotion || (CAPTURE && tAt !== null)) {
  state.t = tAt ?? 12; pose(state.t); readout(state.t);
  controls.enableDamping = false;
  controls.addEventListener('change', render);
  window.addEventListener('resize', () => requestAnimationFrame(render));
  window.addEventListener('atoms-webgl-resume', render);
  requestAnimationFrame(render); ready();
} else {
  // the gas is already moving when the page opens and two waters are already inside
  let acc = 1;
  runLoop({
    isLost, size,
    frame: (t, dt) => {
      state.t += dt; if (state.t >= PERIOD) state.t -= PERIOD;
      acc += dt; if (acc > 0.25) { acc = 0; readout(state.t); }
      pose(state.t); render();
    },
  });
}
window.__ready = true;
