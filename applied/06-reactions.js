import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, fmt, params, CAPTURE, reduceMotion, isPhone, fail, makeRenderer, watchSize, runLoop, wireCardToggle, ready } from '../assets/applied-common.js';
import * as AB from '../assets/airbag-core.js';
import { N_A } from '../assets/constants-core.js';

if (CAPTURE) document.body.classList.add('capture');
wireCardToggle();

// The clock runs from the crash sensor's trip (0 ms). Ignition at 2 ms, bag full at 30 ms.
const FULL_MS = AB.FILL_MS, HOLD_TO = 36, VENT_TO = 48, END_MS = 50;
const SENSOR_AT = 15;                      // ms into the modeled crash pulse when the sensor trips
const DV = 30 * 0.44704, PULSE = 0.1;      // 30 mph barrier, 100 ms half-sine pulse
const N_GAS = isPhone ? 600 : 1500;
const N_PELLET = isPhone ? 120 : 220;
const state = { ms: 0, litres: AB.DRIVER_BAG_L, tempC: 25, phase: 0 };
$('vol').value = state.litres.toFixed(1);

// ---------- renderer ----------
const canvas = $('scene'), stage = $('stage');
let renderer, isLost;
try { ({ renderer, isLost } = makeRenderer(canvas)); } catch (e) { fail('This cockpit needs a browser that can draw 3D graphics. Here is a still of the scene.'); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 1, 2000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.enablePan = false;
controls.minDistance = 160; controls.maxDistance = 700;
controls.minAzimuthAngle = -1.0; controls.maxAzimuthAngle = 1.0; controls.maxPolarAngle = 1.65;
function frameCamera(w, h) {
  const portrait = h > w;
  camera.fov = portrait ? 46 : 30;
  if (portrait) { controls.target.set(-14, 22, 0); camera.position.set(56, 76, 430); }
  // desktop: a three-quarter view from the driver's side, so the full bag reads as a cushion, not edge-on
  else { controls.target.set(-33, 26, 0); camera.position.set(-160.5, 102.3, 436); }
  // centre the cockpit in the gap between the idea card and the readout (it starts at 520 px, the card at w − 374)
  if (portrait) camera.clearViewOffset(); else camera.setViewOffset(w, h, -(((Math.min(520, w * 0.42) + w - 374) / 2) - w * 0.536), 0, w, h);
  if (CAPTURE && params.get('view') === 'share') {
    // share image: closer, the bag right of centre so the title card can sit lower left
    camera.position.sub(controls.target).multiplyScalar(0.7).add(controls.target);
    camera.setViewOffset(w, h, -w * 0.1, h * 0.04, w, h);
  }
  // desktop gets the near dash the column ends in and a wider backdrop; the phone frame stays as approved
  for (const o of dashNear) o.visible = !portrait;
  for (const o of binNear) o.visible = !portrait;
  for (const o of binWide) o.visible = portrait;
  board.scale.set(portrait ? 1 : 1.7, portrait ? 1 : 1.45, 1); board.position.x = portrait ? -10 : -70;
  gridTex.repeat.set(portrait ? 1 : 1.7, portrait ? 1 : 1.45); // same 10 cm cells, just more of them
  camera.updateProjectionMatrix(); controls.update();
}
scene.add(new THREE.HemisphereLight(0xffffff, 0xc9c6bd, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(80, 160, 200); scene.add(sun);

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const box = (w, h, d, m, x, y, z, rz = 0, parent = scene) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.z = rz; parent.add(b); return b; };
const Y = new THREE.Vector3(0, 1, 0);
function limb(a, b, r, m, parent) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const c = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.1, d.length() - 2 * r), 6, 14), m);
  c.position.copy(A).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(Y, d.normalize()); parent.add(c); return c;
}

