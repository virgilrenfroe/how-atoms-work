// Known-answer tests for the "See it applied" pages (node:test). Each test names the
// value it expects; the source for every constant and formula is in docs/applied-sources.md.
// A failure fails `npm test`, and the Docker check stage refuses to build.
//
//   node --test tests/applied.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as K from '../assets/constants-core.js';
import * as MW from '../assets/microwave-core.js';
import * as AB from '../assets/airbag-core.js';
import * as MS from '../assets/massspec-core.js';
import * as SV from '../assets/sieve-core.js';
import * as BR from '../assets/breath-core.js';
import * as SA from '../assets/salt-core.js';
import * as PO from '../assets/pool-core.js';

const here = dirname(fileURLToPath(import.meta.url));
const ok = (cond, msg) => test(msg, () => assert.ok(cond, msg));
const near = (got, want, tol, msg) => ok(Math.abs(got - want) <= tol, `${msg}: ${got} ≈ ${want} ± ${tol}`);

// ---- constants (CODATA 2018 exact, CIAAW) ----
near(K.R_GAS, 8.314462618, 1e-12, 'R');
near(K.FARADAY, 96485.33212, 1e-6, 'Faraday');
near(K.C_LIGHT, 299792458, 0, 'c');
near(K.molarMass({ N: 2 }), 28.014, 1e-9, 'M(N2)');
near(K.molarMass({ H: 2, O: 1 }), 18.015, 1e-9, 'M(H2O)');

// ---- 01 microwave (shape lesson) ----
near(MW.wavelength() * 100, 12.236, 0.001, 'λ = c/f at 2.45 GHz, cm');
near(MW.hotSpotSpacing() * 100, 6.118, 0.001, 'λ/2 hot-spot spacing, cm');
near(MW.modeFrequency(MW.CAVITY.m, MW.CAVITY.a, MW.CAVITY.p, MW.CAVITY.d), 2.45e9, 1, 'cavity TE(5,0,1) resonates at 2.45 GHz');
near(MW.modeSpacingX() * 100, 6.19, 0.01, 'this cavity: hot spots across the width, cm');
ok(Math.abs(MW.modeSpacingX() - MW.hotSpotSpacing()) / MW.hotSpotSpacing() < 0.02, 'cavity spacing within 2% of λ/2');
// hot spots: intensity 1 at each antinode, 0 at the side walls
for (let i = 0; i < MW.CAVITY.m; i += 1) near(MW.fieldIntensity((i + 0.5) * MW.CAVITY.a / MW.CAVITY.m, MW.CAVITY.d / 2), 1, 1e-9, `antinode ${i + 1} is a hot spot`);
near(MW.fieldIntensity(0, MW.CAVITY.d / 2), 0, 1e-12, 'field is zero at the metal wall');
near(MW.netDipole(MW.WATER_BOND_DIPOLE, MW.WATER_ANGLE), 1.855, 1e-9, 'water net dipole reproduces 1.855 D');
near(MW.WATER_BOND_DIPOLE, 1.515, 0.002, 'implied O–H bond dipole, D');
near(MW.netDipole(1.515, 180), 0, 1e-9, 'linear CO2-type molecule: bond dipoles cancel');
near(MW.tempRise(800, 30, 250), 22.94, 0.01, 'ΔT = Pt/(mc): 800 W, 30 s, 250 g water');
near(MW.tempRise(4184, 1, 1000), 1, 1e-12, 'ΔT: 4184 J into 1 kg water is 1 °C');
// the readout's ΔT must match its own shown time (800 W, 250 g, c = 4.184 J/(g·°C))
{ const r = MW.shownReading(800, 1.3, 250); ok(r.t === 1 && r.dT === 0.76, `readout at 1 s shows +0.76 °C (got ${r.t} s, ${r.dT})`); }
{ const r = MW.shownReading(800, 2.75, 250); ok(r.t === 3 && r.dT === 2.29, `readout at 3 s shows +2.29 °C (got ${r.t} s, ${r.dT})`); }
for (const t of [0.4, 7.6, 19.5, 59.2]) { const r = MW.shownReading(800, t, 250); near(r.dT, (800 * r.t) / (250 * 4.184), 0.005, `readout ΔT matches P·t/(m·c) at shown ${r.t} s`); }

