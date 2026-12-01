import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, fmt, params, CAPTURE, reduceMotion, isPhone, fail, makeRenderer, watchSize, runLoop, wireCardToggle, ready } from '../assets/applied-common.js';
import * as BR from '../assets/breath-core.js';
import { N_A } from '../assets/constants-core.js';

if (CAPTURE) document.body.classList.add('capture');
wireCardToggle();

const SAMPLE_ML = BR.SAMPLE_ML, E_PER = 4, BLOW_S = 3.2, TAU = 1.4, RUN_S = 9;
const N_AIR = isPhone ? 1100 : 2600, N_ETH_MAX = isPhone ? 260 : 620, N_E = isPhone ? 220 : 300, N_H = isPhone ? 300 : 700;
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
// The camera fits the device into the open gap between the cards, measured from the page itself.
function gapRect(w, h, portrait) {
  const r = (sel) => { const el = document.querySelector(sel); const b = el && el.getBoundingClientRect(); return b && b.width > 0 && getComputedStyle(el).display !== 'none' ? b : null; };
  const idea = r('.hud-top'), plot = r('.panel-plot'), card = r('#card');
  if (portrait) {
    const top = idea ? idea.bottom + 12 : h * 0.1, bottom = plot ? plot.top - 12 : card ? card.top - 12 : h * 0.9;
    return { left: 12, right: w - 12, top, bottom };
  }
  // desktop: the cell, wire and display fill the band under the idea card; the mouthpiece may run off the left
  return { left: 28, right: (card ? card.left : w) - 18, top: idea ? idea.bottom - 36 : h * 0.12, bottom: plot ? plot.top - 14 : h * 0.88 };
}
const FIT_DESK = [[-40, -19, -14], [66, 19, 14]], FIT_PHONE = [[-95, -19, -14], [66, 19, 14]];
let portraitNow = false;
const CLEAR = 26;   // px between the case and the idea card at desktop sizes (24 asked, 2 spare)
function frameCamera(w, h) {
  const portrait = h > w; portraitNow = portrait;
  camera.fov = portrait ? 40 : 30;
  dev.rotation.z = portrait ? -Math.PI / 2 : 0.13;            // upright on a phone, mouthpiece at the top, as it is held
  lcdG.rotation.z = portrait ? Math.PI / 2 : -0.13; lcdG.scale.setScalar(portrait ? 0.8 : 1);   // the display text stays level
  dev.updateMatrixWorld(true);
  const rect = gapRect(w, h, portrait), [lo, hi] = portrait ? FIT_PHONE : FIT_DESK;
  const pts = []; for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) pts.push(new THREE.Vector3(x, y, z).applyMatrix4(dev.matrixWorld));
  const aim = new THREE.Vector3(); pts.forEach((p) => aim.add(p)); aim.multiplyScalar(1 / pts.length);
  const dir = (portrait ? new THREE.Vector3(0.1, 0.2, 1) : new THREE.Vector3(0.1, 0.34, 1)).normalize();
  const box = () => { camera.updateMatrixWorld(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { const v = p.clone().project(camera); const X = (v.x + 1) / 2 * w, Y = (1 - v.y) / 2 * h; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } return { x0, x1, y0, y1 }; };
  let d = 300; camera.clearViewOffset(); camera.aspect = w / h;
  for (let k = 0; k < 6; k += 1) {
    camera.position.copy(aim).addScaledVector(dir, d); camera.lookAt(aim); camera.updateProjectionMatrix();
    const b = box(); d *= Math.max((b.x1 - b.x0) / (rect.right - rect.left), (b.y1 - b.y0) / (rect.bottom - rect.top));
  }
  camera.position.copy(aim).addScaledVector(dir, d); camera.lookAt(aim); camera.updateProjectionMatrix();
  let b = box(), ox = (rect.left + rect.right) / 2 - (b.x0 + b.x1) / 2, oy = (rect.top + rect.bottom) / 2 - (b.y0 + b.y1) / 2, clear = null;
  if (!portrait) {
    // desktop: slide the case down and right until its outline clears the idea card by CLEAR px, shrinking a little only if it must
    const ideaEl = document.querySelector('.idea'), ib = ideaEl && ideaEl.getBoundingClientRect(), plot = document.querySelector('.panel-plot');
    const floor = plot && getComputedStyle(plot).display !== 'none' ? plot.getBoundingClientRect().top - 10 : h - 10;
    const outline = [], sil = silhouette(0);   // the outline, densified so long straight edges are measured along their length
    for (const z of [-14, 14]) sil.forEach((q, j) => { const n = sil[(j + 1) % sil.length], steps = Math.max(1, Math.ceil(q.distanceTo(n))); for (let u = 0; u < steps; u += 1) outline.push(new THREE.Vector3(q.x + (n.x - q.x) * u / steps, q.y + (n.y - q.y) * u / steps, z)); });
    for (const [x, y] of [[-49, -25.5], [-11, -25.5], [-49, -21.5]]) outline.push(new THREE.Vector3(x, y, 0));   // the vent label
    outline.push(EXH0.clone().addScaledVector(EXH, 13));
    const wpts = outline.map((v) => v.applyMatrix4(dev.matrixWorld));
    const proj = () => { camera.updateMatrixWorld(); return wpts.map((p) => { const v = p.clone().project(camera); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; }); };
    const gap = (P, dx, dy) => { let m = 1e9; for (const [x, y] of P) { const X = x + dx, Y = y + dy; if (X < 0) continue; const ex = Math.max(ib.left - X, 0, X - ib.right), ey = Math.max(ib.top - Y, 0, Y - ib.bottom); m = Math.min(m, Math.hypot(ex, ey)); } return m; };
    if (ib && ib.width > 0) for (let k = 0; k < 14; k += 1) {
      const P = proj(); let best = null;
      const xr = Math.max(...P.map((q) => q[0])), yb = Math.max(...P.map((q) => q[1]));
      for (let dy = 0; oy + dy + yb <= floor; dy += 2) for (let dx = 0; ox + dx + xr <= rect.right; dx += 2) {
        if (best && dx * dx + dy * dy >= best[2]) break;
        if (gap(P, ox + dx, oy + dy) >= CLEAR) { best = [dx, dy, dx * dx + dy * dy]; break; }
      }
      if (best) { ox += best[0]; oy += best[1]; clear = gap(P, ox, oy); break; }
      d *= 1.03; camera.position.copy(aim).addScaledVector(dir, d); camera.lookAt(aim); camera.updateProjectionMatrix();
      b = box(); ox = (rect.left + rect.right) / 2 - (b.x0 + b.x1) / 2; oy = (rect.top + rect.bottom) / 2 - (b.y0 + b.y1) / 2;
    }
  }
  camera.setViewOffset(w, h, -ox, -oy, w, h);
  controls.target.copy(aim); camera.updateProjectionMatrix(); controls.update();
  window.__fit = { rect, clear, box: { left: b.x0 + ox, right: b.x1 + ox, top: b.y0 + oy, bottom: b.y1 + oy } };   // read by the visual QA
}
scene.add(new THREE.HemisphereLight(0xffffff, 0xcfd6cc, 1.6));
const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(40, 90, 120); scene.add(key);
const dev = new THREE.Group(); scene.add(dev);

