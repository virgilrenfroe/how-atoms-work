// Checks the Atom-stage views (probability cloud, phase & lattice, magnetism), the family
// material sample, and the layout rules for the periodic table page.
//
//   node --test tests/atom-modes.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ELEMENTS } from '../assets/periodic-table-data.js';
import {
  MODES, MODE_LABEL, sampleCloud, cloudPlan, angular, ORBITAL_NAME, latticeFor, latticeSites, phaseAt,
  PHASE_POINTS, magnetClass, sampleMoment, fieldAt, FAMILY_FINISH, finishFor, nucleationThresholds,
  mulberry32, MAGNET_TEXT, LATTICE_LABEL,
} from '../assets/atom-modes-data.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(here, '..', p), 'utf8');
const ok = (cond, msg) => test(msg, () => assert.ok(cond, msg));
const bySym = new Map(ELEMENTS.map((e) => [e.symbol, e]));

// Same simple Aufbau fill the page uses.
const AUFBAU = [
  [1, 0, 2], [2, 0, 2], [2, 1, 6], [3, 0, 2], [3, 1, 6], [4, 0, 2], [3, 2, 10], [4, 1, 6], [5, 0, 2], [4, 2, 10],
  [5, 1, 6], [6, 0, 2], [4, 3, 14], [5, 2, 10], [6, 1, 6], [7, 0, 2], [5, 3, 14], [6, 2, 10], [7, 1, 6],
];
function fill(Z) {
  const out = []; let left = Z;
  for (const [n, l, cap] of AUFBAU) { if (left <= 0) break; const e = Math.min(cap, left); out.push([n, l, e]); left -= e; }
  return out;
}
const radius = (n) => 0.6 + n * 0.5;

/* ---------- modes ---------- */
ok(MODES.join(',') === 'bohr,cloud,phase,magnet', 'four views, Bohr rings first');
ok(MODE_LABEL.bohr === 'Bohr rings' && MODE_LABEL.cloud === 'Probability cloud', 'view labels are plain words');

/* ---------- orbitals ---------- */
ok(Math.abs(angular(1, 2, 1, 0, 0)) < 1e-12 && Math.abs(angular(1, 2, 0, 0, 1)) === 1, 'pz is zero on the equator and largest on the z axis');
ok(Math.abs(angular(2, 0, 0, 0, 1)) < 1e-12 && Math.abs(angular(2, 0, Math.SQRT1_2, Math.SQRT1_2, 0)) > 0.49, 'dxy is zero on the z axis and largest between x and y');
ok(Math.abs(angular(3, 3, 0, 0, 1)) === 2, 'fz³ peaks on the z axis');
for (const l of [0, 1, 2, 3]) ok(ORBITAL_NAME[l].length === 2 * l + 1, 'orbital names: ' + (2 * l + 1) + ' for l = ' + l);