// ---- 02 airbag (reactions lesson) ----
ok(AB.balanced(AB.MAIN), '2 NaN3 → 2 Na + 3 N2 balances');
ok(AB.balanced(AB.CLEANUP), '10 Na + 2 KNO3 → K2O + 5 Na2O + N2 balances');
ok(!AB.balanced({ left: [[1, { Na: 1, N: 3 }]], right: [[1, { Na: 1 }], [1, { N: 2 }]] }), 'NaN3 → Na + N2 (unbalanced) is caught');
near(AB.M_NAN3, 65.010, 0.001, 'M(NaN3), g/mol');
{
  const g = AB.gasFrom(130, 273.15);
  near(g.nAzide, 2.0, 0.001, '130 g NaN3 is 2.0 mol');
  near(g.nN2, 3.0, 0.001, '130 g NaN3 gives 3.0 mol N2');
  near(g.litres, 67.2, 0.05, '3.0 mol N2 at 0 °C, 1 atm, litres (≈ 67 L)');
}
near(AB.molesGas(22.413969545, 273.15), 1, 1e-6, 'molar volume at 0 °C, 1 atm');
{
  const s = AB.azideFor(AB.DRIVER_BAG_L, 298.15);
  near(AB.DRIVER_BAG_L, 70.792, 0.001, '2.5 ft³ in litres');
  near(s.nN2, 2.894, 0.001, 'N2 for 70.8 L at 25 °C');
  near(s.grams, 125.4, 0.1, 'NaN3 for 70.8 L at 25 °C, g');
}
near(AB.fillFraction(0), 0, 0, 'bag empty at trigger');
near(AB.fillFraction(AB.FILL_MS), 1, 0, 'bag full 30 ms after trigger');
ok(AB.FILL_MS === 30, 'fill time 30 ms (Scientific American 2001; NHTSA < 1/20 s)');
// cockpit replay: clock and slow motion
near(AB.bagFill(0), 0, 0, 'sensor trip at 0 ms: bag empty');
near(AB.bagFill(AB.IGNITE_MS), 0, 0, 'ignition at 2 ms: bag still empty');
near(AB.bagFill(30), 1, 0, 'bag full at 30 ms after the sensor trip');
near(30 * AB.SLOWMO / 1000, 7.5, 1e-12, 'slowed ~250×: the 30 ms fill plays over 7.5 s');
{
  const ax = AB.bagAxes(AB.DRIVER_BAG_L);
  near(ax.radius, 31.32, 0.01, '70.8 L bag at depth 0.55: radius 31.3 cm');
  near((4 / 3) * Math.PI * ax.radius * ax.radius * ax.depth / 1000, AB.DRIVER_BAG_L, 1e-9, 'ellipsoid holds the stoichiometric litres');
  const mesh = AB.ellipsoidMeshVolume(ax.depth, ax.radius, ax.radius) / 1000;
  ok(Math.abs(mesh / AB.DRIVER_BAG_L - 1) < 0.05, `drawn bag mesh (48×32) holds ${mesh.toFixed(1)} L, within 5 % of 70.8 L`);
  const pv = AB.pillowMeshVolume(ax.depth * AB.PILLOW_FIT, ax.radius * AB.PILLOW_FIT) / 1000;
  ok(Math.abs(pv / AB.DRIVER_BAG_L - 1) < 0.01, `drawn cushion (64×48) holds ${pv.toFixed(1)} L, within 1 % of 70.8 L`);
  ok(AB.PILLOW_FIT < 1 && AB.PILLOW_FIT > 0.85, `cushion fit factor ${AB.PILLOW_FIT.toFixed(3)}: squarer than the ellipsoid, so slightly smaller axes`);
  { // the size row and the drawn shape come from one function, and that shape holds the litres
    const cu = AB.cushionSize(AB.DRIVER_BAG_L);
    near(cu.width, 58.2, 0.05, 'size row: rounded cushion 58.2 cm wide');
    near(cu.depth, 32.0, 0.05, 'size row: rounded cushion 32.0 cm deep');
    const v = AB.pillowMeshVolume(cu.depth / 2, cu.width / 2) / 1000;
    ok(Math.abs(v / AB.DRIVER_BAG_L - 1) < 0.01, `cushion of the row's width and depth holds ${v.toFixed(1)} L`);
    const page = readFileSync(join(here, '../applied/06-reactions.js'), 'utf8');
    ok(/cu\.R \* g/.test(page) && /cu\.a \* g/.test(page) && /cushionSize\(state\.litres\)[\s\S]*r-axes[\s\S]*cu\.width/.test(page), 'page draws the bag and fills the size row from cushionSize');
    ok(!/PILLOW_FIT|bagAxes/.test(page), 'page has no second path to the bag size');
    ok(readFileSync(join(here, '../applied/06-reactions.html'), 'utf8').includes('Bag width · depth (rounded cushion)'), 'size row is labelled as the rounded cushion');
  }
  { const [x, y, z] = AB.pillowPoint(0, 1, 0); near(x, 0, 1e-12, 'cushion rim lies in the seam plane'); near(Math.hypot(y, z), 1, 1e-12, 'cushion rim at full radius'); }
}
// 30 mph half-sine pulse of 100 ms; sensor trips 15 ms in, so the full bag is 45 ms into the crash
near(AB.freeTravel(0.045, 30 * 0.44704, 0.1), 0.0911, 0.0005, 'unbelted occupant has moved 9.1 cm when the bag is full');
near(AB.freeTravel(0.1, 30 * 0.44704, 0.1), 30 * 0.44704 * 0.1 / 2, 1e-9, 'end of a half-sine pulse: travel = Δv·T/2');