// ---------- the handheld, cut away along its length ----------
// Breath enters the mouthpiece (left), most of it leaves through the exhaust port; at the end of
// the blow the sample piston pulls 1.0 mL through the fuel cell. Electrons from the anode run up
// the wire to the circuit board and the display, and back to the cathode.
const caseMat = new THREE.MeshStandardMaterial({ color: 0x3b4148, roughness: 0.42 });
const caseIn = new THREE.MeshStandardMaterial({ color: 0x5d646c, roughness: 0.8 });
const cutEdge = new THREE.MeshStandardMaterial({ color: 0xe6e8e4, roughness: 0.6 });
const glass = new THREE.MeshPhysicalMaterial({ color: 0xe9f3f6, roughness: 0.05, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide });
const bx = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); dev.add(b); return b; };
const ZB = -13;
// section hatching for every cut face of the shell
const hatchTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#ecebe5'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#4c5258'; g.lineWidth = 7;
  for (let k = -64; k <= 128; k += 21) { g.beginPath(); g.moveTo(k, 64); g.lineTo(k + 64, 0); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
})();
const hatchMat = (sx, sy) => { const t = hatchTex.clone(); t.needsUpdate = true; t.repeat.set(sx, sy); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, side: THREE.DoubleSide }); };
const hatchWorld = hatchMat(1 / 3.2, 1 / 3.2);
// silhouette of a generic handheld tester: rounded nose where the mouthpiece plugs in, a rounded grip end, finger grooves
function silhouette(i) {
  const L = -64 + i, R = 64 - i, T = 18 - i, B = -18 + i, r1 = 10 - i, r2 = 14 - i, pts = [];
  const arc = (cx, cy, r, a0, a1) => { for (let k = 0; k <= 10; k += 1) { const a = a0 + (a1 - a0) * k / 10; pts.push(new THREE.Vector2(cx + r * Math.cos(a), cy + r * Math.sin(a))); } };
  arc(L + r1, B + r1, r1, Math.PI, Math.PI * 1.5);
  for (let x = 14; x <= 50; x += 1) pts.push(new THREE.Vector2(x, B + 2.4 * Math.sin(Math.PI * (x - 14) / 12) ** 2));   // finger grooves
  arc(R - r2, B + r2, r2, -Math.PI / 2, 0);
  arc(R - r2, T - r2, r2, 0, Math.PI / 2);
  arc(L + r1, T - r1, r1, Math.PI / 2, Math.PI);
  return pts;
}
{
  // back shell, molded round at the back edge
  const back = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(silhouette(1.4)), { depth: 0.6, bevelEnabled: true, bevelThickness: 1.6, bevelSize: 1.4, bevelSegments: 5, curveSegments: 8 }), caseMat);
  back.position.z = ZB + 1.6; dev.add(back);
  const inner = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(silhouette(2))), caseIn); inner.position.z = ZB + 2.3; dev.add(inner);
  // the side wall, cut through at z = 0: its front cap is the hatched section
  const ring = new THREE.Shape(silhouette(0)); ring.holes.push(new THREE.Path(silhouette(2).slice().reverse()));
  const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: -ZB - 2.2, bevelEnabled: false, curveSegments: 8 }), [hatchWorld, caseMat]);
  wall.position.z = ZB + 2.2; dev.add(wall);
  // the front shell is kept over the grip, with the display and button on its face; its cut edges are hatched too
  const fr = [new THREE.Vector2(22, 2), new THREE.Vector2(64, 2)];
  for (let k = 0; k <= 12; k += 1) { const a = (k / 12) * Math.PI / 2; fr.push(new THREE.Vector2(50 + 14 * Math.cos(a), 4 + 14 * Math.sin(a))); }
  fr.push(new THREE.Vector2(22, 18));
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(fr), { depth: 2, bevelEnabled: false }), [caseMat, caseMat]); plate.position.z = 11; dev.add(plate);
  const st = [new THREE.Vector2(22, 18)];
  for (let k = 0; k <= 12; k += 1) { const a = Math.PI / 2 - (k / 12) * Math.PI / 2; st.push(new THREE.Vector2(50 + 14 * Math.cos(a), 4 + 14 * Math.sin(a))); }
  st.push(new THREE.Vector2(64, 2), new THREE.Vector2(62, 2));
  for (let k = 0; k <= 12; k += 1) { const a = (k / 12) * Math.PI / 2; st.push(new THREE.Vector2(50 + 12 * Math.cos(a), 4 + 12 * Math.sin(a))); }
  st.push(new THREE.Vector2(22, 16));
  const sw = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(st), { depth: 11, bevelEnabled: false }), caseMat); dev.add(sw);
  const cut = (w, h, x, y, z, ry, rx) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), hatchMat(w / 3.2, h / 3.2)); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0); dev.add(m); };
  cut(2, 16, 21.97, 10, 12, -Math.PI / 2);          // front plate, upright cut
  cut(11, 2, 21.97, 17, 5.5, -Math.PI / 2);         // top wall, upright cut
  cut(42, 2, 43, 1.97, 12, 0, Math.PI / 2);         // front plate, level cut
  cut(2, 11, 63, 1.97, 5.5, 0, Math.PI / 2);        // grip wall, level cut
}
// vent grille on the back shell, instanced
const grille = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.7, 0.7, 0.6, 12), new THREE.MeshStandardMaterial({ color: 0x1a1d21 }), 40);
{ const mm = new THREE.Matrix4(), rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)); let k = 0;
  for (let i = 0; i < 8; i += 1) for (let j = 0; j < 5; j += 1) { mm.compose(new THREE.Vector3(30 + i * 2.4, -12 + j * 2.4, ZB + 2.5), rot, new THREE.Vector3(1, 1, 1)); grille.setMatrixAt(k++, mm); } }