test('hydrogen cloud is one s orbital, all outer, all finite', () => {
  const c = sampleCloud(fill(1), radius, 1200, 3);
  assert.equal(c.outer.length, 1);
  assert.ok(c.l.every((l) => l === 0));
  assert.ok(c.core.every((x) => x === 0));
  assert.ok(c.points.every(Number.isFinite));
});
test('iron: 1s–3p are inner shells, 4s and 3d keep their lobes', () => {
  const plan = cloudPlan(fill(26));
  const val = plan.filter((p) => p.valence).map((p) => p.n + 'spdf'[p.l]).join(',');
  assert.equal(val, '4s,3d');
  const c = sampleCloud(fill(26), radius, 6000, 26);
  assert.ok(c.core.some((x) => x === 1) && c.core.some((x) => x === 0));
  assert.equal(c.outer.filter((o) => o.l === 2).length, 5, 'five 3d orbitals for 3d6');
  assert.equal(c.outer.filter((o) => o.l === 2).reduce((s, o) => s + o.occ, 0), 6, '3d holds 6 electrons');
  for (let i = 0; i < c.orbit.length; i++) assert.ok(c.core[i] ? c.orbit[i] === 255 : c.orbit[i] < c.outer.length);
});
test('uranium cloud is structured: 5f lobes plus 7s, inner shells thin', () => {
  const c = sampleCloud(fill(92), radius, 7000, 92);
  const names = new Set(c.outer.map((o) => o.n + 'spdf'[o.l]));
  assert.ok(names.has('5f') && names.has('7s'));
  for (let i = 0; i < c.l.length; i++) {
    if (!c.core[i]) continue;
    const r = Math.hypot(c.points[i * 3], c.points[i * 3 + 1], c.points[i * 3 + 2]);
    assert.ok(Math.abs(r / radius(c.n[i]) - 1) <= 0.03, 'core dot off its shell');
  }
  assert.ok(c.l.length > 5000 && c.l.length < 9000, 'point budget respected: ' + c.l.length);
});
test('cloud is reproducible from its seed', () => {
  const a = sampleCloud(fill(8), radius, 800, 11), b = sampleCloud(fill(8), radius, 800, 11);
  assert.deepEqual(Array.from(a.points.slice(0, 30)), Array.from(b.points.slice(0, 30)));
});
test('p lobes follow |Y|²: few pz dots near the equator', () => {
  const c = sampleCloud([[2, 1, 1]], radius, 3000, 5);
  let eq = 0;
  for (let i = 0; i < c.l.length; i++) {
    const x = c.points[i * 3], y = c.points[i * 3 + 1], z = c.points[i * 3 + 2];
    const r = Math.hypot(x, y, z) || 1;
    if (Math.abs(y / r) < 0.2) eq++;
  }
  assert.ok(eq / c.l.length < 0.06, 'equator share ' + (eq / c.l.length).toFixed(3));
});

/* ---------- phase & lattice ---------- */
ok(latticeFor(bySym.get('Fe')) === 'bcc' && latticeFor(bySym.get('Na')) === 'bcc', 'Fe and Na pack bcc');
ok(latticeFor(bySym.get('Cu')) === 'fcc' && latticeFor(bySym.get('Au')) === 'fcc' && latticeFor(bySym.get('Al')) === 'fcc', 'Cu, Au, Al pack fcc');
ok(latticeFor(bySym.get('Mg')) === 'hcp' && latticeFor(bySym.get('Ti')) === 'hcp' && latticeFor(bySym.get('Zn')) === 'hcp', 'Mg, Ti, Zn pack hcp');
ok(['C', 'Si', 'Ge'].every((s) => latticeFor(bySym.get(s)) === 'diamond'), 'C, Si, Ge use diamond cubic');
ok(latticeFor(bySym.get('O')) === 'molecular' && latticeFor(bySym.get('I')) === 'molecular', 'O and I are molecular solids');
ok(latticeFor(bySym.get('Po')) === 'sc', 'polonium is simple cubic');
ok(Object.values(LATTICE_LABEL).every((s) => s && s === s.toLowerCase()), 'packing labels are plain lower-case words');
ok(latticeSites('bcc', 4).length === 128 && latticeSites('fcc', 4).length === 256 && latticeSites('diamond', 3).length === 216, 'lattice site counts');
test('bcc nearest neighbors sit at √3/2 of the cell', () => {
  const s = latticeSites('bcc', 3);
  let best = Infinity;
  for (let i = 1; i < s.length; i++) best = Math.min(best, Math.hypot(s[i][0] - s[0][0], s[i][1] - s[0][1], s[i][2] - s[0][2]));
  assert.ok(Math.abs(best - Math.sqrt(3) / 2) < 1e-9);
});
test('phase points: every listed symbol exists, melt below boil', () => {
  for (const [sym, [m, b]] of Object.entries(PHASE_POINTS)) {
    assert.ok(bySym.has(sym), sym);
    assert.ok(b > 0 && (m == null || m < b), sym);
  }
});
test('iron is solid at room temperature, liquid at 2,500 K, gas at 3,600 K', () => {
  const fe = bySym.get('Fe');
  const top = PHASE_POINTS.Fe[1] * 1.25;
  const at = (k) => phaseAt(fe, k / top);
  assert.equal(at(298).phase, 'solid'); assert.ok(at(298).order > 0.99);
  assert.equal(at(2500).phase, 'liquid'); assert.ok(at(2500).order < 0.01 && at(2500).spread < 0.01);
  assert.equal(at(3600).phase, 'gas'); assert.ok(at(3600).spread > 0.99);
  const mid = at(1790);
  assert.ok(mid.order > 0.2 && mid.order < 0.8, 'near the melting point the crystal is part formed');
});
test('mercury is liquid at room temperature; helium never freezes at 1 atm', () => {
  const hg = bySym.get('Hg');
  assert.equal(phaseAt(hg, 298 / (PHASE_POINTS.Hg[1] * 1.25)).phase, 'liquid');
  const he = bySym.get('He');
  for (const u of [0.05, 0.3, 0.6]) assert.notEqual(phaseAt(he, u).phase, 'solid');
});
test('carbon goes straight from solid to gas', () => {
  const c = bySym.get('C');
  const phases = new Set([0.1, 0.5, 0.79, 0.81, 0.95].map((u) => phaseAt(c, u).phase));
  assert.ok(!phases.has('liquid'));
});
test('unlisted elements use a relative slider with no kelvin number', () => {
  const p = phaseAt(bySym.get('Tc'), 0.5);
  assert.equal(p.kelvin, null);
  assert.equal(p.phase, 'liquid');
});
test('crystal grows from the center: seed thresholds are lower than edge thresholds', () => {
  const s = latticeSites('bcc', 4);
  const th = nucleationThresholds(s, mulberry32(1));
  assert.ok(th.every((x) => x >= 0 && x <= 1));
  const d = s.map((p) => Math.hypot(...p));
  const inner = th.filter((_, i) => d[i] < 0.8), outer = th.filter((_, i) => d[i] > 1.9);
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  assert.ok(avg(inner) + 0.3 < avg(outer));
});