// ---- 03 mass spectrometer (periodic table) ----
for (const el of Object.keys(MS.ISOTOPES)) {
  near(MS.abundanceSum(el), 100, 0.011, `${el}: abundances sum to 100 %`);
  near(MS.averageMass(el), MS.ISOTOPES[el].standard, el === 'B' ? 0.006 : 0.004, `${el}: abundance-weighted mass matches the atomic weight`);
}
near(MS.ISOTOPES.Cl.iso[0][2], 75.76, 0, 'Cl-35 abundance 75.76 %');
near(MS.ISOTOPES.Cl.iso[1][2], 24.24, 0, 'Cl-37 abundance 24.24 %');
near(MS.ISOTOPES.Cl.iso[0][2] / MS.ISOTOPES.Cl.iso[1][2], 3.125, 0.001, 'Cl-35 : Cl-37 ≈ 3 : 1');
ok(MS.neutrons('Cl', 35) === 18 && MS.neutrons('Cl', 37) === 20, 'Cl-35 has 18 neutrons, Cl-37 has 20');
ok(MS.ISOTOPES.Cl.Z === 17 && MS.ISOTOPES.Br.Z === 35 && MS.ISOTOPES.Cu.Z === 29, 'proton counts name the elements');
near(MS.sectorRadius(36.96590259, 3000, 0.5) / MS.sectorRadius(34.96885268, 3000, 0.5), 1.02816, 0.00002, 'r37/r35 = √(m37/m35)');
near(MS.sectorRadius(1 / (MS.U_KG / 1.67262192369e-27), 1, 1), Math.sqrt(2 * 1.67262192369e-27 / MS.E_C), 1e-12, 'r = √(2mV/q)/B for a proton at 1 V, 1 T');

