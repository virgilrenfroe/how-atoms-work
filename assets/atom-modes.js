// Inside the Atom · extra atom views: probability cloud, phase & lattice, magnetism,
// plus the family material sample under the stage. The page owns the scene, camera and ladder;
// this module only adds groups and reports how much of the Bohr drawing should stay visible.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  MODES, MODE_LABEL, L_COLOR, sampleCloud, latticeFor, latticeSites, LATTICE_LABEL, phaseAt,
  PHASE_POINTS, nucleationThresholds, ORBITAL_NAME, magnetClass, MAGNET_LABEL, MAGNET_TEXT, sampleMoment, fieldAt, finishFor, mulberry32,
} from './atom-modes-data.js';

const $ = (id) => document.getElementById(id);
const fmtK = (k) => Math.round(k).toLocaleString('en-US');

export function createAtomModes(o) {
  const { scene, isMobile } = o;
  const ui = {
    bar: $('atomModes'), note: $('modeNote'),
    buttons: [...document.querySelectorAll('#atomModes [data-mode]')],
    tempCtl: $('tempCtl'), tempRange: $('tempRange'), tempOut: $('tempOut'),
    fieldCtl: $('fieldCtl'), fieldRange: $('fieldRange'), fieldOut: $('fieldOut'),
    flip: $('polarityBtn'),
  };
  const litEl = (() => {
    const box = document.querySelector('#atomModes .mode-controls');
    if (!box) return null;
    const wrap = document.createElement('div');
    wrap.className = 'cloud-lit';
    wrap.id = 'cloudLit';
    wrap.hidden = true;
    const span = document.createElement('span');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mode-flip';
    btn.textContent = 'Next orbital';
    btn.addEventListener('click', () => { if (cloud) { lightOrbital(cloud.lit + 1); cloud.litT = 0; o.requestRender(); } });
    wrap.append(span, btn);
    box.appendChild(wrap);
    return span;
  })();
  const st = {
    mode: 'bohr', el: null, stage: 'atom',
    ringK: 1, eK: 1, cloudK: 0, phaseK: 0, magnetK: 0,
    temp: 0.08, field: 0.6, polarity: 1,
  };
  let cloud = null;
  let phase = null;
  let magnet = null;
  const dummy = new THREE.Object3D();
  const tmpC = new THREE.Color();
  const baseC = new THREE.Color();
  const hotC = new THREE.Color(0xff8a4a);

  function targets() {
    const m = st.mode;
    return {
      ringK: m === 'bohr' ? 1 : 0,
      eK: m === 'bohr' ? 1 : 0,
      cloudK: m === 'cloud' ? 1 : 0,
      phaseK: m === 'phase' ? 1 : 0,
      magnetK: m === 'magnet' ? 1 : 0,
    };
  }

  /* ---------- probability cloud ---------- */
  function buildCloud(atomRoot) {
    disposeCloud();
    if (!atomRoot || !st.el) return;
    const rings = o.getRings();
    const radius = new Map(rings.map((r) => [r.n, r.radius]));
    const subs = o.getSubshells(st.el.z).map((s) => [s.n, s.l, s.e]);
    const budget = isMobile ? 3600 : 7600;
    const data = sampleCloud(subs, (n) => radius.get(n) || 0.6 + n * 0.5, budget, st.el.z * 31 + 7);
    const count = data.l.length;
    const sc = atomRoot.scale.x || 1;
    const size = (isMobile ? 0.03 : 0.022) / Math.max(0.55, sc);
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: true,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, count));
    mesh.name = 'probability-cloud';
    const letters = ['s', 'p', 'd', 'f'];
    const coreTint = new THREE.Color(0x8f86b8);
    for (let i = 0; i < count; i++) {
      dummy.position.set(data.points[i * 3], data.points[i * 3 + 1], data.points[i * 3 + 2]);
      // inner shells: small faint dots; outer electrons: larger, full color
      const isCore = data.core[i] === 1;
      dummy.scale.setScalar(size * (isCore ? 0.62 : 1.05));
      dummy.rotation.set(i * 0.7, i * 1.3, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      tmpC.setHex(L_COLOR[letters[data.l[i]]]);
      if (isCore) tmpC.lerp(coreTint, 0.65).multiplyScalar(0.5);
      else tmpC.multiplyScalar(0.86);
      mesh.setColorAt(i, tmpC);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.visible = false;
    mesh.renderOrder = 2;
    atomRoot.add(mesh);
    const names = [...new Set(data.outer.map((x) => x.n + letters[x.l]))];
    const base = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { mesh.getColorAt(i, tmpC); base[i * 3] = tmpC.r; base[i * 3 + 1] = tmpC.g; base[i * 3 + 2] = tmpC.b; }
    cloud = { mesh, mat, geo, count, outer: names, orbit: data.orbit, orbitals: data.outer, base, lit: -1, litT: 0 };
    // start on the most shaped outer orbital (f, then d, then p) so the lobes show first
    let first = 0;
    data.outer.forEach((x, i) => { if (x.l > data.outer[first].l) first = i; });
    lightOrbital(first);
  }
  // One outer orbital at a time is lit so its lobes read clearly; the rest of the outer cloud dims.
  function lightOrbital(idx) {
    if (!cloud || !cloud.orbitals.length) return;
    const k = ((idx % cloud.orbitals.length) + cloud.orbitals.length) % cloud.orbitals.length;
    cloud.lit = k;
    const { mesh, orbit, base, count } = cloud;
    for (let i = 0; i < count; i++) {
      const ob = orbit[i];
      const f = ob === 255 ? 0.8 : ob === k ? 1.3 : 0.14;
      tmpC.setRGB(base[i * 3] * f, base[i * 3 + 1] * f, base[i * 3 + 2] * f);
      mesh.setColorAt(i, tmpC);
    }
    mesh.instanceColor.needsUpdate = true;
    const orb = cloud.orbitals[k];
    const nm = (ORBITAL_NAME[orb.l] || ['?'])[orb.m] || '';
    const total = cloud.orbitals.filter((x) => x.n === orb.n && x.l === orb.l).length;
    if (litEl) litEl.textContent = 'Lit now: ' + orb.n + nm + ' (' + orb.occ + (orb.occ === 1 ? ' electron' : ' electrons') + ')' + (total > 1 ? ', one of ' + total + ' ' + orb.n + ['s', 'p', 'd', 'f'][orb.l] + ' orbitals shown' : '');
    o.requestRender();
  }
  function disposeCloud() {
    if (!cloud) return;
    cloud.mesh.parent?.remove(cloud.mesh);
    cloud.geo.dispose();
    cloud.mat.dispose();
    cloud.mesh.dispose?.();
    cloud = null;
  }

  /* ---------- phase & lattice ---------- */
  function buildPhase() {
    disposePhase();
    if (!st.el) return;
    const kind = latticeFor(st.el);
    const n = kind === 'diamond' ? (isMobile ? 2 : 3) : kind === 'hcp' ? (isMobile ? 3 : 4) : (isMobile ? 3 : 4);
    const sites = latticeSites(kind, n);
    const pairs = kind === 'molecular';
    const pos = [];
    for (const s of sites) {
      if (pairs) { pos.push([s[0] - 0.09, s[1], s[2] - 0.05]); pos.push([s[0] + 0.09, s[1], s[2] + 0.05]); }
      else pos.push(s);
    }
    let ext = 0;
    for (const p of pos) ext = Math.max(ext, Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]));
    const count = pos.length;
    const rnd = mulberry32(st.el.z * 97 + 3);
    const crystal = new Float32Array(count * 3);
    const liquid = new Float32Array(count * 3);
    const gas = new Float32Array(count * 3);
    const seed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      crystal.set(pos[i], i * 3);
      // melt: each atom knocked off its site into a jumble, and the whole pool sags a little
      let x, y, z;
      do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; } while (x * x + y * y + z * z > 1);
      const p0 = pos[i];
      liquid.set([p0[0] * 1.1 + x * 0.6, p0[1] * 0.92 - ext * 0.12 + y * 0.45, p0[2] * 1.1 + z * 0.6], i * 3);
      gas.set([(rnd() * 2 - 1) * ext * 1.55, (rnd() * 2 - 1) * ext * 1.1, (rnd() * 2 - 1) * ext * 1.55], i * 3);
      seed.set([rnd() * 6.28, rnd() * 6.28, rnd() * 6.28], i * 3);
    }
    const thresh = Float32Array.from(nucleationThresholds(pos, rnd));
    const fin = finishFor(st.el);
    const nearest = kind === 'diamond' ? 0.4330 : kind === 'bcc' ? 0.866 : kind === 'sc' ? 1 : 0.7071;
    const atomR = (pairs ? 0.1 : nearest * 0.25);
    const geo = new THREE.SphereGeometry(1, isMobile ? 14 : 20, isMobile ? 10 : 14);
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: Math.min(0.75, fin.metalness ?? 0.5),
      roughness: Math.max(0.3, fin.roughness ?? 0.4),
      clearcoat: 0.45, clearcoatRoughness: 0.35,
      emissive: 0x2a1408, emissiveIntensity: 0,
      transparent: true, opacity: 0,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.name = 'phase-atoms';
    baseC.setHex(fin.color ?? 0xb4b8be);
    // keep the base out of the white range so the lattice never blows out
    const hsl = {}; baseC.getHSL(hsl); baseC.setHSL(hsl.h, Math.max(0.12, hsl.s), Math.min(0.62, Math.max(0.42, hsl.l)));
    for (let i = 0; i < count; i++) mesh.setColorAt(i, baseC);
    // neighbor bonds, drawn while the solid is ordered
    const bonds = [];
    const lim = (pairs ? 0.2 : nearest * 1.05) ** 2;
    for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) {
      const dx = pos[i][0] - pos[j][0], dy = pos[i][1] - pos[j][1], dz = pos[i][2] - pos[j][2];
      if (dx * dx + dy * dy + dz * dz < lim) bonds.push(i, j);
    }
    const lineGeo = new THREE.BufferGeometry();
    const lineArr = new Float32Array(bonds.length * 3);
    lineGeo.setAttribute('position', new THREE.BufferAttribute(lineArr, 3));
    const lineMat = new THREE.LineBasicMaterial({ color: 0xe9d9c4, transparent: true, opacity: 0, depthWrite: false });
    const lines = new THREE.LineSegments(lineGeo, lineMat);
    const group = new THREE.Group();
    group.name = 'phase-lattice';
    group.add(mesh, lines);
    group.visible = false;
    scene.add(group);
    phase = { group, mesh, geo, mat, lines, lineGeo, lineMat, lineArr, bonds, crystal, liquid, gas, seed, thresh, count, ext, atomR, kind, cur: new Float32Array(count * 3), ord: new Float32Array(count) };
    fitGroup(group, ext * 1.65);
    poseFromSlider();
  }
  function disposePhase() {
    if (!phase) return;
    scene.remove(phase.group);
    phase.geo.dispose(); phase.mat.dispose(); phase.lineGeo.dispose(); phase.lineMat.dispose();
    phase = null;
  }
  function fitGroup(group, localR) {
    const worldR = o.getWorldRadius();
    group.scale.setScalar(worldR / Math.max(0.2, localR));
  }
  function poseFromSlider() {
    if (!phase || !st.el) return;
    const p = phaseAt(st.el, st.temp);
    phase.state = p;
    poseLattice(o.time());
    syncNote();
  }
  function poseLattice(time) {
    if (!phase || !phase.state) return;
    const { crystal, liquid, gas, seed, thresh, ord, count, ext, cur, mesh, atomR } = phase;
    const p = phase.state;
    const still = o.still();
    const tt = still ? 1.2 : time;
    const order = p.order, spread = p.spread;
    const vib = 0.012 + 0.06 * Math.min(1, p.heat * 2.2);
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      // grow the crystal from the seed outward
      const oi = Math.min(1, Math.max(0, (order - thresh[i]) / 0.1 + 0.5));
      const ordI = oi * oi * (3 - 2 * oi);
      ord[i] = ordI;
      const s0 = seed[i3], s1 = seed[i3 + 1], s2 = seed[i3 + 2];
      const cx = crystal[i3] + Math.sin(tt * 7.1 + s0) * vib;
      const cy = crystal[i3 + 1] + Math.sin(tt * 6.3 + s1) * vib;
      const cz = crystal[i3 + 2] + Math.sin(tt * 7.7 + s2) * vib;
      const w = 0.2;
      const lx = liquid[i3] + Math.sin(tt * 0.9 + s0) * w;
      const ly = liquid[i3 + 1] + Math.sin(tt * 1.1 + s1) * w * 0.5;
      const lz = liquid[i3 + 2] + Math.cos(tt * 0.8 + s2) * w;
      const gw = ext * 0.35;
      const gx = gas[i3] + Math.sin(tt * 0.6 + s0 * 2) * gw;
      const gy = gas[i3 + 1] + Math.sin(tt * 0.7 + s1 * 2) * gw * 0.6;
      const gz = gas[i3 + 2] + Math.cos(tt * 0.5 + s2 * 2) * gw;
      let x = lx + (cx - lx) * ordI, y = ly + (cy - ly) * ordI, z = lz + (cz - lz) * ordI;
      x += (gx - x) * spread; y += (gy - y) * spread; z += (gz - z) * spread;
      cur[i3] = x; cur[i3 + 1] = y; cur[i3 + 2] = z;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(atomR * (1 - spread * 0.35));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    // warm tint as it heats; capped so it stays a colored metal, never a white blob
    tmpC.copy(baseC).lerp(hotC, Math.min(0.3, p.heat * 0.4 * (1 - spread * 0.5)));
    for (let i = 0; i < count; i++) mesh.setColorAt(i, tmpC);
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    phase.mat.emissiveIntensity = Math.min(0.35, p.heat * 0.4) * (1 - spread);
    const show = order > 0.02 && spread < 0.98;
    phase.lines.visible = show;
    if (show) {
      const { bonds, lineArr } = phase;
      for (let b = 0; b < bonds.length; b += 2) {
        const ia = bonds[b], ib = bonds[b + 1];
        const a = ia * 3;
        // only atoms already locked into the lattice show bonds
        const c = ord[ia] > 0.85 && ord[ib] > 0.85 ? ib * 3 : a;
        lineArr[b * 3] = cur[a]; lineArr[b * 3 + 1] = cur[a + 1]; lineArr[b * 3 + 2] = cur[a + 2];
        lineArr[b * 3 + 3] = cur[c]; lineArr[b * 3 + 4] = cur[c + 1]; lineArr[b * 3 + 5] = cur[c + 2];
      }
      phase.lineGeo.attributes.position.needsUpdate = true;
    }
  }

  /* ---------- magnetism ---------- */
  function buildMagnet() {
    disposeMagnet();
    if (!st.el) return;
    const kind = magnetClass(st.el);
    const fin = finishFor(st.el);
    const W = isMobile ? 1.7 : 2.6, H = isMobile ? 1.3 : 1.55;
    const cols = isMobile ? 24 : 40, rows = isMobile ? 18 : 24;
    const sx = 0.42, sy = 0.24; // sample half size
    const spots = [];
    const rnd = mulberry32(st.el.z * 13 + 5);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = -W + (2 * W * (i + 0.5 + (rnd() - 0.5) * 0.6)) / cols;
      const y = -H + (2 * H * (j + 0.5 + (rnd() - 0.5) * 0.6)) / rows;
      if (Math.abs(x) < sx + 0.1 && Math.abs(y) < sy + 0.1) continue;
      spots.push([x, y, (rnd() - 0.5) * 0.08, rnd() * Math.PI * 2]);
    }
    const geo = new THREE.BoxGeometry(1, 0.16, 0.16);
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0.7, roughness: 0.38, clearcoat: 0.3, transparent: true, opacity: 0,
    });
    const filings = new THREE.InstancedMesh(geo, mat, spots.length);
    filings.name = 'field-filings';
    const angle = new Float32Array(spots.length);
    for (let i = 0; i < spots.length; i++) angle[i] = spots[i][3];
    // sample block with spin arrows on its face
    const sampleGeo = new THREE.BoxGeometry(sx * 2, sy * 2, 0.32);
    const sampleMat = new THREE.MeshPhysicalMaterial({
      color: fin.color ?? 0xb4b8be, metalness: Math.min(0.85, fin.metalness ?? 0.5), roughness: Math.max(0.25, fin.roughness ?? 0.4),
      clearcoat: 0.5, transparent: true, opacity: 0,
    });
    const sample = new THREE.Mesh(sampleGeo, sampleMat);
    const spinCols = 6, spinRows = 3;
    const coneGeo = new THREE.ConeGeometry(0.035, 0.12, 10);
    coneGeo.rotateZ(-Math.PI / 2); // point along +x
    const spinMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0, toneMapped: true });
    const spins = new THREE.InstancedMesh(coneGeo, spinMat, spinCols * spinRows);
    const spinSeats = [];
    for (let j = 0; j < spinRows; j++) for (let i = 0; i < spinCols; i++) {
      spinSeats.push([-sx + (2 * sx * (i + 0.5)) / spinCols, -sy + (2 * sy * (j + 0.5)) / spinRows, 0.17, rnd() * Math.PI * 2, i < spinCols / 2 ? 0 : 1, (i + j) % 2]);
    }
    const spinAngle = new Float32Array(spinSeats.length);
    for (let i = 0; i < spinSeats.length; i++) spinAngle[i] = spinSeats[i][3];
    const nLab = poleSprite('N', '#ff8a6a');
    const sLab = poleSprite('S', '#7ec8ff');
    const group = new THREE.Group();
    group.name = 'magnetism';
    group.add(filings, sample, spins, nLab, sLab);
    group.visible = false;
    scene.add(group);
    magnet = { group, filings, geo, mat, spots, angle, sample, sampleGeo, sampleMat, spins, coneGeo, spinMat, spinSeats, spinAngle, nLab, sLab, kind, sx, W, H };
    fitGroup(group, Math.max(W, H) * 0.86);
    faceCamera(group);
    poseMagnet(o.time(), 1);
    syncNote();
  }
  function poleSprite(text, color) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    g.font = '600 44px "Space Mono", monospace';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = color; g.fillText(text, 32, 34);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
    sp.scale.setScalar(0.22);
    return sp;
  }
  function disposeMagnet() {
    if (!magnet) return;
    scene.remove(magnet.group);
    for (const x of [magnet.geo, magnet.mat, magnet.sampleGeo, magnet.sampleMat, magnet.coneGeo, magnet.spinMat]) x.dispose();
    for (const sp of [magnet.nLab, magnet.sLab]) { sp.material.map.dispose(); sp.material.dispose(); }
    magnet = null;
  }
  function poseMagnet(time, dt) {
    if (!magnet) return;
    const { kind, spots, angle, filings, spins, spinSeats, spinAngle, sx } = magnet;
    const still = o.still();
    const f = st.field, pol = st.polarity;
    const m = sampleMoment(kind, f, pol);
    const k = still ? 1 : Math.min(1, dt * 4);
    for (let i = 0; i < spots.length; i++) {
      const [x, y, z, a0] = spots[i];
      const [bx, by] = fieldAt(x, y, f, pol, m);
      const mag = Math.hypot(bx, by);
      const align = Math.min(1, mag * 3.2);
      // filings are needles: either end can lead, so pick the nearer of the two directions
      let target = Math.atan2(by, bx);
      let rest = a0 + (still ? 0 : Math.sin(time * 0.8 + a0 * 3) * 0.12);
      let d = target - rest;
      d = Math.atan2(Math.sin(2 * d), Math.cos(2 * d)) / 2;
      const want = rest + d * align;
      let cur = angle[i];
      let dd = want - cur;
      dd = Math.atan2(Math.sin(2 * dd), Math.cos(2 * dd)) / 2;
      cur += dd * k;
      angle[i] = cur;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, cur);
      dummy.scale.set(0.09 + 0.05 * align, 0.12, 0.12);
      dummy.updateMatrix();
      filings.setMatrixAt(i, dummy.matrix);
      // slate far away, warm near the poles where the field is strong
      const hot = Math.min(1, Math.max(0, (mag - 0.32) / 1.4));
      tmpC.setHSL(0.6 - 0.52 * hot, 0.14 + 0.55 * hot, 0.46 + 0.12 * hot);
      filings.setColorAt(i, tmpC);
    }
    filings.instanceMatrix.needsUpdate = true;
    if (filings.instanceColor) filings.instanceColor.needsUpdate = true;
    const dir = pol < 0 ? Math.PI : 0;
    for (let i = 0; i < spinSeats.length; i++) {
      const [x, y, z, a0, dom, alt] = spinSeats[i];
      let target = a0, len = 1;
      if (kind === 'ferro') {
        const domainRest = dom ? dir + 2.2 : dir - 0.4; // two domains at rest
        const pull = Math.min(1, f * 1.6);
        target = domainRest + angDiff(dir, domainRest) * pull;
      } else if (kind === 'antiferro') {
        target = alt ? Math.PI / 2 : -Math.PI / 2;
      } else if (kind === 'para') {
        const wob = still ? 0 : Math.sin(time * 2.3 + a0 * 5) * 0.9;
        target = a0 + wob + angDiff(dir, a0 + wob) * Math.min(0.85, f * 0.9);
      } else if (kind === 'dia') {
        target = dir + Math.PI; len = 0.25 + 0.6 * f;
      } else {
        len = 0;
      }
      let a = spinAngle[i];
      a += angDiff(target, a) * k;
      spinAngle[i] = a;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, a);
      dummy.scale.setScalar(Math.max(0.001, len) * (kind === 'dia' ? 0.8 : 1));
      dummy.updateMatrix();
      spins.setMatrixAt(i, dummy.matrix);
    }
    spins.instanceMatrix.needsUpdate = true;
    const nx = (sx + 0.17) * (pol < 0 ? -1 : 1);
    const showPoles = kind === 'ferro' || f > 0.02;
    magnet.nLab.position.set(kind === 'dia' ? -nx : nx, 0.33, 0.2);
    magnet.sLab.position.set(kind === 'dia' ? nx : -nx, 0.33, 0.2);
    magnet.nLab.visible = magnet.sLab.visible = showPoles && kind !== 'unknown' && kind !== 'antiferro' && Math.abs(m) > 0.01;
  }
  // The filings sit on a flat card that always faces the viewer, like paper over a magnet.
  function faceCamera(group) {
    const cam = o.getCamera && o.getCamera();
    if (cam) group.quaternion.copy(cam.quaternion);
  }
  function angDiff(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }

  /* ---------- UI ---------- */
  function syncNote() {
    if (!ui.note || !st.el) return;
    const el = st.el;
    if (st.mode === 'bohr') {
      ui.note.textContent = 'Bohr rings: one ring per shell, so you can count the electrons. Real electrons do not travel on rings.';
    } else if (st.mode === 'cloud') {
      const outer = cloud ? cloud.outer.join(', ') : '';
      ui.note.textContent = 'Probability cloud: each dot is a place an electron could be found, and dense means likely. Faint thin shells are the inner electrons. The bright shapes are the outer electrons (' + outer + ') that do the chemistry. Colors: s teal, p green, d amber, f violet. Lobe shapes follow the real orbital math; distances are squeezed so every shell fits.';
    } else if (st.mode === 'phase') {
      const p = phase && phase.state ? phase.state : phaseAt(el, st.temp);
      const pack = LATTICE_LABEL[latticeFor(el)];
      if (p.kelvin != null) {
        const c = p.kelvin - 273.15;
        const pts = [p.melt != null ? 'melts at ' + fmtK(p.melt) + ' K' : '', (p.melt == null ? 'turns to gas at ' : 'boils at ') + fmtK(p.boil) + ' K'].filter(Boolean).join(' · ');
        ui.tempOut.textContent = fmtK(p.kelvin) + ' K · ' + fmtK(c) + ' °C';
        ui.note.textContent = el.name + ' is a ' + p.phase + ' at this temperature. It ' + pts + '. Solid packing: ' + pack + '.';
      } else {
        ui.tempOut.textContent = p.phase === 'solid' ? 'colder' : p.phase === 'liquid' ? 'warmer' : 'hottest';
        ui.note.textContent = el.name + ' shown as a ' + p.phase + '. This page does not list a measured melting point for it, so the slider is relative. Solid packing: ' + pack + '.';
      }
    } else if (st.mode === 'magnet') {
      const kind = magnetClass(el);
      ui.fieldOut.textContent = st.field < 0.02 ? 'off' : Math.round(st.field * 100) + '%';
      ui.note.textContent = MAGNET_LABEL[kind] + '. ' + MAGNET_TEXT[kind] + ' The needles trace the magnet field. The arrows on the block show which way the atoms\u2019 tiny magnets point.';
    }
  }
  function syncUi() {
    if (!ui.bar) return;
    const show = !!st.el && st.stage === 'atom' && o.hasGL();
    ui.bar.hidden = !show;
    for (const b of ui.buttons) {
      const on = b.dataset.mode === st.mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (ui.tempCtl) ui.tempCtl.hidden = st.mode !== 'phase';
    if (ui.fieldCtl) ui.fieldCtl.hidden = st.mode !== 'magnet';
    if (ui.flip) ui.flip.hidden = st.mode !== 'magnet';
    const lw = document.getElementById('cloudLit');
    if (lw) lw.hidden = st.mode !== 'cloud' || !cloud || !cloud.orbitals.length;
    syncNote();
  }

  function setMode(mode, instant) {
    if (!MODES.includes(mode)) mode = 'bohr';
    st.mode = mode;
    if (mode === 'phase' && !phase) buildPhase();
    if (mode === 'magnet' && !magnet) buildMagnet();
    if (mode === 'phase') { fitGroup(phase.group, phase.ext * 1.65); poseFromSlider(); }
    if (mode === 'magnet') { fitGroup(magnet.group, Math.max(magnet.W, magnet.H) * 0.86); faceCamera(magnet.group); }
    if (instant || o.still()) applyMix(1);
    syncUi();
    o.requestRender();
  }

  function applyMix(k) {
    const tg = targets();
    // linear fade: a short, finite cross-fade (no long tail that leaves ghosts on screen)
    for (const key of Object.keys(tg)) {
      const d = tg[key] - st[key];
      st[key] = k >= 1 || Math.abs(d) <= k ? tg[key] : st[key] + Math.sign(d) * k;
    }
    const root = o.getAtomRoot();
    const atomOn = 1 - Math.max(st.phaseK, st.magnetK);
    if (root) root.visible = atomOn > 0.02;
    if (cloud) {
      cloud.mesh.visible = st.cloudK > 0.01 && atomOn > 0.02;
      cloud.mat.opacity = 0.78 * st.cloudK;
    }
    if (phase) {
      phase.group.visible = st.phaseK > 0.01;
      phase.mat.opacity = st.phaseK;
      phase.mat.transparent = st.phaseK < 0.99;
      phase.mat.depthWrite = st.phaseK > 0.5;
      phase.lineMat.opacity = 0.42 * st.phaseK * (phase.state ? 1 - phase.state.spread : 1);
    }
    if (magnet) {
      magnet.group.visible = st.magnetK > 0.01;
      magnet.mat.opacity = st.magnetK;
      magnet.mat.transparent = st.magnetK < 0.99;
      magnet.sampleMat.opacity = st.magnetK;
      magnet.sampleMat.transparent = st.magnetK < 0.99;
      magnet.spinMat.opacity = 0.95 * st.magnetK;
      magnet.nLab.material.opacity = magnet.sLab.material.opacity = 0.9 * st.magnetK;
    }
    o.onVisibility();
  }

  for (const b of ui.buttons) b.addEventListener('click', () => setMode(b.dataset.mode));
  if (ui.tempRange) ui.tempRange.addEventListener('input', () => {
    st.temp = Number(ui.tempRange.value) / 1000;
    poseFromSlider();
    applyMix(o.still() ? 1 : 0);
    o.requestRender();
  });
  if (ui.fieldRange) ui.fieldRange.addEventListener('input', () => {
    st.field = Number(ui.fieldRange.value) / 100;
    if (o.still()) poseMagnet(0, 1);
    syncNote();
    o.requestRender();
  });
  if (ui.flip) ui.flip.addEventListener('click', () => {
    st.polarity *= -1;
    ui.flip.setAttribute('aria-pressed', st.polarity < 0 ? 'true' : 'false');
    if (o.still()) poseMagnet(0, 1);
    o.requestRender();
  });

  function roomTemp(el) {
    const pts = PHASE_POINTS[el.symbol];
    if (!pts) return 0.15;
    return Math.min(0.95, 298 / (pts[1] * 1.25));
  }

  return {
    get mode() { return st.mode; },
    get ringK() { return st.ringK; },
    get eK() { return st.eK; },
    get blocksPick() { return st.mode === 'phase' || st.mode === 'magnet'; },
    state: st,
    setMode,
    setElement(el, atomRoot) {
      st.el = el;
      disposePhase();
      disposeMagnet();
      st.temp = roomTemp(el);
      if (ui.tempRange) ui.tempRange.value = String(Math.round(st.temp * 1000));
      buildCloud(atomRoot);
      st.mode = 'bohr';
      applyMix(1);
      syncUi();
    },
    setTemperature(u) {
      st.temp = Math.min(1, Math.max(0, u));
      if (ui.tempRange) ui.tempRange.value = String(Math.round(st.temp * 1000));
      poseFromSlider();
    },
    kelvinToSlider(el, k) {
      const pts = PHASE_POINTS[el.symbol];
      return pts ? k / (pts[1] * 1.25) : 0.4;
    },
    syncStage(stage) {
      if (stage !== st.stage) {
        st.stage = stage;
        if (stage !== 'atom' && st.mode !== 'bohr') setMode('bohr', true);
      }
      syncUi();
    },
    tick(dt, time) {
      const tg = targets();
      const moving = Object.keys(tg).some((k) => Math.abs(tg[k] - st[k]) > 0.002);
      if (moving) applyMix(o.still() ? 1 : Math.min(1, dt * 2.6));
      // other code (the ladder, the atlas door) may show the atom again; keep it hidden under a full view
      const root = o.getAtomRoot();
      if (root && Math.max(st.phaseK, st.magnetK) > 0.98) root.visible = false;
      if (st.phaseK > 0.01 && phase) {
        if (!o.still()) poseLattice(time);
        phase.group.rotation.y = o.still() ? 0.5 : 0.5 + time * 0.08;
        phase.group.rotation.x = 0.18;
        if (phase.lineMat) phase.lineMat.opacity = 0.42 * st.phaseK * (phase.state ? 1 - phase.state.spread : 1);
      }
      if (st.cloudK > 0.5 && cloud && !o.still() && cloud.orbitals.length > 1) {
        cloud.litT += dt;
        if (cloud.litT > 3) { cloud.litT = 0; lightOrbital(cloud.lit + 1); }
      }
      if (st.magnetK > 0.01 && magnet) { faceCamera(magnet.group); poseMagnet(time, dt); }
    },
  };
}