/* ---------- magnetism ---------- */
ok(['Fe', 'Co', 'Ni'].every((s) => magnetClass(bySym.get(s)) === 'ferro'), 'Fe, Co, Ni are ferromagnetic');
ok(['O', 'Al', 'Pt'].every((s) => magnetClass(bySym.get(s)) === 'para'), 'O, Al, Pt are paramagnetic');
ok(['Cu', 'Au', 'Bi', 'C'].every((s) => magnetClass(bySym.get(s)) === 'dia'), 'Cu, Au, Bi, C are diamagnetic');
ok(['Cr', 'Mn'].every((s) => magnetClass(bySym.get(s)) === 'antiferro'), 'Cr and Mn are antiferromagnetic');
ok(magnetClass(bySym.get('Og')) === 'unknown' && magnetClass(bySym.get('Lr')) === 'unknown', 'superheavy elements are not measured');
ok(ELEMENTS.every((e) => MAGNET_TEXT[magnetClass(e)]), 'every element has a magnetism sentence');
ok(sampleMoment('ferro', 0, 1) > 0.3, 'a ferromagnet keeps some alignment with the field off');
ok(sampleMoment('para', 0, 1) === 0 && sampleMoment('para', 1, 1) > 0, 'a paramagnet only responds while the field is on');
ok(sampleMoment('dia', 1, 1) < 0 && sampleMoment('dia', 1, -1) > 0, 'a diamagnet pushes against the field, either polarity');
ok(Math.abs(sampleMoment('ferro', 1, 1)) > 3 * Math.abs(sampleMoment('para', 1, 1)), 'ferromagnet response is much stronger than paramagnet');
test('far from the block the needles follow the outside field', () => {
  const [bx, by] = fieldAt(40, 0, 0.6, 1, sampleMoment('ferro', 0.6, 1));
  assert.ok(bx > 0 && Math.abs(by) < 1e-3);
  const [fx] = fieldAt(40, 0, 0.6, -1, sampleMoment('ferro', 0.6, -1));
  assert.ok(fx < 0, 'flipping polarity flips the field');
});