// ---------- crash-wall backdrop: a faint 10 cm grid, kept quiet ----------
const gridCanvas = document.createElement('canvas'); gridCanvas.width = 1024; gridCanvas.height = 512;
{
  const g = gridCanvas.getContext('2d');
  g.fillStyle = '#f7f7f3'; g.fillRect(0, 0, 1024, 512);
  for (let x = 0; x <= 1024; x += 24) { g.fillStyle = x % 120 === 0 ? '#c4c4bc' : '#e4e4dd'; g.fillRect(x, 0, x % 120 === 0 ? 2 : 1, 512); }
  for (let y = 0; y <= 512; y += 24) { g.fillStyle = y % 120 === 0 ? '#c4c4bc' : '#e4e4dd'; g.fillRect(0, y, 1024, y % 120 === 0 ? 2 : 1); }
}
const gridTex = new THREE.CanvasTexture(gridCanvas); gridTex.colorSpace = THREE.SRGBColorSpace; gridTex.wrapS = gridTex.wrapT = THREE.RepeatWrapping;
const board = new THREE.Mesh(new THREE.PlaneGeometry(430, 215), new THREE.MeshBasicMaterial({ map: gridTex }));
board.position.set(-10, 40, -170); scene.add(board);

// ---------- cabin corner: floor, dash, windscreen, far door, pillars, seat ----------
const trim = mat(0x6d727a), darkTrim = mat(0x2c2f34, { roughness: 0.5 }), seatMat = mat(0x3b4048, { roughness: 0.85 });
box(260, 4, 140, mat(0x8d9096, { roughness: 0.9 }), -10, -44, 0);
box(54, 30, 130, darkTrim, 78, 3, 0);                                 // dash
const dashNear = [];
dashNear.push(box(30, 40, 96, darkTrim, 46, 4, -17));                              // dash fascia, facing the driver
dashNear.push(box(10, 30, 96, mat(0x3a3e44, { roughness: 0.55 }), 32, -8, -17, -0.25));  // lower dash / knee panel
const binWide = [box(18, 9, 34, darkTrim, 58, 21, 0, 0.1), box(6, 3, 26, mat(0xe8ecef, { emissive: 0x30363c }), 52, 16.6, 0, 0.6)];   // phone: binnacle as before
const binNear = [box(18, 9, 34, darkTrim, 42, 28, 0, 0.1), box(3, 7, 26, mat(0xe8ecef, { emissive: 0x30363c }), 32.5, 21, 0, 0.12)]; // desktop: on the fascia
dashNear.push(box(9, 11, 13, mat(0x3a3e44, { roughness: 0.55 }), 31, 13, 0, -0.44));   // column shroud where it meets the dash
const ws = new THREE.Mesh(new THREE.BoxGeometry(80, 0.6, 130), new THREE.MeshPhysicalMaterial({ color: 0xcfe3ea, roughness: 0.05, transparent: true, opacity: 0.2, depthWrite: false }));
ws.position.set(70, 46, 0); ws.rotation.z = Math.atan2(56, -58); scene.add(ws);   // windscreen from the dash top up to the roof
box(80, 5, 5, darkTrim, 70, 46, -64, Math.atan2(56, -58));            // far A-pillar
box(140, 4, 5, darkTrim, -30, 76, -64, 0.03);                        // far roof rail
box(6, 116, 6, darkTrim, -96, 18, -64);                              // far B-pillar
box(180, 62, 4, trim, -8, -10, -66);                                 // far door card
box(46, 5, 9, mat(0x575c64), -18, 4, -60);                           // armrest
box(18, 3, 10, mat(0x9aa0a6, { metalness: 0.4 }), 52, -38, 6, 0.6);   // pedal
// seat, tilted back
box(46, 9, 50, seatMat, -46, -24, 0, 0.08);
box(11, 74, 50, seatMat, -82, 14, 0, 0.2);
box(10, 15, 26, seatMat, -92, 58, 0, 0.2);

