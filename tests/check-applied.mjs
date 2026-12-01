// Known-answer checks for the "See it applied" pages. A wrong formula or number
// exits 1 so the Docker/Railway build refuses to ship. Sources: docs/applied-sources.md.
//
//   node tests/check-applied.mjs
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as K from '../assets/constants-core.js';
import * as MW from '../assets/microwave-core.js';
import * as AB from '../assets/airbag-core.js';

const here = dirname(fileURLToPath(import.meta.url));
let fail = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) fail += 1; };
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

// ---- learner copy: no developer or status text, cards link both ways ----
const banned = [/webgl/i, /\?safe/i, /\?still/i, /reduced[- ]motion/i, /coming (later|soon)/i, /\bTODO\b/, /\bGPU\b/i, /\bDPR\b/, /swiftshader/i, /device cap/i, /virgil/i, /placeholder/i, /lorem/i];
const PAGES = [
  ['01-microwave.html', '../demos/shape/', 'demos/shape/index.html', '../../applied/01-microwave.html'],
  ['02-airbag.html', '../demos/reactions/', 'demos/reactions/index.html', '../../applied/02-airbag.html'],
];
for (const [file, back, lesson, link] of PAGES) {
  const raw = readFileSync(join(here, '../applied', file), 'utf8');
  const copy = raw.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
  for (const re of banned) ok(!re.test(copy), `${file}: copy has no ${re}`);
  ok(raw.includes(`href="${back}"`), `${file}: links back to its lesson`);
  ok(/og:image" content="https:\/\/seethesystems\.com\/how-atoms-work\/og\/applied-\d\d\.png"/.test(raw), `${file}: has an og:image`);
  const l = readFileSync(join(here, '..', lesson), 'utf8');
  ok(l.includes(`href="${link}"`) && l.includes('applied-callout'), `${lesson}: has the See it applied card`);
}

if (fail) { console.error(`\n${fail} applied check(s) failed`); process.exit(1); }
console.log('\nall applied checks passed');