/* ---------- family material sample ---------- */
ok([...new Set(ELEMENTS.map((e) => e.category))].every((c) => FAMILY_FINISH[c]), 'every element category has a material finish');
test('every element gets a finish with a label and a plain sentence', () => {
  for (const e of ELEMENTS) {
    const f = finishFor(e);
    assert.ok(f.label && f.text && f.text.length < 260, e.symbol);
    assert.ok(Number.isInteger(f.color), e.symbol);
    assert.ok(f.metalness >= 0 && f.metalness <= 1 && f.roughness >= 0 && f.roughness <= 1, e.symbol);
  }
});
ok(finishFor(bySym.get('Au')).color !== finishFor(bySym.get('Ag')).color, 'gold looks different from silver');
ok(finishFor(bySym.get('Ne')).shape === 'tube' && finishFor(bySym.get('Cl')).shape === 'vial', 'noble gases glow in a tube; halogens sit in a sealed vial');
ok(finishFor(bySym.get('Hg')).shape === 'drop', 'mercury is shown as a liquid drop');

/* ---------- copy ---------- */
const copy = read('assets/atom-modes-data.js') + read('assets/atom-modes.js');
for (const word of ['revolutionary', 'cutting-edge', 'seamless', 'unlock', 'stunning', 'game-chang', 'TODO', 'lorem']) {
  ok(!copy.toLowerCase().includes(word.toLowerCase()), 'view copy has no "' + word + '"');
}
ok(!/new THREE\.Points\b/.test(read('assets/atom-modes.js')), 'cloud uses instanced dots, not decorative THREE.Points');