// ---------- steering column, wheel and module ----------
// the wheel group's +x axis points from the hub toward the driver
const W = new THREE.Vector3(18, 22, 0), toDriver = new THREE.Vector3(-0.906, 0.423, 0);
const wheelG = new THREE.Group(); wheelG.position.copy(W); wheelG.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), toDriver); scene.add(wheelG);
const metal = mat(0xb8bcc2, { roughness: 0.35, metalness: 0.6 });
const column = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.6, 52, 20), darkTrim); column.rotation.z = Math.PI / 2; column.position.x = -26; wheelG.add(column);
const rim = new THREE.Mesh(new THREE.TorusGeometry(19, 1.9, 16, 72), darkTrim); rim.rotation.y = Math.PI / 2; rim.position.x = 1; wheelG.add(rim);
for (const a of [Math.PI / 2, Math.PI * 7 / 6, -Math.PI / 6]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 13), darkTrim); sp.position.set(0.5, Math.sin(a) * 12, Math.cos(a) * 12); sp.rotation.x = -a + Math.PI / 2; wheelG.add(sp); }
const hubBody = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 8, 5, 32), darkTrim); hubBody.rotation.z = Math.PI / 2; hubBody.position.x = 0; wheelG.add(hubBody);
const can = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 3.6, 32, 1, true, 0, Math.PI * 1.4), metal); can.rotation.z = Math.PI / 2; can.position.x = -1; wheelG.add(can);
// hub cover: two flaps that split on the tear seam and swing open
const flapMat = mat(0x34383e, { roughness: 0.55 });
const flaps = [1, -1].map((sgn) => {
  const pivot = new THREE.Group(); pivot.position.set(3, sgn * 7.5, 0); wheelG.add(pivot);
  const f = new THREE.Mesh(new THREE.BoxGeometry(1.2, 7.5, 14), flapMat); f.position.y = -sgn * 3.75; pivot.add(f);
  return { pivot, sgn };
});
// NaN3 pellets in the inflator, instanced
const pellets = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.42, 0.35, 10), mat(0xece8de, { roughness: 0.7 }), N_PELLET);
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const pelletM = [];
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1);
for (let i = 0; i < N_PELLET; i += 1) {
  const r = 4.4 * Math.sqrt(rnd()), th = rnd() * Math.PI * 2;
  v.set(-2.6 + rnd() * 3.2, r * Math.cos(th), r * Math.sin(th));
  q.setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3));
  pelletM.push(new THREE.Matrix4().compose(v.clone(), q.clone(), s3));
}
pellets.frustumCulled = false; wheelG.add(pellets);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