// ---- 04 molecular sieve (115 molecules) ----
ok(SV.passes('water', '3A') && SV.passes('ammonia', '3A'), '3A: water and ammonia enter');
ok(!SV.passes('carbon-dioxide', '3A') && !SV.passes('methane', '3A') && !SV.passes('benzene', '3A'), '3A: CO2, methane, benzene stay out');
ok(SV.passes('carbon-dioxide', '4A') && !SV.passes('benzene', '4A'), '4A: CO2 enters, benzene does not');
ok(!SV.passes('benzene', '5A') && SV.passes('benzene', '13X'), 'benzene needs 13X');
near(SV.KINETIC.water.d, 2.65, 0, 'water kinetic diameter 2.65 Å (Breck)');
{
  const cage = SV.ltaCage();
  ok(cage.T.length === 48, 'LTA alpha cage: 48 T atoms (truncated cuboctahedron)');
  ok(cage.edges.length === 72, 'LTA alpha cage: 72 T–O–T bridges');
  near(2 * (cage.apothem - SV.O_RADIUS), 4.1, 1e-9, 'eight-ring free opening 4.1 Å (IZA Atlas, LTA)');
  near(cage.edgeT, 2.82, 0.01, 'drawn T–T spacing 2.82 Å (real T–T ≈ 3.1 Å; topology exact, spacing approximate)');
  near(SV.openingWithK(SV.kOffsetFor(3.0)), 3.0, 1e-12, 'K+ in the window narrows it to 3.0 Å (grade 3A)');
  // the K+ is seated in the window's own plane, at its edge, not in front of it
  const ring = cage.T.filter((p) => Math.abs(p[2] - cage.window) < 1e-9);
  ok(ring.length === 8, 'the front window is an eight-ring: 8 T atoms in the plane z = window');
  const planeZ = ring.reduce((a, p) => a + p[2], 0) / ring.length, k = SV.kSite(cage, SV.GRADE_3A);
  near(k[2], planeZ, 1e-6, 'K+ centre lies in the eight-ring plane (within 1e-6 Å)');
  near(Math.hypot(k[0], k[1]), SV.kOffsetFor(SV.GRADE_3A), 1e-12, 'K+ centre sits kOffsetFor(3.0) Å from the ring centre');
  ok(Math.hypot(k[0], k[1]) + SV.K_RADIUS > SV.RING8_FREE / 2, 'K+ reaches into the 4.1 Å opening, so it narrows it');
  ok(Math.hypot(k[0], k[1]) < cage.apothem, 'K+ centre is inside the ring, at its edge');
  for (const [id, inn] of [['water', true], ['ammonia', true], ['carbon-dioxide', false], ['methane', false]])
    ok((SV.KINETIC[id].d < SV.GRADE_3A) === inn, `3A window: ${id} ${inn ? 'enters' : 'bounces off'} (${SV.KINETIC[id].d} Å vs 3.0 Å)`);
}
{
  const geo = readFileSync(join(here, '../demos/04-molecules/geometries.js'), 'utf8') + readFileSync(join(here, '../demos/04-molecules/geometries-promoted.js'), 'utf8');
  for (const id of Object.keys(SV.KINETIC)) ok(geo.includes(`"${id}": {`), `sieve molecule ${id} is a lesson model`);
  const page = readFileSync(join(here, '../applied/04-molecules.js'), 'utf8');
  ok(/kIon\.position\.set\(\.\.\.SV\.kSite\(CAGE, opening\)\)/.test(page), 'the sieve page places the K+ with kSite (in the ring plane)');
}