/* ---------- family material sample (its own small canvas under the stage) ---------- */
export function createMaterialSample({ isMobile, still }) {
  const host = $('materialCanvas');
  const card = $('materialCard');
  const head = $('materialHeading');
  const text = $('materialText');
  const note = $('materialNote');
  let renderer = null, scene = null, camera = null, group = null, raf = 0, visible = false, t = 0;
  const clock = new THREE.Clock();
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    if (!renderer.getContext()) throw new Error('no-gl');
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    host.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.9;
    pmrem.dispose();
    camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(0, 1.0, 3.0);
    camera.lookAt(0, 0, 0);
    const key = new THREE.DirectionalLight(0xffe2c4, 1.4);
    key.position.set(3, 4, 3);
    const rim = new THREE.DirectionalLight(0x8fa8ff, 0.6);
    rim.position.set(-3, 1.5, -2.5);
    scene.add(key, rim, new THREE.HemisphereLight(0xc4b8e0, 0x1a0c20, 0.35));
    new ResizeObserver(size).observe(host);
    new IntersectionObserver((es) => {
      visible = es.some((e) => e.isIntersecting);
      if (visible) loop(); else { cancelAnimationFrame(raf); raf = 0; }
    }).observe(host);
  } catch (e) {
    renderer = null;
    host?.classList.add('no-gl');
  }
  function size() {
    if (!renderer) return;
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    draw();
  }
  function draw() { if (renderer) renderer.render(scene, camera); }
  function loop() {
    if (raf || !renderer) return;
    const step = () => {
      raf = 0;
      if (!visible) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      if (!still()) { t += dt; if (group) group.rotation.y = 0.6 + t * 0.35; }
      draw();
      if (!still()) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  function clear() {
    if (!group) return;
    scene.remove(group);
    group.traverse((x) => {
      if (x.geometry) x.geometry.dispose();
      if (x.material) x.material.dispose();
    });
    group = null;
  }
  function physical(f, extra) {
    const p = {
      color: f.color ?? 0xb4b8be,
      metalness: f.metalness ?? 0.5,
      roughness: f.roughness ?? 0.4,
      clearcoat: f.clearcoat ?? 0.2,
      clearcoatRoughness: 0.18,
      ...(extra || {}),
    };
    if (f.iridescence) { p.iridescence = f.iridescence; p.iridescenceIOR = 1.6; p.iridescenceThicknessRange = [180, 620]; }
    if (f.sheen) { p.sheen = f.sheen; p.sheenColor = new THREE.Color(f.sheenColor ?? 0xffffff); p.sheenRoughness = 0.5; }
    if (f.anisotropy && !isMobile) { p.anisotropy = f.anisotropy; p.anisotropyRotation = 0.3; }
    return new THREE.MeshPhysicalMaterial(p);
  }
  function slabGeo() {
    const s = new THREE.Shape();
    const w = 1.5, h = 1.0, r = 0.18;
    s.moveTo(-w / 2 + r, -h / 2);
    s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 4, curveSegments: 10 });
    g.center();
    g.rotateX(-Math.PI / 2);
    return g;
  }
  function build(el, f) {
    clear();
    group = new THREE.Group();
    const shape = f.shape || 'slab';
    if (shape === 'slab') {
      const m = new THREE.Mesh(slabGeo(), physical(f));
      m.rotation.x = 0.12;
      group.add(m);
    } else if (shape === 'drop') {
      const g = new THREE.SphereGeometry(0.62, 48, 32);
      g.scale(1.3, 0.45, 1.1);
      group.add(new THREE.Mesh(g, physical(f, { metalness: 1 })));
    } else if (shape === 'crystal') {
      const rnd = mulberry32(el.z);
      for (let i = 0; i < 5; i++) {
        const g = new THREE.OctahedronGeometry(0.42 - i * 0.05, 0);
        g.scale(0.8, 1.5, 0.8);
        const m = new THREE.Mesh(g, physical(f, { flatShading: true }));
        m.position.set((rnd() - 0.5) * 0.9, -0.05 + i * 0.02, (rnd() - 0.5) * 0.6);
        m.rotation.set((rnd() - 0.5) * 0.7, rnd() * 3, (rnd() - 0.5) * 0.7);
        group.add(m);
      }
    } else if (shape === 'powder') {
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.8, 0.12, 48), physical({ color: 0x2b2f3a, metalness: 0, roughness: 0.2, clearcoat: 1 }));
      dish.position.y = -0.36;
      group.add(dish);
      const n = isMobile ? 160 : 320;
      const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 0), physical(f, { flatShading: true }), n);
      const d = new THREE.Object3D();
      const rnd = mulberry32(el.z * 7);
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.75;
        const hgt = (1 - r / 0.75) * 0.42;
        d.position.set(Math.cos(a) * r, -0.28 + rnd() * hgt, Math.sin(a) * r);
        d.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
        d.scale.setScalar(0.6 + rnd() * 0.9);
        d.updateMatrix();
        im.setMatrixAt(i, d.matrix);
      }
      group.add(im);
    } else if (shape === 'vial' || shape === 'tube') {
      const glass = new THREE.MeshPhysicalMaterial({
        color: 0xffffff, metalness: 0, roughness: 0.05, transmission: 1, thickness: 0.1, ior: 1.5,
        clearcoat: 1, transparent: true, opacity: 0.35, depthWrite: false,
      });
      const g = shape === 'tube' ? new THREE.CapsuleGeometry(0.22, 1.5, 8, 32) : new THREE.CylinderGeometry(0.42, 0.42, 1.2, 48, 1, true);
      const tubeMesh = new THREE.Mesh(g, glass);
      if (shape === 'tube') tubeMesh.rotation.z = Math.PI / 2;
      tubeMesh.renderOrder = 2;
      if (shape === 'tube') {
        const core = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 1.5, 6, 24), new THREE.MeshStandardMaterial({
          color: f.color, emissive: f.color, emissiveIntensity: 0.9, roughness: 0.6, transparent: true, opacity: 0.85,
        }));
        core.rotation.z = Math.PI / 2;
        group.add(core);
        const cap1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 32), physical({ color: 0x8b8f96, metalness: 1, roughness: 0.3 }));
        cap1.rotation.z = Math.PI / 2; cap1.position.x = 1.0;
        const cap2 = cap1.clone(); cap2.position.x = -1.0;
        group.add(cap1, cap2);
      } else {
        const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.62, 48), new THREE.MeshPhysicalMaterial({
          color: f.color, roughness: 0.25, transmission: 0.4, transparent: true, opacity: 0.8, emissive: f.color, emissiveIntensity: 0.08,
        }));
        fill.position.y = -0.27;
        const vapor = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.5, 48), new THREE.MeshBasicMaterial({ color: f.color, transparent: true, opacity: 0.18, depthWrite: false }));
        vapor.position.y = 0.3;
        const stopper = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.18, 32), physical({ color: 0x3a2e2a, metalness: 0, roughness: 0.7 }));
        stopper.position.y = 0.68;
        group.add(fill, vapor, stopper);
      }
      group.add(tubeMesh);
    }
    scene.add(group);
    group.rotation.y = 0.6;
  }
  return {
    setElement(el) {
      if (!card) return;
      if (!el) { card.hidden = true; return; }
      const f = finishFor(el);
      card.hidden = false;
      head.textContent = el.name + ' · ' + f.label;
      text.textContent = f.text;
      note.textContent = f.note || '';
      note.hidden = !f.note;
      if (renderer) { build(el, f); size(); loop(); }
    },
  };
}