// ---------- bag: fabric skin + instanced N2 (the one red thing) ----------
// a sewn cushion: front and back panels joined at a rim seam, a tether from the hub to the front panel
const bagG = new THREE.Group(); wheelG.add(bagG);
const pillowGeo = new THREE.SphereGeometry(1, 64, 48);
{
  const P = pillowGeo.attributes.position;
  const col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i += 1) {
    let [x, y, z] = AB.pillowPoint(P.getX(i), P.getY(i), P.getZ(i));
    // soft radial creases where the panels gather toward the seam, and a little shade in the gather
    const rimness = 1 - Math.abs(x), th = Math.atan2(z, y), crease = Math.sin(th * 11) * 0.035 * rimness * rimness;
    x *= 1 + crease; y *= 1 - crease * 0.3; z *= 1 - crease * 0.3;
    P.setXYZ(i, x, y, z);
    const shade = 1 - 0.3 * rimness ** 3 - 6 * Math.max(0, -crease);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = shade;
  }
  pillowGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  pillowGeo.computeVertexNormals();
}
const fabric = { color: 0xeee6d6, vertexColors: true, roughness: 0.92, sheen: 0.7, sheenRoughness: 0.75, sheenColor: new THREE.Color(0xffffff), transparent: true, depthWrite: false };
const bagBack = new THREE.Mesh(pillowGeo, new THREE.MeshPhysicalMaterial({ ...fabric, opacity: 0.42, side: THREE.BackSide }));
const bag = new THREE.Mesh(pillowGeo, new THREE.MeshPhysicalMaterial({ ...fabric, opacity: 0.9, side: THREE.FrontSide }));
bagBack.renderOrder = 3; bag.renderOrder = 4; bagG.add(bagBack, bag);
const seamMat = new THREE.MeshBasicMaterial({ color: 0xa8a090, transparent: true, opacity: 0.55, depthWrite: false });
const seam = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 96), seamMat); seam.rotation.y = Math.PI / 2; seam.renderOrder = 5; bagG.add(seam);
const patch = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.01, 6, 48), seamMat); patch.rotation.y = Math.PI / 2; patch.position.x = 0.995; patch.renderOrder = 5; bagG.add(patch);
const tether = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 8), new THREE.MeshBasicMaterial({ color: 0xc9c1b0, transparent: true, opacity: 0.45, depthWrite: false }));
tether.rotation.z = Math.PI / 2; tether.renderOrder = 3; bagG.add(tether);
const n2Geo = (() => {
  const a = new THREE.IcosahedronGeometry(0.62, 1); a.translate(0.55, 0, 0);
  const b = new THREE.IcosahedronGeometry(0.62, 1); b.translate(-0.55, 0, 0);
  const pos = new Float32Array([...a.attributes.position.array, ...b.attributes.position.array]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
})();
const gas = new THREE.InstancedMesh(n2Geo, mat(0xd01212, { roughness: 0.35, depthWrite: false }), N_GAS);
gas.renderOrder = 2;  // after the other solids, without writing depth, so the haze spots over the fabric stay whole
gas.instanceMatrix.setUsage(THREE.DynamicDrawUsage); gas.frustumCulled = false; wheelG.add(gas);
// the molecules seen through the fabric: soft red spots drawn over it (still hidden by the dummy), a haze that stays red
const hazeTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(208,18,18,0.85)'); g.addColorStop(0.45, 'rgba(208,18,18,0.5)'); g.addColorStop(1, 'rgba(208,18,18,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const hazePos = new Float32Array(N_GAS * 3);
const hazeGeo = new THREE.BufferGeometry(); hazeGeo.setAttribute('position', new THREE.BufferAttribute(hazePos, 3).setUsage(THREE.DynamicDrawUsage));
const gasHaze = new THREE.Points(hazeGeo, new THREE.PointsMaterial({ map: hazeTex, size: 9, sizeAttenuation: true, transparent: true, depthWrite: false, toneMapped: false }));
gasHaze.frustumCulled = false; gasHaze.renderOrder = 6; wheelG.add(gasHaze);
const gasHome = [], gasSpin = [];
for (let i = 0; i < N_GAS; i += 1) {
  let x, y, z; do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; } while (x * x + y * y + z * z > 1);
  const l = Math.hypot(x, y, z) || 1, [px, py, pz] = AB.pillowPoint(x / l, y / l, z / l);
  gasHome.push(new THREE.Vector3(px * l, py * l, pz * l)); gasSpin.push(new THREE.Vector3(rnd() * 6.28, rnd() * 6.28, rnd() * 9 + 3));
}

// ---------- seated, belted crash-test dummy ----------
const dummy = new THREE.Group(); scene.add(dummy);
const skin = mat(0xe8b04a, { roughness: 0.55 }), jacket = mat(0x2f3540, { roughness: 0.8 }), joint = mat(0x1c1f24);
limb([-50, -12, 0], [-62, 34, 0], 13, jacket, dummy);                 // torso, leaning back with the seat
const pelvis = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 16), jacket); pelvis.scale.set(1.1, 0.7, 1.15); pelvis.position.set(-50, -12, 0); dummy.add(pelvis);
for (const z of [-11, 11]) {
  limb([-46, -12, z], [-2, -8, z], 7, skin, dummy);                    // thigh
  limb([-2, -8, z], [10, -38, z], 5.5, skin, dummy);                   // shin
  limb([8, -40, z], [22, -40, z], 4, joint, dummy);                    // foot
  limb([-62, 32, z * 1.55], [-30, 12, z * 1.75], 4.6, jacket, dummy);  // upper arm
  limb([-30, 12, z * 1.75], [14, 26, z * 1.55], 4, skin, dummy);       // forearm to the rim
}
const headG = new THREE.Group(); headG.position.set(-63, 44, 0); dummy.add(headG);
limb([0, 0, 0], [-1, 8, 0], 4, skin, headG);
const head = new THREE.Mesh(new THREE.SphereGeometry(10, 40, 28), skin); head.scale.set(1.05, 1.18, 0.95); head.position.set(0, 18, 0); headG.add(head);
// photo targets, the crash-lab quadrant markers
const tgtC = document.createElement('canvas'); tgtC.width = tgtC.height = 128;
{ const g = tgtC.getContext('2d'); g.fillStyle = '#ffd400'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#111'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64); }
const tgtTex = new THREE.CanvasTexture(tgtC); tgtTex.colorSpace = THREE.SRGBColorSpace;
const tgtMat = new THREE.MeshBasicMaterial({ map: tgtTex });
for (const [parent, x, y, z, s] of [[headG, 0, 19, 9.4, 6], [dummy, -2, -8, 18.6, 6], [dummy, -54, 10, 13.6, 7]]) { const t = new THREE.Mesh(new THREE.CircleGeometry(s / 2, 32), tgtMat); t.position.set(x, y, z); parent.add(t); }
// three-point belt: shoulder strap from the far pillar across the chest to the near-side buckle, plus the lap strap
const webbing = mat(0x4a4d52, { roughness: 0.9 });
const belts = [
  [[-94, 50, -40], [-66, 40, -16], [-52, 24, -4], [-44, 6, 8], [-46, -8, 17]],
  [[-48, -10, -19], [-38, -6, -6], [-38, -6, 6], [-46, -8, 17]],
].map((pts) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))));
for (const c of belts) dummy.add(new THREE.Mesh(new THREE.TubeGeometry(c, 48, 1.3, 8), webbing));
// stitch marks along the webbing, instanced
const N_STITCH = 60;
const stitches = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 0.5, 0.5), mat(0xc9ccd0), N_STITCH);
for (let i = 0; i < N_STITCH; i += 1) { const c = belts[i % 2], p = c.getPointAt((Math.floor(i / 2) + 0.5) / (N_STITCH / 2)); m4.compose(p, q.identity(), s3); stitches.setMatrixAt(i, m4); }
dummy.add(stitches);
const buckle = box(5, 3, 3, metal, -46, -8, 18, 0, dummy);