dev.add(grille);
// disposable mouthpiece and breath tube
const tubeX = (x0, x1, r, m) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, x1 - x0, 32, 1, true), m); t.rotation.z = Math.PI / 2; t.position.set((x0 + x1) / 2, 0, 0); dev.add(t); return t; };
tubeX(-92, -63, 4.4, new THREE.MeshPhysicalMaterial({ color: 0xf4f6f8, roughness: 0.2, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
for (let i = 0; i < 5; i += 1) { const rib = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.35, 8, 32), cutEdge); rib.rotation.y = Math.PI / 2; rib.position.set(-90 + i * 5, 0, 0); dev.add(rib); }
tubeX(-63, -12, 3.8, glass);
// exhaust port: the excess breath turns off the tube and leaves through a vent in the back shell
const EXH = new THREE.Vector3(0, -0.45, -0.89).normalize(), EXH0 = new THREE.Vector3(-38, -2.4, -1.2);
{ const exh = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 14, 24, 1, true), glass); exh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), EXH); exh.position.copy(EXH0).addScaledVector(EXH, 6); dev.add(exh);
  // label: one line on desktop, two beside the upright phone device
  const lines = isPhone ? ['excess breath', 'vents out the back'] : ['excess breath vents out the back'];
  const ventL = (() => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = isPhone ? 380 : 700; c.height = 52 * lines.length + 12; g.font = '700 34px "Space Mono", monospace'; g.fillStyle = '#1a1f1a'; g.textBaseline = 'middle'; lines.forEach((l, k) => g.fillText(l, 6, 32 + k * 52));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); const hgt = isPhone ? 9.5 : 3.5; sp.scale.set(hgt * c.width / c.height, hgt, 1); sp.renderOrder = 9; return sp; })();
  ventL.position.set(isPhone ? -38 : -30, isPhone ? -38 : -23.5, 0); if (!params.has('nolabel')) dev.add(ventL);
  if (isPhone && !params.has('nolabel')) {   // phone: a short leader from the label to the exhaust tube's mouth
    const ink = new THREE.MeshBasicMaterial({ color: 0x1a1f1a, depthTest: false }), end = EXH0.clone().addScaledVector(EXH, 13);
    const lead = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(-38, -21.8, 0), end), 1, 0.3, 6), ink); lead.renderOrder = 9; dev.add(lead);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), ink); dot.position.copy(end); dot.renderOrder = 9; dev.add(dot);
  } }  // share stills drop the label (the og card sits there)
