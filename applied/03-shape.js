import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, fmt, params, CAPTURE, reduceMotion, isPhone, fail, makeRenderer, watchSize, runLoop, wireCardToggle, ready } from '../assets/applied-common.js';
import * as MW from '../assets/microwave-core.js';

if (CAPTURE) document.body.classList.add('capture');
wireCardToggle();

// ---------- numbers ----------
const CAV = MW.CAVITY;                         // metres
const A_CM = CAV.a * 100, D_CM = CAV.d * 100, H_CM = 24;
const DISH_R = 12, DISH_H = 2.6, PLATE_Y = 1.4;
const GRAMS = 250, POWER = 800, CLOCK = 3;     // clock runs 3× fast
const SLOW_HZ = 2.45;                          // 2.45 GHz shown a billion times slower
const N_MOL = isPhone ? 700 : 1900;
const N_HOLE_X = isPhone ? 22 : 44, N_HOLE_Y = isPhone ? 16 : 32;
const GRID = 72;

$('r-lambda').textContent = `${fmt(MW.wavelength() * 100, 2)} cm`;
$('r-half').textContent = `${fmt(MW.hotSpotSpacing() * 100, 2)} cm`;
$('r-spots').textContent = `${fmt(MW.modeSpacingX() * 100, 2)} cm`;
$('r-flips').textContent = `${fmt(2 * MW.F_OVEN / 1e9, 1)} billion`;

const state = { mol: 'water', on: false, t: 0, turn: 0, phase: 0 };

// ---------- renderer ----------
const canvas = $('scene');
const stage = $('stage');
let renderer, isLost;
try { ({ renderer, isLost } = makeRenderer(canvas)); } catch (e) { fail('This oven needs a browser that can draw 3D graphics. Here is a still of the scene.'); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(isPhone ? 46 : 36, 1, 1, 600);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.enablePan = false;
controls.minDistance = 40; controls.maxDistance = 180;
controls.minPolarAngle = 0.15; controls.maxPolarAngle = 1.45;
function frameCamera(w, h) {
  const portrait = h > w;
  camera.position.set(portrait ? 6 : 10, portrait ? 92 : 46, portrait ? 112 : 70);
  controls.target.set(portrait ? 0 : 4, portrait ? 2 : 6, 2);
  camera.fov = portrait ? 46 : 36;
  camera.updateProjectionMatrix();
  controls.update();
}

scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c2cc, 1.6));
const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(30, 80, 60); scene.add(key);
const fill = new THREE.DirectionalLight(0xdfe8ff, 0.6); fill.position.set(-60, 30, -20); scene.add(fill);

// ---------- cavity shell (stainless interior, front open) ----------
const wallMat = new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.55, metalness: 0.15, side: THREE.BackSide });
const shell = new THREE.Mesh(new THREE.BoxGeometry(A_CM, H_CM, D_CM), [wallMat, wallMat, wallMat, wallMat, wallMat, new THREE.MeshBasicMaterial({ visible: false })]);
shell.position.y = H_CM / 2; scene.add(shell);
// outer housing, gives the cutaway a real body
const housing = { material: new THREE.MeshStandardMaterial({ color: 0xf4f5f6, roughness: 0.4, metalness: 0.05 }) };
// draw housing as five slabs around the cavity instead of CSG
const slab = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), housing.material); m.position.set(x, y, z); scene.add(m); return m; };
slab(A_CM + 16, 2, D_CM + 2, 5.5, H_CM + 1, -1);       // top
slab(A_CM + 16, 2, D_CM + 2, 5.5, -1, -1);             // bottom
slab(2, H_CM + 4, D_CM + 2, -A_CM / 2 - 1, H_CM / 2, -1); // left
slab(14, H_CM + 4, D_CM + 2, A_CM / 2 + 7, H_CM / 2, -1); // right: control column
slab(A_CM + 16, H_CM + 4, 2, 5.5, H_CM / 2, -D_CM / 2 - 1); // back
// control panel face
const panel = new THREE.Mesh(new THREE.PlaneGeometry(12, H_CM), new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.5 }));
panel.position.set(A_CM / 2 + 7, H_CM / 2, D_CM / 2 + 0.02); scene.add(panel);
const lampMat = new THREE.MeshBasicMaterial({ color: 0x3a4148 });
const lamp = new THREE.Mesh(new THREE.PlaneGeometry(8, 3), lampMat); lamp.position.set(A_CM / 2 + 7, H_CM - 4, D_CM / 2 + 0.05); scene.add(lamp);
// waveguide port on the right wall (where the magnetron feeds the cavity)
const port = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshStandardMaterial({ color: 0xbfc5cc, roughness: 0.7 }));
port.rotation.y = -Math.PI / 2; port.position.set(A_CM / 2 - 0.05, H_CM - 6, -4); scene.add(port);