// ---------- timeline plot: 0-50 ms ----------
const plot = $('plot'), pg = plot.getContext('2d');
const travelCm = (ms) => 100 * AB.freeTravel((ms + SENSOR_AT) / 1000, DV, PULSE);
function bagAt(ms) {
  if (ms <= HOLD_TO) return AB.bagFill(ms);
  return Math.max(0.35, 1 - 0.65 * Math.min(1, (ms - HOLD_TO) / (VENT_TO - HOLD_TO)));   // venting, sketched
}
function drawPlot() {
  const W2 = plot.width, H = plot.height, L = 64, R = W2 - 70, T = 18, B = H - 42;
  pg.clearRect(0, 0, W2, H); pg.fillStyle = '#ffffff'; pg.fillRect(0, 0, W2, H);
  const X = (ms) => L + (ms / END_MS) * (R - L);
  pg.strokeStyle = '#e2e2dc'; pg.lineWidth = 1;
  for (let ms = 0; ms <= END_MS; ms += 5) { pg.beginPath(); pg.moveTo(X(ms), T); pg.lineTo(X(ms), B); pg.stroke(); }
  pg.fillStyle = '#4a524a'; pg.font = '20px Space Mono, monospace'; pg.textAlign = 'center';
  for (let ms = 0; ms <= END_MS; ms += 10) pg.fillText(`${ms}`, X(ms), H - 14);
  pg.textAlign = 'left';
  const vMax = 160, cmMax = 40;
  // occupant travel, dashed grey (right scale, cm)
  pg.strokeStyle = 'rgba(26,31,26,.45)'; pg.setLineDash([7, 6]); pg.lineWidth = 3; pg.beginPath();
  for (let ms = 0; ms <= END_MS; ms += 0.5) { const y = B - (travelCm(ms) / cmMax) * (B - T); ms ? pg.lineTo(X(ms), y) : pg.moveTo(X(ms), y); }
  pg.stroke(); pg.setLineDash([]);
  // bag volume, ink
  pg.strokeStyle = '#1a1f1a'; pg.lineWidth = 4; pg.beginPath();
  for (let ms = 0; ms <= END_MS; ms += 0.25) { const y = B - (bagAt(ms) * state.litres / vMax) * (B - T); ms ? pg.lineTo(X(ms), y) : pg.moveTo(X(ms), y); }
  pg.stroke();
  pg.font = '700 19px Space Mono, monospace'; pg.fillStyle = '#1a1f1a';
  pg.fillText(`bag ${fmt(state.litres, 1)} L`, X(FULL_MS) + 8, B - (state.litres / vMax) * (B - T) - 10);
  pg.fillStyle = 'rgba(26,31,26,.6)'; pg.fillText(`occupant ${fmt(travelCm(FULL_MS), 1)} cm at 30 ms`, X(18), B - (travelCm(46) / cmMax) * (B - T) - 12);
  // events
  pg.strokeStyle = '#1a1f1a'; pg.setLineDash([5, 6]); pg.lineWidth = 2;
  for (const [ms, label] of [[0, 'sensor trip'], [AB.IGNITE_MS, 'ignition'], [FULL_MS, 'bag full']]) {
    pg.beginPath(); pg.moveTo(X(ms), T); pg.lineTo(X(ms), B); pg.stroke();
    pg.fillStyle = '#1a1f1a'; pg.font = '18px Space Mono, monospace';
    pg.fillText(label, X(ms) + 6, ms === AB.IGNITE_MS ? T + 40 : T + 18);
  }
  pg.setLineDash([]);
  pg.strokeStyle = '#1a1f1a'; pg.lineWidth = 4; pg.beginPath(); pg.moveTo(X(state.ms), T - 6); pg.lineTo(X(state.ms), B + 4); pg.stroke();
  pg.lineWidth = 2; pg.strokeRect(L, T, R - L, B - T);
  pg.fillStyle = '#4a524a'; pg.font = '18px Space Mono, monospace'; pg.fillText('ms', R + 10, H - 14);
}