// fuel-cell chamber with the platinum discs, shown big
tubeX(-12, -1, 9.5, glass);
const disc = (x, w, color, rough = 0.6, metal = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, w, 48), new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal })); m.rotation.z = Math.PI / 2; m.position.set(x, 0, 0); dev.add(m); return m; };
disc(0.2, 1.4, 0x3a3d40, 0.55, 0.5);   // anode, platinum black
disc(2.6, 3.4, 0xf1e6c8, 0.7);         // electrolyte wafer
disc(5.0, 1.4, 0x3a3d40, 0.55, 0.5);   // cathode, platinum black
for (const x of [-0.6, 5.8]) { const r = new THREE.Mesh(new THREE.TorusGeometry(9.2, 0.5, 10, 64), new THREE.MeshStandardMaterial({ color: 0xc9ced3, metalness: 0.7, roughness: 0.3 })); r.rotation.y = Math.PI / 2; r.position.x = x; dev.add(r); }
// sample piston behind the cell
const PIST0 = 9, PIST1 = 30;
tubeX(6, 34, 6.2, glass);
const piston = new THREE.Mesh(new THREE.CylinderGeometry(5.9, 5.9, 2.4, 32), new THREE.MeshStandardMaterial({ color: 0xc4c9ce, metalness: 0.6, roughness: 0.3 })); piston.rotation.z = Math.PI / 2; dev.add(piston);
const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 30, 12), new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.7, roughness: 0.3 })); rod.rotation.z = Math.PI / 2; dev.add(rod);
const solenoid = bx(8, 10, 9, new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.5 }), 50, -4, -4);
// circuit board inside the grip
bx(40, 1.2, 10, new THREE.MeshStandardMaterial({ color: 0x1f6b45, roughness: 0.6 }), 40, 12, -6);
const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 1, 3), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.4 }), 6);
{ const mm = new THREE.Matrix4(); [[24, -7], [29, -4], [35, -8], [41, -5], [48, -8], [54, -5]].forEach(([x, z], k) => { mm.makeTranslation(x, 13.1, z); chips.setMatrixAt(k, mm); }); }
dev.add(chips);
// the display and the button on the face of the grip
const lcdCanvas = document.createElement('canvas'); lcdCanvas.width = 320; lcdCanvas.height = 128;
const lcdTex = new THREE.CanvasTexture(lcdCanvas); lcdTex.colorSpace = THREE.SRGBColorSpace;
const lcdG = new THREE.Group(); lcdG.position.set(36, 10.2, 13); dev.add(lcdG);
{ const bez = new THREE.Mesh(new THREE.BoxGeometry(22, 10, 0.8), new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.35 })); bez.position.z = 0.3; lcdG.add(bez); }
const lcd = new THREE.Mesh(new THREE.PlaneGeometry(19.5, 7.8), new THREE.MeshBasicMaterial({ map: lcdTex })); lcd.position.z = 0.75; lcdG.add(lcd);
{ const btn = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 1.2, 32), new THREE.MeshStandardMaterial({ color: 0xd9dcd6, roughness: 0.5 })); btn.rotation.x = Math.PI / 2; btn.position.set(56, 7, 13.5); dev.add(btn);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.3, 8, 32), new THREE.MeshStandardMaterial({ color: 0x15181b })); ring.position.set(56, 7, 13.05); dev.add(ring); }
// the display module's connector tail, seen in the cut where the wire meets the meter
bx(5, 4, 0.6, new THREE.MeshStandardMaterial({ color: 0x1f6b45, roughness: 0.6 }), 20.5, 10, 9.5);
function drawLcd(v, live) {
  const g = lcdCanvas.getContext('2d');
  g.fillStyle = '#cfe0c3'; g.fillRect(0, 0, 320, 128);
  g.fillStyle = '#1d2a1d'; g.font = '700 70px Space Mono, monospace'; g.textAlign = 'center'; g.fillText(v.toFixed(3), 160, 80);
  g.font = '700 20px Space Mono, monospace'; g.fillText(live ? 'SAMPLING' : 'g / 210 L breath', 160, 114);
  lcdTex.needsUpdate = true;
}
// wire: anode up to the meter in the display module, back down to the cathode
const wirePath = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.2, 9, 1.2), new THREE.Vector3(0.4, 13, 3), new THREE.Vector3(8, 15, 6), new THREE.Vector3(16, 12.6, 9), new THREE.Vector3(21, 11.2, 9.6),
  new THREE.Vector3(26, 11, 9.4), new THREE.Vector3(26, 8.6, 9.4),
  new THREE.Vector3(21, 8.6, 9.6), new THREE.Vector3(14, 9.4, 7), new THREE.Vector3(7, 10.6, 3.5), new THREE.Vector3(5, 9, 1.2)]);