/* ---------- pages: layout and wiring ---------- */
// index.html now frames the Astra dark-glass element viewer (assets/element-viewer/), checked further down.
for (const [page, pre] of [['demos/01-atoms.html', '../assets/']]) {
  const html = read(page);
  ok(html.includes('href="' + pre + 'atom-modes.css"'), page + ': links atom-modes.css');
  ok(html.includes("from '" + pre + "atom-modes.js'"), page + ': imports atom-modes.js');
  for (const m of MODES) ok(html.includes('data-mode="' + m + '"'), page + ': has the ' + m + ' button');
  ok(/data-mode="bohr" aria-pressed="true"/.test(html), page + ': Bohr rings is the default view');
  ok(/id="tempRange"/.test(html) && /id="fieldRange"/.test(html) && /id="polarityBtn"/.test(html), page + ': has temperature, magnet strength and polarity controls');
  const iTable = html.indexOf('id="tablePanel"'), iPanel = html.indexOf('id="atomPanel"');
  const iStage = html.indexOf('id="stageWrap"'), iModes = html.indexOf('id="atomModes"');
  const iMat = html.indexOf('id="materialCard"'), iReal = html.indexOf('id="realWorld"');
  ok(iTable > 0 && iTable < iPanel, page + ': table comes before the element view');
  ok(iPanel < iStage && iStage < iModes && iModes < iMat && iMat < iReal, page + ': stage, views, material sample, real world stack in order inside the element view');
  ok(/\.app \{[^}]*flex-direction: column/.test(html), page + ': page stacks in one column (table on top, element view below)');
  ok(/\.atom-panel \{[^}]*width: 100%/.test(html), page + ': element view is full width');
  ok(html.includes("el.scrollIntoView({ behavior: motionQuery.matches ? 'auto' : 'smooth', block: 'start' })"), page + ': opening an element scrolls smoothly (instantly with reduced motion)');
  ok(/id="backToTable">Back to table</.test(html) && html.includes('scrollPanel(tablePanel)'), page + ': Back to table returns to the table');
  ok(/atom: \{ y: -1\.42, op: 0\.52, ring: 0,/.test(html), page + ': no orange floor ring on the Atom stage');
  const op = Number((html.match(/const RING_OPACITY = ([0-9.]+);/) || [])[1]);
  ok(op >= 0.35 && op <= 0.6, page + ': Bohr rings readable but not heavy (opacity ' + op + ')');
  const tube = html.match(/TorusGeometry\(radius, isMobile \? ([0-9.]+) : ([0-9.]+)/);
  ok(tube && Number(tube[1]) <= 0.02 && Number(tube[2]) <= 0.015, page + ': rings stay thin lines, never filled bands');
  ok(html.includes('* ringMix') && html.includes('atomModes ? atomModes.eK : 1'), page + ': rings and electron heads fade out in other views');
  ok(html.includes('if (atomModes) atomModes.tick(dt, t);') && html.includes('if (atomModes) atomModes.tick(1, t);'), page + ': views animate in the frame loop and hold still with reduced motion');
  ok(html.includes('if (atomModes && atomModes.blocksPick) return null;'), page + ': tapping the lattice or filings does not jump to the nucleus');
  ok(!/side-panel|split-panel/.test(html), page + ': no side panel');
  ok(!html.includes('__dbg'), page + ': no debug hooks left in');
}

/* ---------- README ---------- */
const readme = read('README.md');
ok(!readme.includes('The page is a split'), 'README no longer describes the old split layout');
ok(/periodic table sits on top at full width/.test(readme) && /full width below the table/.test(readme), 'README describes table on top, element view full width below');
for (const w of ['Bohr rings', 'Probability cloud', 'Phase & lattice', 'Magnetism', 'What it looks like', 'prefers-reduced-motion']) {
  ok(readme.includes(w), 'README mentions ' + w);
}

/* ---------- index.html: the Astra dark-glass element viewer replaces the old viewer in place ---------- */
{
  const html = read('index.html');
  const viewer = read('assets/element-viewer/element-viewer-dark-glass.html');
  const host = html.indexOf('id="elementViewerHost"');
  ok(host > 0 && html.includes('src="./assets/element-viewer/element-viewer-dark-glass.html"'), 'index.html: frames the element viewer');
  ok(host < html.indexOf('id="why-elements"'), 'index.html: viewer sits above the guide sections');
  ok(!html.includes("from './assets/atom-modes.js'"), 'index.html: old atom viewer script removed');
  ok(!/<meta name="mc-/.test(viewer), 'viewer: no Mission Control meta tags');
  ok(viewer.includes('<script src="element-data.js"><\/script>'), 'viewer: loads element-data.js');
  for (const id of ['tablePanel', 'ptable', 'atomPanel', 'stage', 'atomModes', 'materialCard']) ok(viewer.includes('id="' + id + '"'), 'viewer: has #' + id);
  for (const m of ['bohr', 'cloud', 'phase', 'magnet']) ok(viewer.includes('data-mode="' + m + '"'), 'viewer: has the ' + m + ' view');
  for (const k of ['el', 'mode', 'autoplay', 'still']) ok(viewer.includes('params.get("' + k + '")'), 'viewer: reads ?' + k);
  ok(html.includes("['el', 'z', 'mode', 'autoplay', 'still']"), 'index.html: passes ?el, ?z, ?mode, ?autoplay and ?still to the viewer');
  ok(viewer.includes('id="back"'), 'viewer: has Back to table');
  const data = read('assets/element-viewer/element-data.js');
  const win = {};
  new Function('window', data)(win);
  ok(Array.isArray(win.ELEMENTS) && win.ELEMENTS.length === 118, 'element-data.js: 118 elements');
  const bySym = Object.fromEntries((win.ELEMENTS || []).map((e) => [e.sym, e]));
  const exceptions = { Cr: '[Ar] 3d5 4s1', Cu: '[Ar] 3d10 4s1', Nb: '[Kr] 4d4 5s1', Mo: '[Kr] 4d5 5s1', Ru: '[Kr] 4d7 5s1', Rh: '[Kr] 4d8 5s1', Pd: '[Kr] 4d10', Ag: '[Kr] 4d10 5s1', Pt: '[Xe] 4f14 5d9 6s1', Au: '[Xe] 4f14 5d10 6s1', La: '[Xe] 5d1 6s2', Ce: '[Xe] 4f1 5d1 6s2', Gd: '[Xe] 4f7 5d1 6s2', Ac: '[Rn] 6d1 7s2', Th: '[Rn] 6d2 7s2', Pa: '[Rn] 5f2 6d1 7s2', U: '[Rn] 5f3 6d1 7s2', Np: '[Rn] 5f4 6d1 7s2', Cm: '[Rn] 5f7 6d1 7s2', Lr: '[Rn] 5f14 7s2 7p1' };
  for (const [sym, cfg] of Object.entries(exceptions)) ok(bySym[sym] && bySym[sym].config === cfg, 'element-data.js: ' + sym + ' configuration ' + cfg);
  for (const e of win.ELEMENTS || []) ok(e.shells.reduce((a, b) => a + b, 0) === e.z, 'element-data.js: ' + e.sym + ' shells add up to Z');
  ok(!/href="applied\//.test(html), 'index.html: no See it applied links');
}