// ---------- readout ----------
function sizing() { return AB.azideFor(state.litres, state.tempC + 273.15); }
const eventAt = (ms) => (ms < AB.IGNITE_MS ? 'sensor trip' : ms < FULL_MS ? 'ignition · filling' : ms < HOLD_TO ? 'bag full' : 'venting');
let lastPlot = -1;
function readout(full = true) {
  const s = sizing(), f = bagAt(state.ms);
  $('clock-ms').textContent = `${fmt(state.ms, 1)} ms`;
  $('clock-ev').textContent = eventAt(state.ms);
  $('t-ms').textContent = `${fmt(state.ms, 0)} ms`;
  $('t-l').textContent = fmt(f * state.litres, 0);
  $('p-now').innerHTML = `${fmt(state.ms, 1)} <span class="unit">ms</span> · ${fmt(f * state.litres, 1)} L`;   // ms keeps its case under the uppercase header
  if (full) {
    $('vol-out').textContent = `${fmt(state.litres, 1)} L`;
    $('temp-out').textContent = `${fmt(state.tempC, 0)} °C`;
    $('r-n2').textContent = `${fmt(s.nN2, 2)} mol`;
    $('r-naz').textContent = `${fmt(s.nAzide, 2)} mol`;
    $('r-mm').textContent = `${fmt(AB.M_NAN3, 2)} g/mol`;
    $('r-g').textContent = `${fmt(s.grams, 1)} g`;
    $('r-na').textContent = `${fmt(s.gramsNa, 1)} g`;
    const cu = AB.cushionSize(state.litres);
    $('r-axes').textContent = `${fmt(cu.width, 1)} · ${fmt(cu.depth, 1)} cm`;
    $('r-travel').textContent = `${fmt(travelCm(FULL_MS), 1)} cm`;
    const per = (s.nN2 * N_A) / N_GAS, e = Math.floor(Math.log10(per));
    $('r-dot').textContent = `${fmt(per / 10 ** e, 1)} × 10^${e} N₂`;
    const chk = AB.gasFrom(130, 273.15);
    $('r-check').textContent = `${fmt(chk.nN2, 2)} mol · ${fmt(chk.litres, 1)} L`;
    $('t-g').textContent = fmt(s.grams, 0);
  }
  if (full || Math.abs(state.ms - lastPlot) > 0.2) { lastPlot = state.ms; drawPlot(); }
}