const WIRE_L = wirePath.getLength();
dev.add(new THREE.Mesh(new THREE.TubeGeometry(wirePath, 200, 0.42, 10), new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.35, metalness: 0.6 })));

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
const mk = (geo, n) => { const m = new THREE.InstancedMesh(geo, molMat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; dev.add(m); return m; };
const ethMesh = mk(ballModel(ETH), N_ETH_MAX), aldMesh = mk(ballModel(ALD), N_ETH_MAX), aceMesh = mk(ballModel(ACE), N_ETH_MAX);
const air = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.34, 0), new THREE.MeshStandardMaterial({ color: 0x9fb4c4, roughness: 0.6, transparent: true, opacity: 0.75 }), N_AIR);
air.instanceMatrix.setUsage(THREE.DynamicDrawUsage); air.frustumCulled = false; dev.add(air);
const elec = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(isPhone ? 0.75 : 0.5, 1), new THREE.MeshBasicMaterial({ color: 0xe01010 }), N_E);   // electrons: the one red thing
elec.instanceMatrix.setUsage(THREE.DynamicDrawUsage); elec.frustumCulled = false; elec.count = 0; dev.add(elec);
const prot = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 0), new THREE.MeshBasicMaterial({ color: 0xe0a526 }), N_H);   // H+ crossing the wafer
prot.instanceMatrix.setUsage(THREE.DynamicDrawUsage); prot.frustumCulled = false; prot.count = 0; dev.add(prot);