// ---------- field map on the floor (TE 5,0,1 mode, |E|² ) ----------
const fieldMat = new THREE.ShaderMaterial({
  uniforms: { uOn: { value: 0 }, uA: { value: CAV.a }, uD: { value: CAV.d }, uM: { value: CAV.m }, uP: { value: CAV.p } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    varying vec2 vUv; uniform float uOn, uA, uD, uM, uP;
    vec3 rf(float t){ // blue → cyan → green → yellow → red, as RF field plots draw it
      vec3 c0=vec3(.17,.24,.62), c1=vec3(.12,.62,.86), c2=vec3(.33,.78,.45), c3=vec3(.98,.85,.27), c4=vec3(.86,.16,.12);
      t=clamp(t,0.,1.); if(t<.25) return mix(c0,c1,t/.25); if(t<.5) return mix(c1,c2,(t-.25)/.25);
      if(t<.75) return mix(c2,c3,(t-.5)/.25); return mix(c3,c4,(t-.75)/.25); }
    void main(){
      float I = pow(sin(uM*3.14159265*vUv.x)*sin(uP*3.14159265*(1.0-vUv.y)), 2.0);
      vec3 col = rf(I);
      float band = abs(fract(I*8.0+0.5)-0.5); float line = 1.0 - smoothstep(0.0, 0.05, band);
      col = mix(col, vec3(1.0), line*0.35);
      vec2 g = abs(fract(vUv*vec2(uA,uD)*100.0/2.0)-0.5); float grid = 1.0 - smoothstep(0.0,0.03,min(g.x,g.y));
      vec3 off = vec3(0.80,0.83,0.86) - grid*0.05;
      gl_FragColor = vec4(mix(off, col + grid*0.04, uOn), 1.0);
      #include <colorspace_fragment>
    }`
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(A_CM, D_CM), fieldMat);
floor.rotation.x = -Math.PI / 2; floor.position.y = 0.05; scene.add(floor);
// spacing marks: five tick labels made as small posts on the front lip
const tickMat = new THREE.MeshBasicMaterial({ color: 0xd01212 });
const ticks = new THREE.Group(); scene.add(ticks);
for (let i = 0; i < CAV.m; i += 1) {
  const x = -A_CM / 2 + (i + 0.5) * (A_CM / CAV.m);
  const t = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 2.4), tickMat); t.position.set(x, 0.12, D_CM / 2 - 1.5); ticks.add(t);
}
const rule = new THREE.Mesh(new THREE.BoxGeometry(A_CM - A_CM / CAV.m, 0.1, 0.25), tickMat); rule.position.set(0, 0.12, D_CM / 2 - 1.5); ticks.add(rule);
ticks.visible = false;

// ---------- turntable, dish, thermal map ----------
const turn = new THREE.Group(); scene.add(turn);
const plate = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 0.5, 64),
  new THREE.MeshPhysicalMaterial({ color: 0xe8f4ef, roughness: 0.08, transmission: 0.0, transparent: true, opacity: 0.35 }));
plate.position.y = PLATE_Y; turn.add(plate);
const dishWall = new THREE.Mesh(new THREE.CylinderGeometry(DISH_R + 0.4, DISH_R, DISH_H + 0.6, 64, 1, true),
  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, transparent: true, opacity: 0.28, side: THREE.DoubleSide }));
dishWall.position.y = PLATE_Y + 0.25 + (DISH_H + 0.6) / 2; turn.add(dishWall);
const heatData = new Uint8Array(GRID * GRID * 4);
const heatTex = new THREE.DataTexture(heatData, GRID, GRID); heatTex.colorSpace = THREE.SRGBColorSpace;
heatTex.magFilter = THREE.LinearFilter; heatTex.minFilter = THREE.LinearFilter; heatTex.needsUpdate = true;
const dishFloor = new THREE.Mesh(new THREE.CircleGeometry(DISH_R, 72), new THREE.MeshBasicMaterial({ map: heatTex }));
dishFloor.rotation.x = -Math.PI / 2; dishFloor.position.y = PLATE_Y + 0.3; turn.add(dishFloor);
const waterTop = new THREE.Mesh(new THREE.CircleGeometry(DISH_R, 72),
  new THREE.MeshPhysicalMaterial({ color: 0xbfe3f2, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false }));
waterTop.rotation.x = -Math.PI / 2; waterTop.position.y = PLATE_Y + 0.3 + DISH_H; turn.add(waterTop);

// IR camera palette (ironbow): cold indigo → magenta → orange → pale yellow
function ironbow(t) {
  const s = [[0.10, 0.07, 0.30], [0.45, 0.10, 0.55], [0.85, 0.25, 0.30], [0.98, 0.60, 0.12], [1.0, 0.95, 0.62]];
  t = Math.min(1, Math.max(0, t)) * 4; const i = Math.min(3, Math.floor(t)), f = t - i;
  return s[i].map((v, k) => v + (s[i + 1][k] - v) * f);
}
const acc = new Float32Array(GRID * GRID);
const inDish = new Uint8Array(GRID * GRID);
const cellX = new Float32Array(GRID * GRID), cellZ = new Float32Array(GRID * GRID);
for (let j = 0; j < GRID; j += 1) for (let i = 0; i < GRID; i += 1) {
  const k = j * GRID + i;
  const x = ((i + 0.5) / GRID * 2 - 1) * DISH_R, z = -((j + 0.5) / GRID * 2 - 1) * DISH_R;
  cellX[k] = x; cellZ[k] = z; inDish[k] = Math.hypot(x, z) <= DISH_R + 0.5 ? 1 : 0;
}
const intensityAt = (xcm, zcm) => MW.fieldIntensity((xcm + A_CM / 2) / 100, (zcm + D_CM / 2) / 100);
function accumulate(dt, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  for (let k = 0; k < acc.length; k += 1) {
    if (!inDish[k]) continue;
    const wx = cellX[k] * c + cellZ[k] * s, wz = -cellX[k] * s + cellZ[k] * c;
    acc[k] += intensityAt(wx, wz) * dt;
  }
}
function meanRise() { return state.mol === 'water' ? MW.tempRise(POWER, state.t, GRAMS) : 0; }
function paintHeat() {
  let sum = 0, n = 0;
  for (let k = 0; k < acc.length; k += 1) if (inDish[k]) { sum += acc[k]; n += 1; }
  const mean = sum / n || 1, rise = meanRise();
  for (let k = 0; k < acc.length; k += 1) {
    const T = 20 + (sum > 0 ? (acc[k] / mean) * rise : 0);
    const [r, g, b] = ironbow((T - 18) / 52);
    heatData[k * 4] = r * 255; heatData[k * 4 + 1] = g * 255; heatData[k * 4 + 2] = b * 255; heatData[k * 4 + 3] = 255;
  }
  heatTex.needsUpdate = true;
}

// ---------- instanced molecules in the dish ----------
function moleculeGeometry(kind) {
  const parts = [];
  const add = (geo, color, x, y, z) => {
    const g = geo.toNonIndexed(); g.translate(x, y, z);
    const n = g.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color(color);
    for (let i = 0; i < n; i += 1) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); parts.push(g);
  };
  if (kind === 'water') {
    const half = (MW.WATER_ANGLE / 2) * Math.PI / 180, L = 0.5;
    add(new THREE.IcosahedronGeometry(0.36, 2), 0xe0322a, 0, 0, 0);                     // O, δ−
    add(new THREE.IcosahedronGeometry(0.24, 1), 0xffffff, Math.sin(half) * L, -Math.cos(half) * L, 0); // H, δ+
    add(new THREE.IcosahedronGeometry(0.24, 1), 0xffffff, -Math.sin(half) * L, -Math.cos(half) * L, 0);
  } else {
    add(new THREE.IcosahedronGeometry(0.30, 2), 0x3b3b3b, 0, 0, 0);                     // C
    add(new THREE.IcosahedronGeometry(0.34, 2), 0xe0322a, 0.62, 0, 0);                  // O
    add(new THREE.IcosahedronGeometry(0.34, 2), 0xe0322a, -0.62, 0, 0);
  }
  let total = 0; parts.forEach((g) => { total += g.attributes.position.count; });
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  parts.forEach((g) => { g.computeVertexNormals(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}
const molMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.0 });
const mols = { water: new THREE.InstancedMesh(moleculeGeometry('water'), molMat, N_MOL), co2: new THREE.InstancedMesh(moleculeGeometry('co2'), molMat, N_MOL) };
mols.co2.visible = false;
Object.values(mols).forEach((m) => { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; turn.add(m); });
// home positions and resting orientations, seeded so stills repeat
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const home = [], baseQ = [], axisL = [], jit = [];
for (let i = 0; i < N_MOL; i += 1) {
  const r = DISH_R * 0.94 * Math.sqrt(rnd()), th = rnd() * Math.PI * 2;
  home.push(new THREE.Vector3(r * Math.cos(th), PLATE_Y + 0.75 + rnd() * (DISH_H - 0.6), r * Math.sin(th)));
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6.283, rnd() * 6.283, rnd() * 6.283));
  baseQ.push(q);
  // dipole of water points from the H side to O (local +y); torque swings it toward the field (world y)
  const dip = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  const ax = new THREE.Vector3().crossVectors(dip, new THREE.Vector3(0, 1, 0));
  if (ax.lengthSq() < 1e-4) ax.set(1, 0, 0);
  axisL.push(ax.normalize());
  jit.push(rnd() * 6.283);
}
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), swingQ = new THREE.Quaternion(), wob = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
const wobAxis = new THREE.Vector3(0.3, 1, 0.2).normalize();
function poseMolecules(clock) {
  const mesh = mols[state.mol];
  const mu = state.mol === 'water' ? MW.WATER_DIPOLE : MW.netDipole(MW.WATER_BOND_DIPOLE, 180);
  const amp = state.on ? 0.95 * (mu / MW.WATER_DIPOLE) : 0;
  const cosw = Math.cos(state.phase);
  const c = Math.cos(state.turn), s = Math.sin(state.turn);
  const heat = 0.05 + Math.min(0.25, meanRise() / 120);
  for (let i = 0; i < N_MOL; i += 1) {
    const h = home[i];
    // the field this molecule feels right now (world position under the turning plate)
    const wx = h.x * c + h.z * s, wz = -h.x * s + h.z * c;
    const e = Math.sin(CAV.m * Math.PI * (wx + A_CM / 2) / A_CM) * Math.sin(CAV.p * Math.PI * (wz + D_CM / 2) / D_CM) * cosw;
    swingQ.setFromAxisAngle(axisL[i], amp * e);
    wob.setFromAxisAngle(wobAxis, Math.sin(clock * 3.1 + jit[i]) * heat);
    tmpQ.copy(swingQ).multiply(baseQ[i]).multiply(wob);
    tmpM.compose(h, tmpQ, one);
    mesh.setMatrixAt(i, tmpM);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

// ---------- door with its instanced screen of holes ----------
const door = new THREE.Group(); scene.add(door);
door.position.set(-A_CM / 2 - 2, 0, D_CM / 2 + 1);
door.rotation.y = -1.95;
const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(A_CM + 4, H_CM + 4, 1.6), new THREE.MeshStandardMaterial({ color: 0xf4f5f6, roughness: 0.4 }));
doorFrame.geometry.translate((A_CM + 4) / 2, (H_CM + 4) / 2 - 2, 0); door.add(doorFrame);
const screen = new THREE.Mesh(new THREE.PlaneGeometry(A_CM - 4, H_CM - 4), new THREE.MeshStandardMaterial({ color: 0x5b636b, roughness: 0.6 }));
screen.position.set((A_CM + 4) / 2, H_CM / 2, 0.82); door.add(screen);
const holes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.22, 10), new THREE.MeshBasicMaterial({ color: 0x1b1f24 }), N_HOLE_X * N_HOLE_Y);
const hx = (A_CM - 5) / N_HOLE_X, hy = (H_CM - 5) / N_HOLE_Y;
let hi = 0;
for (let j = 0; j < N_HOLE_Y; j += 1) for (let i = 0; i < N_HOLE_X; i += 1) {
  tmpM.makeTranslation((A_CM + 4) / 2 - (A_CM - 5) / 2 + (i + 0.5 + (j % 2) * 0.5) * hx - hx * 0.25, H_CM / 2 - (H_CM - 5) / 2 + (j + 0.5) * hy, 0.84);
  holes.setMatrixAt(hi++, tmpM);
}
door.add(holes);
const doorScreenBack = screen.clone(); doorScreenBack.position.z = -0.82; doorScreenBack.rotation.y = Math.PI; door.add(doorScreenBack);

// ---------- loop ----------
const size = watchSize(stage, renderer, camera, frameCamera);
function setOn(on) {
  state.on = on;
  const b = $('run'); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Stop the magnetron' : 'Start the magnetron';
  fieldMat.uniforms.uOn.value = on ? 1 : 0; ticks.visible = on;
  lampMat.color.set(on ? 0xffb347 : 0x3a4148);
}
function setMol(kind) {
  state.mol = kind;
  $('m-water').setAttribute('aria-pressed', String(kind === 'water'));
  $('m-co2').setAttribute('aria-pressed', String(kind === 'co2'));
  mols.water.visible = kind === 'water'; mols.co2.visible = kind === 'co2';
  acc.fill(0); state.t = 0; paintHeat(); readout();
}
function readout() {
  const water = state.mol === 'water';
  const angle = water ? MW.WATER_ANGLE : 180;
  const mu = water ? MW.WATER_DIPOLE : Math.abs(MW.netDipole(MW.WATER_BOND_DIPOLE, 180));
  $('r-angle').textContent = water ? '104.5° · bent' : '180° · linear';
  $('r-mu').textContent = water ? `${fmt(mu, 3)} D` : '0 D · pulls cancel';
  const shown = state.mol === 'water' ? MW.shownReading(POWER, state.t, GRAMS) : { t: Math.round(state.t), dT: 0 };
  const rise = shown.dT;
  $('r-time').textContent = `${fmt(shown.t, 0)} s`;
  $('r-dt').textContent = `+${fmt(rise, 2)} °C`;
  $('t-mol').textContent = water ? 'H₂O · bent' : 'CO₂ · linear';
  $('t-dt').textContent = fmt(rise, 2); $('t-time').textContent = fmt(shown.t, 0);
  $('r-note').textContent = water
    ? `Dish: ${GRAMS} g of water absorbing ${POWER} W, c = 4.184 J/(g·°C). The field is shown slowed about a billion times; the clock runs ${CLOCK}× fast.`
    : 'A dish of straight, nonpolar molecules: the field has no δ− and δ+ sides to turn, so nothing twists and nothing heats.';
}
// Before anyone presses a button the oven runs on its own: the field map, the twisting
// molecules and the warming rings loop every minute of oven time until a button is used.
let idle = false;
const IDLE_LOOP_S = 60;
function step(dt) {
  if (!state.on) return;
  if (idle && state.t >= IDLE_LOOP_S) { acc.fill(0); state.t = 0; }
  const odt = dt * CLOCK;
  state.t += odt;
  state.turn += odt * (2 * Math.PI / 10);       // one turn every 10 s
  state.phase += dt * SLOW_HZ * 2 * Math.PI;
  turn.rotation.y = state.turn;
  if (state.mol === 'water') accumulate(odt, state.turn);
}
function simulateTo(seconds, on = true) {
  setOn(on);
  const dt = 1 / 30;
  while (state.t < seconds - 1e-6) step(Math.min(dt, (seconds - state.t) / CLOCK));
  paintHeat(); readout();
}
let paintClock = 0;
function frame(t, dt) {
  step(dt);
  paintClock += dt;
  if (paintClock > 0.12) { paintClock = 0; paintHeat(); readout(); }
  poseMolecules(t);
  controls.update();
  renderer.render(scene, camera);
}

['run', 'reset', 'm-water', 'm-co2'].forEach((id) => $(id).addEventListener('click', () => { idle = false; }, { capture: true }));
$('run').addEventListener('click', () => {
  if (reduceMotion) {
    if (state.on) setOn(false); else simulateTo(state.t + 20, true);
    const was = state.on; state.on = true; poseMolecules(0); state.on = was; renderer.render(scene, camera); return;
  }
  setOn(!state.on);
});
$('reset').addEventListener('click', () => { acc.fill(0); state.t = 0; paintHeat(); readout(); if (reduceMotion) { poseMolecules(0); renderer.render(scene, camera); } });
$('m-water').addEventListener('click', () => { setMol('water'); if (reduceMotion) { poseMolecules(0); renderer.render(scene, camera); } });
$('m-co2').addEventListener('click', () => { setMol('co2'); if (reduceMotion) { poseMolecules(0); renderer.render(scene, camera); } });

paintHeat(); readout();
if (params.get('mol') === 'co2') setMol('co2');
const startAt = Number(params.get('t'));
if (startAt > 0) { state.phase = 0.6; simulateTo(startAt, true); turn.rotation.y = state.turn; }
else if (params.has('on')) setOn(true);

if (reduceMotion) {
  if (!(startAt > 0)) { simulateTo(20, true); turn.rotation.y = state.turn; }
  state.phase = 0.6;
  const wasOn = state.on; state.on = true; poseMolecules(0); state.on = wasOn;
  controls.addEventListener('change', () => renderer.render(scene, camera));
  window.addEventListener('resize', () => requestAnimationFrame(() => renderer.render(scene, camera)));
  window.addEventListener('atoms-webgl-resume', () => renderer.render(scene, camera));
  controls.enableDamping = false;
  renderer.render(scene, camera); ready();
} else if (CAPTURE && startAt > 0) {
  poseMolecules(0); controls.update(); renderer.render(scene, camera); ready();
  window.__ready = true;
} else {
  if (!(startAt > 0) && !params.has('on') && !params.has('off')) { idle = true; setOn(true); }
  runLoop({ frame: (t, dt) => frame(t, dt), isLost, size });
}
window.__ready = true;