// ---------- pose at a time ----------
function pose(ms, clock = 0) {
  const f = bagAt(ms), filling = ms <= HOLD_TO;
  // the cushion is drawn from cushionSize, the same numbers the size row shows, growing out of the hub
  const cu = AB.cushionSize(state.litres), g = Math.cbrt(f);
  const r = Math.max(0.01, cu.R * g), d = Math.max(0.01, cu.a * g);
  bagG.visible = f > 0.001;
  bagG.scale.set(d, r, r); bagG.position.set(3.5 + d, 0, 0);
  // hub cover splits at ignition and swings open over 3 ms
  const open = Math.min(1, Math.max(0, (ms - AB.IGNITE_MS) / 3));
  for (const fl of flaps) fl.pivot.rotation.z = fl.sgn * open * 1.9;
  // pellets burn as gas is made
  const burnt = Math.round(Math.min(1, AB.bagFill(Math.min(ms, FULL_MS))) * N_PELLET);
  for (let i = 0; i < N_PELLET; i += 1) pellets.setMatrixAt(i, i < burnt ? ZERO : pelletM[i]);
  pellets.instanceMatrix.needsUpdate = true;
  // N2 floods in: each molecule is born at the inflator and streams out to its place in the bag
  const live = Math.round(f * N_GAS);
  gas.count = live; hazeGeo.setDrawRange(0, live);
  for (let i = 0; i < live; i += 1) {
    const h = gasHome[i], sp = gasSpin[i];
    const born = i / N_GAS, k = filling ? Math.min(1, (f - born) / 0.07) : 1, e = k * (2 - k);
    v.set(3.5 + d * (1 + h.x * 0.92), r * h.y * 0.92, r * h.z * 0.92);
    v.x = 2 + (v.x - 2) * e; v.y *= e; v.z *= e;
    q.setFromEuler(new THREE.Euler(sp.x + clock * sp.z, sp.y + clock * sp.z * 0.7, 0));
    m4.compose(v, q, s3); gas.setMatrixAt(i, m4); hazePos[i * 3] = v.x; hazePos[i * 3 + 1] = v.y; hazePos[i * 3 + 2] = v.z;
  }
  gas.instanceMatrix.needsUpdate = true; hazeGeo.attributes.position.needsUpdate = true;
  // the occupant keeps moving as the car stops; at 30 ms it has barely started
  const t = travelCm(Math.min(ms, VENT_TO));
  dummy.position.x = t;
  headG.rotation.z = -Math.min(0.2, t * 0.006);
}

// QA probe: the wheel rim's on-screen box, in CSS px (read by the visual QA, never drawn)
window.__rimBox = () => {
  const c = canvas.getBoundingClientRect(), p = new THREE.Vector3(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  rim.updateWorldMatrix(true, false);
  for (let i = 0; i < 360; i += 2) for (const rr of [17.1, 20.9]) {
    const a = (i * Math.PI) / 180; p.set(Math.cos(a) * rr, Math.sin(a) * rr, 0).applyMatrix4(rim.matrixWorld).project(camera);
    const x = c.left + ((p.x + 1) / 2) * c.width, y = c.top + ((1 - p.y) / 2) * c.height;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return { left: x0, right: x1, top: y0, bottom: y1 };
};
// ---------- controls and loop ----------
const size = watchSize(stage, renderer, camera, frameCamera);
const render = () => { controls.update(); renderer.render(scene, camera); };
function setMs(ms) { state.ms = Math.max(0, Math.min(END_MS, ms)); pose(state.ms); readout(); }
$('crash').addEventListener('click', () => {
  if (reduceMotion) { setMs(state.ms >= FULL_MS ? 0 : FULL_MS); render(); return; }
  state.phase = 0;
});
$('vol').addEventListener('input', (e) => { state.litres = Number(e.target.value); pose(state.ms); readout(); if (reduceMotion) render(); });
$('temp').addEventListener('input', (e) => { state.tempC = Number(e.target.value); readout(); if (reduceMotion) render(); });

const startMs = params.has('t') ? Number(params.get('t')) : null;
setMs(startMs ?? (reduceMotion ? FULL_MS : 0));
if (reduceMotion || (CAPTURE && startMs !== null)) {
  controls.enableDamping = false;
  controls.addEventListener('change', () => renderer.render(scene, camera));
  window.addEventListener('resize', () => requestAnimationFrame(render));
  window.addEventListener('atoms-webgl-resume', render);
  render(); ready();
} else {
  // idle loop at 250×: 0 → 48 ms of crash time (12 s), a short pause, then again
  const LOOP_S = (VENT_TO * AB.SLOWMO) / 1000, PAUSE_S = 0.8;
  runLoop({
    isLost, size,
    frame: (t, dt) => {
      state.phase += dt;
      if (state.phase > LOOP_S + PAUSE_S) state.phase = 0;
      state.ms = Math.min(VENT_TO, (state.phase * 1000) / AB.SLOWMO);
      readout(false);
      pose(state.ms, t);
      controls.update(); renderer.render(scene, camera);
    },
  });
}
window.__ready = true;