// ---------- particles ----------
let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const airP = [], ethP = [], electrons = [], protons = [];
const E_LAPS = 7, eU = new Float32Array(N_E), eJ = new Float32Array(N_E * 3);
{ let sd = 77; const r = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
  for (let i = 0; i < N_E; i += 1) { eU[i] = r(); eJ[i * 3] = (r() - 0.5) * 0.6; eJ[i * 3 + 1] = (r() - 0.5) * 0.6; eJ[i * 3 + 2] = (r() - 0.5) * 0.6; } }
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
    const d = x + 38; if (d > 26) return null;
    out.copy(EXH0).addScaledVector(EXH, d); out.x += Math.cos(p.a) * 2.2 * Math.sqrt(p.r); out.y += Math.sin(p.a) * 1.2 * Math.sqrt(p.r); return out;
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
  // electrons run anode → wire → meter → cathode as one stream: how many are on the wire and how fast
  // they go both follow the cell current, so they rush at the peak and trickle in the tail
  const s = t - 1.0, Qn = BR.charge(state.bac, SAMPLE_ML, E_PER);
  let e = 0;
  if (s > 0 && Qn > 0) {
    const { density: dens, travel } = BR.electronStream(s, Qn, STD_Q, TAU, E_LAPS);
    const live = Math.round(N_E * dens);
    for (let i = 0; i < live; i += 1) {
      const u = (eU[i] + travel) % 1;
      wirePath.getPointAt(u, v3); v3.x += eJ[i * 3]; v3.y += eJ[i * 3 + 1]; v3.z += eJ[i * 3 + 2];
      m4.compose(v3, q.identity(), one); elec.setMatrixAt(e++, m4);
    }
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
  $('p-read').innerHTML = t < 0 ? 'ready' : `${reading.toFixed(3)} · ${fmt(frac * Q * 1000, 2)} <span class="unit">mC</span>`;   // the unit keeps its case under the uppercase header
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

document.fonts?.ready.then(() => { size.resize(); if (reduceMotion || CAPTURE) render(); });