// ---- 05 breathalyzer (ethanol) ----
near(BR.M_ETHANOL, 46.069, 0.001, 'M(C2H5OH)');
for (const [i, st] of BR.STEPS.entries()) {
  ok(AB.balanced({ left: st.left, right: st.right }), `breath half-reaction ${i + 1} balances atoms`);
  // oxidations put electrons on the right, the reduction on the left
  const okCharge = i < 2 ? st.charge[0] === st.charge[1] - st.electrons : st.charge[0] - st.electrons === st.charge[1];
  ok(okCharge, `breath half-reaction ${i + 1} balances charge`);
}
near(BR.bracGPerL(0.08) * 210, 0.08, 1e-15, '2100:1 — g/210 L breath equals g/100 mL blood');
near(BR.ethanolMoles(0.08, 1), 8.27e-9, 0.01e-9, '1.0 mL breath at 0.080: mol ethanol');
near(BR.charge(0.08, 1, 2) * 1000, 1.596, 0.001, 'charge at 2 e− (to acetaldehyde), mC');
near(BR.charge(0.08, 1, 4) * 1000, 3.191, 0.001, 'charge at 4 e− (to acetic acid), mC');
near(BR.charge(0.16, 1, 4) / BR.charge(0.08, 1, 4), 2, 1e-12, 'charge is proportional to ethanol');
{ const slope = BR.calibrate(0.08, BR.charge(0.08, 1, 4)); near(BR.charge(0.05, 1, 4) / slope, 0.05, 1e-12, 'calibrated reading is linear through zero'); }
near(BR.ethanolMoles(0.08, BR.SAMPLE_ML) * 4 * K.N_A, 1.99e16, 0.01e16, '1.0 mL at 0.080: 1.99 × 10^16 electrons on the wire');
near(BR.pistonStroke(BR.SAMPLE_ML), 19.89, 0.01, 'sample piston: 8 mm bore needs a 19.9 mm stroke for 1.0 mL');
{
  // electron stream follows the current: full at the standard's peak, a trickle in the tail, distance = charge passed
  const Qs = BR.charge(0.08, 1.0, 4), es = (t, q = Qs) => BR.electronStream(t, q, Qs, 1.4, 7);
  near(es(1.4).density, 1, 1e-12, 'electron stream: densest at the current peak (s = τ)');
  ok(es(0.3).density < es(1.4).density && es(9).density < 0.05, `electron stream: rising ${es(0.3).density.toFixed(2)}, tail at 9 s ${es(9).density.toFixed(3)}`);
  const v = (t) => (es(t + 0.01).travel - es(t).travel) / 0.01;
  ok(v(1.4) > 10 * v(8), `electron stream: rushes at the peak (${v(1.4).toFixed(2)}) and trickles in the tail (${v(8).toFixed(3)} wire lengths/s)`);
  near(es(60).travel, 7, 1e-6, 'electron stream: total travel ∝ total charge');
  near(es(60, 2 * Qs).travel, 14, 1e-6, 'electron stream: twice the alcohol, twice the electrons moved');
  ok(es(0).density === 0 && es(2, 0).density === 0, 'electron stream: none before the current starts or with no alcohol');
}
near(Math.PI * 0.4 ** 2 * BR.pistonStroke(1) / 10, 1, 1e-12, 'bore area × stroke = 1.0 cm³');

// ---- 06 salt crystal (bonding) ----
near(SA.M_NACL, 58.44, 0.001, 'M(NaCl)');
near(SA.density(), 2.164, 0.002, 'ρ = 4M/(N_A a³), g/cm³ (measured 2.165)');
near(SA.nearest(), 2.82, 0.0001, 'Na–Cl distance a/2, Å');
near(SA.R_NA + SA.R_CL, SA.nearest(), 0.015, 'Shannon radii sum ≈ a/2');
near(SA.ionsInCube(1e-3), 4.46e19, 0.01e19, 'ions in a 1 mm grain');
near(SA.formationEnthalpy(), -411.2, 0.05, 'Born–Haber sum = ΔHf(NaCl) −411.2 kJ/mol');
ok(SA.ionAt(0, 0, 0) === 'Na' && SA.ionAt(1, 0, 0) === 'Cl' && SA.ionAt(1, 1, 0) === 'Na' && SA.ionAt(-1, 0, 0) === 'Cl', 'rock-salt sites alternate');

// ---- 07 pool pH (acids and bases) ----
near(PO.titrationPH(0.1, 0.025, 0.1, 0.025), 7.0, 1e-9, 'strong acid + strong base at equivalence: pH 7.00');
near(PO.titrationPH(0.1, 0.025, 0.1, 0.0249), 3.70, 0.005, '0.1 mL before equivalence: pH 3.70');
near(PO.titrationPH(0.1, 0.025, 0.1, 0.0251), 10.30, 0.005, '0.1 mL after equivalence: pH 10.30');
near(PO.titrationPH(0.1, 0.025, 0.1, 0), 1.0, 1e-6, '0.100 M HCl: pH 1.00');
// unbuffered water, 7.9 -> 7.5: the acid must also neutralize OH- (7.94e-7 -> 3.16e-7 M); Kw = 1.0e-14
near(PO.unbufferedAcid(7.9, 7.5), 4.97e-7, 0.01e-7, 'no buffer, 7.9 → 7.5: 4.97e-7 mol/L of acid (H3O+ and OH- terms)');
near(PO.unbufferedAcid(7.9, 7.5) * 50000, 0.0249, 0.0002, 'no buffer, 50,000 L: 0.025 mol HCl');
near(PO.unbufferedAcid(7.9, 7.5) * 50000 / PO.MURIATIC_M * 1000, 2.48, 0.03, 'no buffer, 50,000 L: about 2.5 mL of 31.45 % muriatic');
ok(PO.sci(1e-13) === '1.0e-13' && PO.sci(9.99e-14) === '1.0e-13' && PO.sci(3.16e-7) === '3.2e-7', 'concentrations print as 1.0e-13, never 10.0e-14');
near(PO.equivalenceVolume(0.1, 0.025, 0.1), 0.025, 1e-15, 'equivalence volume');
near(PO.hFromPH(7.2) / PO.hFromPH(7.8), 3.981, 0.001, '[H+] at pH 7.2 is 3.98× that at 7.8');
near(PO.pH(1e-7), 7, 1e-12, 'pH = −log[H+]');
near(PO.solvePH(PO.ppmToEq(100), PO.totalCarbonate(7.5, PO.ppmToEq(100))), 7.5, 1e-6, 'carbonate solver round-trips pH 7.5');
near(PO.acidToReach(7.8, 7.4, 100) * 1e4, 1.022, 0.005, 'acid to bring 100 ppm pool from 7.8 to 7.4, ×10⁻⁴ mol/L');
near(PO.titrationPH(0.1, 0.025, 0.1, 0.024), 2.690, 0.001, 'pH 2.69 one millilitre before equivalence');
near(PO.titrationPH(0.1, 0.025, 0.1, 0.026), 11.292, 0.001, 'pH 11.29 one millilitre after equivalence');
near(PO.acidToReach(7.9, 7.5, 100) * 50000 / PO.MURIATIC_M, 0.421, 0.002, 'pool page: 50,000 L from pH 7.9 to 7.5 needs 0.42 L muriatic');
near(PO.MURIATIC_M, 10.0, 0.01, '31.45 % muriatic acid ≈ 10.0 mol/L');

// ---- learner copy: no developer or status text, cards link both ways ----
const banned = [/\bfps\b/i, /webgl/i, /\?safe/i, /\?still/i, /reduced[- ]motion/i, /coming (later|soon)/i, /\bTODO\b/, /\bGPU\b/i, /\bDPR\b/, /swiftshader/i, /device cap/i, /virgil/i, /placeholder/i, /lorem/i];
// Each piece shares its lesson's number and slug: applied/NN-slug.html <-> demos/NN-slug.html.
const PIECES = [
  '01-atoms',
  '02-bonds',
  '03-shape',
  '04-molecules',
  '05-ethanol',
  '06-reactions',
  '07-acids',
];
for (const stem of PIECES) {
  const nn = stem.slice(0, 2);
  const raw = readFileSync(join(here, '../applied', `${stem}.html`), 'utf8');
  const copy = raw.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
  for (const re of banned) ok(!re.test(copy), `${stem}: copy has no ${re}`);
  ok(raw.includes(`href="../demos/${stem}.html"`), `${stem}: links back to demos/${stem}.html`);
  ok(raw.includes(`og/applied-${nn}.png"`) && existsSync(join(here, '../og', `applied-${nn}.png`)), `${stem}: og/applied-${nn}.png exists and is its og:image`);
  ok(raw.includes(`This is lesson ${nn}’s idea`), `${stem}: idea box names lesson ${nn}`);
  ok(existsSync(join(here, '../applied', `${stem}-still.jpg`)), `${stem}: has its card still`);
  const l = readFileSync(join(here, '../demos', `${stem}.html`), 'utf8');
  ok(!l.includes(`href="../applied/${stem}.html"`) && !l.includes('<aside class="applied-callout"'), `demos/${stem}.html: no longer links to the applied page`);
}

// Hub card lives in header.top, which uses pointer-events: none so the header
// does not steal clicks from the table. The callout has to opt back in or the
// mass spectrometer button cannot be clicked.
const hub = readFileSync(join(here, '../index.html'), 'utf8');
ok(!hub.includes('href="applied/01-atoms.html"') && !hub.includes('applied-callout-btn'), 'hub: no longer links to applied/01-atoms.html');
ok(existsSync(join(here, '../applied/01-atoms.html')), 'hub: applied/01-atoms.html exists');
const calloutRule = hub.match(/\.atlas-hub header\.top \.applied-callout\s*\{[^}]+\}/);
ok(calloutRule && /pointer-events:\s*auto/.test(calloutRule[0]), 'hub: See it applied card re-enables pointer events under header.top');
