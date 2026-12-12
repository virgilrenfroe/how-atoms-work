// Inside the Atom · data for the extra atom views (probability cloud, phase & lattice,
// magnetism, family material sample). Pure data and math: no three.js, so node:test can import it.
//
// Sources:
// - Melting and boiling points (kelvin, 1 atm): CRC Handbook of Chemistry and Physics, 97th ed.,
//   section 4 (as tabulated on PubChem's periodic table). Only well-measured elements are listed;
//   the rest show a relative slider with no number.
// - Room-temperature crystal structures: Kittel, Introduction to Solid State Physics, 8th ed., table 1.3.
// - Magnetic class at room temperature: CRC Handbook, "Magnetic susceptibility of the elements".
// - Orbital shapes: real spherical harmonics, l = 0..3 (s, p, d, f).

export const MODES = Object.freeze(['bohr', 'cloud', 'phase', 'magnet']);
export const MODE_LABEL = Object.freeze({
  bohr: 'Bohr rings',
  cloud: 'Probability cloud',
  phase: 'Phase & lattice',
  magnet: 'Magnetism',
});

/* ---------- phase data ---------- */
// [melt K, boil K]. null melt = does not freeze at 1 atm (helium). Sublimers list the sublimation point as boil.
export const PHASE_POINTS = Object.freeze({
  H: [13.99, 20.27], He: [null, 4.22], Li: [453.65, 1615], Be: [1560, 2742], B: [2349, 4200],
  C: [null, 3915], N: [63.15, 77.36], O: [54.36, 90.2], F: [53.53, 85.03], Ne: [24.56, 27.07],
  Na: [370.87, 1156], Mg: [923, 1363], Al: [933.47, 2792], Si: [1687, 3538], P: [317.3, 553.7],
  S: [388.36, 717.87], Cl: [171.6, 239.11], Ar: [83.8, 87.3], K: [336.53, 1032], Ca: [1115, 1757],
  Ti: [1941, 3560], V: [2183, 3680], Cr: [2180, 2944], Mn: [1519, 2334], Fe: [1811, 3134],
  Co: [1768, 3200], Ni: [1728, 3186], Cu: [1357.77, 2835], Zn: [692.68, 1180], Ga: [302.91, 2477],
  Ge: [1211.4, 3106], As: [null, 887], Se: [494, 958], Br: [265.8, 332], Kr: [115.79, 119.93],
  Rb: [312.46, 961], Sr: [1050, 1655], Zr: [2128, 4682], Nb: [2750, 5017], Mo: [2896, 4912],
  Ag: [1234.93, 2435], Cd: [594.22, 1040], In: [429.75, 2345], Sn: [505.08, 2875], Sb: [903.78, 1860],
  I: [386.85, 457.4], Xe: [161.4, 165.03], Cs: [301.59, 944], Ba: [1000, 2170], W: [3695, 5828],
  Pt: [2041.4, 4098], Au: [1337.33, 3129], Hg: [234.32, 629.88], Pb: [600.61, 2022], Bi: [544.7, 1837],
  Rn: [202, 211.3], U: [1405.3, 4404], Pu: [912.5, 3505],
});

const BCC = ['Li', 'Na', 'K', 'Rb', 'Cs', 'Ba', 'V', 'Cr', 'Fe', 'Nb', 'Mo', 'Ta', 'W', 'Eu'];
const FCC = ['Al', 'Ca', 'Sr', 'Ni', 'Cu', 'Rh', 'Pd', 'Ag', 'Ir', 'Pt', 'Au', 'Pb', 'Ce', 'Yb', 'Ac', 'Th',
  'Ne', 'Ar', 'Kr', 'Xe', 'Rn'];
const HCP = ['Be', 'Mg', 'Sc', 'Ti', 'Co', 'Zn', 'Y', 'Zr', 'Tc', 'Ru', 'Cd', 'Hf', 'Re', 'Os', 'Tl',
  'Gd', 'Tb', 'Dy', 'Ho', 'Er', 'Tm', 'Lu', 'He'];
const DIAMOND = ['C', 'Si', 'Ge'];
const MOLECULAR = ['H', 'N', 'O', 'F', 'Cl', 'Br', 'I'];
const SIMPLE = ['Po'];

export const LATTICE_LABEL = Object.freeze({
  bcc: 'body-centered cubic',
  fcc: 'face-centered cubic (close packed)',
  hcp: 'hexagonal close packed',
  diamond: 'diamond cubic (each atom bonds to four)',
  molecular: 'molecular crystal (pairs of atoms)',
  sc: 'simple cubic',
  approx: 'close packed (simplified: the real solid is more complex)',
});

export function latticeFor(el) {
  const s = el.symbol;
  if (BCC.includes(s)) return 'bcc';
  if (FCC.includes(s)) return 'fcc';
  if (HCP.includes(s)) return 'hcp';
  if (DIAMOND.includes(s)) return 'diamond';
  if (MOLECULAR.includes(s)) return 'molecular';
  if (SIMPLE.includes(s)) return 'sc';
  return 'approx';
}

// Lattice sites (unit spacing ~1) inside a cube of n cells, centered on the origin.
export function latticeSites(kind, n) {
  const basis = {
    sc: [[0, 0, 0]],
    bcc: [[0, 0, 0], [0.5, 0.5, 0.5]],
    fcc: [[0, 0, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5]],
    approx: [[0, 0, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5]],
    diamond: [[0, 0, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5],
      [0.25, 0.25, 0.25], [0.75, 0.75, 0.25], [0.75, 0.25, 0.75], [0.25, 0.75, 0.75]],
    molecular: [[0, 0, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5]],
  };
  const out = [];
  if (kind === 'hcp') {
    // ABAB stacking of triangular layers, a = 1, c/a = 1.633.
    const layers = Math.max(2, n + 1);
    const c2 = 0.8165;
    for (let k = 0; k < layers; k++) {
      const off = k % 2 ? [0.5, 0.2887] : [0, 0];
      for (let i = 0; i < n + 1; i++) for (let j = 0; j < n + 1; j++) {
        out.push([i + j * 0.5 + off[0] - (n * 0.75), k * c2 - (layers - 1) * c2 / 2, j * 0.866 + off[1] - n * 0.433]);
      }
    }
    return out;
  }
  const b = basis[kind] || basis.fcc;
  const half = n / 2;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
    for (const p of b) out.push([i + p[0] - half + 0.25, j + p[1] - half + 0.25, k + p[2] - half + 0.25]);
  }
  return out;
}

// Map a slider value 0..1 to a temperature and a phase. Elements without listed points use a
// relative scale (solid below 0.4, liquid to 0.7, gas above).
export function phaseAt(el, u) {
  const pts = PHASE_POINTS[el.symbol];
  const v = Math.min(1, Math.max(0, u));
  if (!pts) {
    const phase = v < 0.4 ? 'solid' : v < 0.7 ? 'liquid' : 'gas';
    return { kelvin: null, phase, melt: null, boil: null, order: 1 - smooth(0.32, 0.48, v), spread: smooth(0.62, 0.78, v), heat: v };
  }
  const [melt, boil] = pts;
  const top = boil * 1.25;
  const kelvin = v * top;
  let phase = 'solid';
  if (melt == null) phase = kelvin < boil ? (el.symbol === 'He' ? 'liquid' : 'solid') : 'gas';
  else phase = kelvin < melt ? 'solid' : kelvin < boil ? 'liquid' : 'gas';
  const m = melt == null ? (el.symbol === 'He' ? -1 : boil) : melt;
  const band = Math.max(top * 0.04, 1);
  const order = el.symbol === 'He' ? 0 : 1 - smooth(m - band, m + band, kelvin);
  const spread = smooth(boil - band, boil + band, kelvin);
  return { kelvin, phase, melt, boil, order, spread, heat: v };
}

// Crystallization starts at a seed and grows outward: each site gets a threshold from its distance
// to the center (0 near the seed, 1 at the far edge) plus a little noise.
export function nucleationThresholds(sites, rnd) {
  let maxD = 0;
  const d = sites.map((p) => { const v = Math.hypot(p[0], p[1] * 1.1, p[2]); maxD = Math.max(maxD, v); return v; });
  return d.map((v) => Math.min(0.95, Math.max(0.03, 0.06 + 0.82 * (v / (maxD || 1)) + (rnd() - 0.5) * 0.08)));
}

export function smooth(a, b, x) {
  if (b <= a) return x >= b ? 1 : 0;
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/* ---------- magnetism ---------- */
const FERRO = ['Fe', 'Co', 'Ni', 'Gd'];
const ANTIFERRO = ['Cr', 'Mn'];
const DIA = ['H', 'He', 'Be', 'C', 'N', 'P', 'S', 'Cl', 'Ne', 'Si', 'Ar', 'Cu', 'Zn', 'Ga', 'Ge', 'Se', 'Br',
  'Kr', 'Ag', 'Cd', 'In', 'Sb', 'Te', 'I', 'Xe', 'Au', 'Hg', 'Pb', 'Bi', 'Rn', 'F', 'B', 'As', 'Tl'];
const PARA = ['O', 'Li', 'Na', 'K', 'Rb', 'Cs', 'Mg', 'Al', 'Ca', 'Sr', 'Ba', 'Ti', 'V', 'Pt', 'Pd', 'W', 'Mo',
  'U', 'Pu', 'Sn', 'Zr', 'Nb', 'Ta', 'Rh', 'Ir', 'Os', 'Ru', 'Re', 'Hf', 'Sc', 'Y', 'Th'];

export const MAGNET_LABEL = Object.freeze({
  ferro: 'Ferromagnetic',
  antiferro: 'Antiferromagnetic',
  para: 'Paramagnetic',
  dia: 'Diamagnetic',
  unknown: 'Not measured',
});

export const MAGNET_TEXT = Object.freeze({
  ferro: 'Unpaired electron spins line up in patches called domains. A field swings the domains into line, and many stay lined up after the field is gone. That is a permanent magnet.',
  antiferro: 'Neighboring spins point opposite ways, so they cancel. The metal barely reacts to a magnet.',
  para: 'Unpaired spins turn toward the field, but heat keeps knocking them loose. The pull is weak and stops when the field is gone.',
  dia: 'All electrons are paired. A field makes the electrons push back a little, so the sample is gently repelled.',
  unknown: 'Too few atoms of this element have ever been made to measure. The filings show the outside field only.',
});

export function magnetClass(el) {
  const s = el.symbol;
  if (FERRO.includes(s)) return 'ferro';
  if (ANTIFERRO.includes(s)) return 'antiferro';
  if (DIA.includes(s)) return 'dia';
  if (PARA.includes(s)) return 'para';
  if (el.z > 100) return 'unknown';
  if (el.category === 'noble' || el.category === 'halogen') return 'dia';
  return 'para';
}

// Induced dipole strength of the sample per unit outside field (display scale, not SI).
// Ferromagnets also keep a remanent moment when the field is off.
export function sampleMoment(kind, field, polarity) {
  const f = Math.max(0, Math.min(1, field));
  const s = polarity < 0 ? -1 : 1;
  if (kind === 'ferro') return s * (0.35 + 0.65 * Math.tanh(4 * f)) * 1.0;
  if (kind === 'para') return s * 0.22 * f;
  if (kind === 'dia') return -s * 0.12 * f;
  return 0;
}

// Total field in the plane at (x, y) from a uniform outside field along +x and a point dipole at the origin.
export function fieldAt(x, y, field, polarity, moment) {
  const s = polarity < 0 ? -1 : 1;
  const r2 = x * x + y * y + 0.04;
  const r = Math.sqrt(r2);
  const rx = x / r, ry = y / r;
  const r3 = r2 * r;
  const mDotR = moment * rx;
  const bx = s * field * 0.6 + (3 * mDotR * rx - moment) / r3 * 0.35;
  const by = (3 * mDotR * ry) / r3 * 0.35;
  return [bx, by];
}

/* ---------- probability cloud ---------- */
export const L_COLOR = Object.freeze({ s: 0x9af6ea, p: 0xc8ff3d, d: 0xffb36b, f: 0xc79bff });

// Real spherical harmonics (unnormalized). Squared value is the angular probability.
const Y = {
  0: [() => 1],
  1: [(x, y, z) => x, (x, y, z) => y, (x, y, z) => z],
  2: [
    (x, y) => x * y, (x, y, z) => y * z, (x, y, z) => 3 * z * z - 1, (x, y, z) => x * z, (x, y) => x * x - y * y,
  ],
  3: [
    (x, y) => y * (3 * x * x - y * y), (x, y, z) => x * y * z, (x, y, z) => y * (5 * z * z - 1),
    (x, y, z) => z * (5 * z * z - 3), (x, y, z) => x * (5 * z * z - 1), (x, y, z) => z * (x * x - y * y),
    (x, y) => x * (x * x - 3 * y * y),
  ],
};
export function angular(l, m, x, y, z) { return Y[l][m](x, y, z); }
const MAXABS = {};
function maxAbs(l, m) {
  const k = l + ':' + m;
  if (MAXABS[k]) return MAXABS[k];
  let best = 0;
  const n = 4000;
  for (let i = 0; i < n; i++) {
    const zz = 1 - (2 * (i + 0.5)) / n;
    const rr = Math.sqrt(1 - zz * zz);
    const ph = i * 2.399963229728653;
    best = Math.max(best, Math.abs(angular(l, m, Math.cos(ph) * rr, Math.sin(ph) * rr, zz)));
  }
  return (MAXABS[k] = best || 1);
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// subshells: [[n, l, electrons], ...] in filling order. shellRadius(n) gives the drawn Bohr radius.
// Returns { points: Float32Array xyz, l, n, core (1 = inner shell), orbit (index into outer, 255 = core), outer, orbitals }.
// Inner (core) electrons fill closed subshells, and a closed subshell is spherical, so they are
// drawn as thin faint shells. Outer and partly filled subshells keep their lobes: direction is
// sampled from |Y_lm|^2 by rejection, and distance follows the lobe. Distances are squeezed to
// the Bohr radii so every shell fits.
export function cloudPlan(subshells) {
  const maxN = subshells.reduce((m, s) => Math.max(m, s[0]), 0);
  const cap = (l) => 2 * (2 * l + 1);
  return subshells.map(([n, l, e]) => ({ n, l, e, valence: n === maxN || e < cap(l) }));
}
export function sampleCloud(subshells, shellRadius, budget, seed = 7) {
  const rnd = mulberry32(seed);
  const plan = cloudPlan(subshells);
  const orbitals = [];
  for (const sh of plan) {
    const { n, l, e } = sh;
    if (!sh.valence) { orbitals.push({ n, l, m: 0, occ: e, core: true }); continue; }
    const slots = Math.min(2 * l + 1, e); // Hund: one electron per orbital first
    for (let m = 0; m < slots; m++) {
      const occ = slots === 2 * l + 1 ? Math.floor(e / (2 * l + 1)) + (m < e % (2 * l + 1) ? 1 : 0) : 1;
      orbitals.push({ n, l, m: slots === 2 * l + 1 ? m : spreadM(l, m, slots), occ: Math.max(1, occ), core: false });
    }
  }
  const coreE = orbitals.filter((o) => o.core).reduce((s, o) => s + o.occ, 0);
  const valOrb = orbitals.filter((o) => !o.core);
  const valW = valOrb.reduce((s, o) => s + o.occ * (1 + o.l * 0.25), 0) || 1;
  const coreBudget = coreE ? budget * 0.3 : 0;
  const valBudget = budget - coreBudget;
  const pts = [], ls = [], ns = [], cs = [], os = [];
  // core: one thin shell per n
  const coreByN = new Map();
  for (const o of orbitals) if (o.core) {
    const c = coreByN.get(o.n) || { e: 0, l: 0 };
    c.e += o.occ; c.l = Math.max(c.l, o.l);
    coreByN.set(o.n, c);
  }
  for (const [n, c] of coreByN) {
    const count = Math.max(40, Math.round(coreBudget * c.e / Math.max(1, coreE)));
    const R = shellRadius(n);
    for (let i = 0; i < count; i++) {
      const z = 2 * rnd() - 1, ph = rnd() * Math.PI * 2, rr = Math.sqrt(1 - z * z);
      const r = R * (1 + (rnd() - 0.5) * 0.05);
      pts.push(Math.cos(ph) * rr * r, z * r, Math.sin(ph) * rr * r);
      ls.push(c.l); ns.push(n); cs.push(1); os.push(255);
    }
  }
  for (let vi = 0; vi < valOrb.length; vi++) {
    const o = valOrb[vi];
    const count = Math.max(30, Math.round((valBudget * o.occ * (1 + o.l * 0.25)) / valW));
    const R = shellRadius(o.n);
    const mx = maxAbs(o.l, o.m);
    let made = 0, guard = 0;
    while (made < count && guard < count * 80) {
      guard++;
      const z = 2 * rnd() - 1;
      const ph = rnd() * Math.PI * 2;
      const rr = Math.sqrt(1 - z * z);
      const x = Math.cos(ph) * rr, y = Math.sin(ph) * rr;
      const a = angular(o.l, o.m, x, y, z) / mx;
      if (rnd() > a * a) continue;
      let r;
      if (o.l === 0) r = R * (1 + (rnd() + rnd() - 1) * 0.07);
      else r = R * (0.1 + 0.95 * Math.pow(Math.abs(a), 1.4) * Math.sqrt(rnd() * 0.7 + 0.3));
      pts.push(x * r, z * r, y * r); // y-up in three.js
      ls.push(o.l); ns.push(o.n); cs.push(0); os.push(vi);
      made++;
    }
  }
  return { points: Float32Array.from(pts), l: Uint8Array.from(ls), n: Uint8Array.from(ns), core: Uint8Array.from(cs), orbit: Uint8Array.from(os), outer: valOrb, orbitals };
}
// Plain names for the real orbitals, in the same m order as Y above.
export const ORBITAL_NAME = Object.freeze({
  0: ['s'],
  1: ['px', 'py', 'pz'],
  2: ['dxy', 'dyz', 'dz²', 'dxz', 'dx²−y²'],
  3: ['fy(3x²−y²)', 'fxyz', 'fyz²', 'fz³', 'fxz²', 'fz(x²−y²)', 'fx(x²−3y²)'],
});
function spreadM(l, i, slots) {
  // Partly filled subshell: pick orbitals spread through the set, starting with the z-axis one for p.
  const order = { 1: [2, 0, 1], 2: [2, 4, 0, 1, 3], 3: [3, 6, 0, 1, 5, 2, 4] }[l] || [0];
  return order[i % order.length];
}

/* ---------- family material sample ---------- */
// Display finishes for the material sample (three.js MeshPhysicalMaterial values).
export const FAMILY_FINISH = Object.freeze({
  alkali: { label: 'Alkali metal', shape: 'slab', color: 0xc9ccd2, metalness: 1, roughness: 0.34, clearcoat: 0.1, sheen: 0.4, sheenColor: 0xe8d9b0,
    text: 'Soft and silvery when freshly cut. A knife goes through it like cold butter, and the shine dulls in seconds as air reacts with the surface.' },
  'alkaline-earth': { label: 'Alkaline earth metal', shape: 'slab', color: 0xdcdcd4, metalness: 0.9, roughness: 0.42, clearcoat: 0.25,
    text: 'A satin gray-white metal. Harder than the alkali metals, and it holds a dull shine because a thin oxide skin forms on top.' },
  transition: { label: 'Transition metal', shape: 'slab', color: 0xb4b8be, metalness: 1, roughness: 0.28, clearcoat: 0.35, anisotropy: 0.7,
    text: 'Dense, hard and bright. Free-moving outer electrons reflect light, so polished transition metals look like mirrors. Brushing leaves fine streaks in the shine.' },
  'post-transition': { label: 'Post-transition metal', shape: 'slab', color: 0xa9adb3, metalness: 0.85, roughness: 0.5, clearcoat: 0.1,
    text: 'Softer, duller metals that melt at lower heat. Many can be bent or scratched by hand tools.' },
  metalloid: { label: 'Metalloid', shape: 'crystal', color: 0x7f8794, metalness: 0.65, roughness: 0.22, clearcoat: 0.6, iridescence: 0.35,
    text: 'Shiny like a metal but brittle like glass. It breaks into sharp faces instead of bending. This in-between behavior is why silicon makes good computer chips.' },
  nonmetal: { label: 'Reactive nonmetal', shape: 'powder', color: 0x30343c, metalness: 0, roughness: 0.92, clearcoat: 0,
    text: 'No metal shine. As solids these are dull and crumbly. Several are gases you cannot see at room temperature.' },
  halogen: { label: 'Halogen', shape: 'vial', color: 0xc8d86a, metalness: 0, roughness: 0.1, transmission: 0.9, clearcoat: 1,
    text: 'Colored, sharp-smelling and very reactive. Shown sealed in glass, because these elements attack metal and skin.' },
  noble: { label: 'Noble gas', shape: 'tube', color: 0xff6a3d, metalness: 0, roughness: 0.05, transmission: 1, clearcoat: 1, glow: 1,
    text: 'An invisible gas that does not react. Run electricity through a sealed tube of it and it glows its own color.' },
  lanthanide: { label: 'Lanthanide', shape: 'slab', color: 0x9da0a6, metalness: 1, roughness: 0.36, clearcoat: 0.3, iridescence: 0.55,
    text: 'Silvery metals that tarnish with a thin oxide film. The film can shimmer with faint rainbow colors.' },
  actinide: { label: 'Actinide', shape: 'slab', color: 0x8c8e90, metalness: 1, roughness: 0.4, clearcoat: 0.2, iridescence: 0.4,
    text: 'Heavy, dark silvery metals, all radioactive. Most are made in reactors or labs, and only in small amounts.' },
});

// A few elements with a famous look of their own.
export const ELEMENT_FINISH = Object.freeze({
  Au: { color: 0xf2c25a, roughness: 0.22, note: 'Gold is yellow because its electrons soak up some blue light.' },
  Cu: { color: 0xe08a5b, roughness: 0.26, note: 'Copper is the other colored metal: it absorbs some blue and green light.' },
  Hg: { color: 0xd6d9de, roughness: 0.04, shape: 'drop', note: 'Mercury is a liquid metal at room temperature.' },
  Bi: { iridescence: 1, color: 0xb6a7c4, note: 'Bismuth crystals grow in steps, and a thin oxide layer makes the rainbow sheen.' },
  C: { shape: 'crystal', color: 0x26282c, metalness: 0.2, roughness: 0.3, note: 'Graphite shown here. Diamond is the same atoms in a different packing.' },
  S: { shape: 'powder', color: 0xe8d64a, note: 'Sulfur is a pale yellow solid.' },
  P: { shape: 'powder', color: 0xc8463a, note: 'Red phosphorus shown, the safer form used on match boxes.' },
  Se: { shape: 'powder', color: 0x5a5e66, metalness: 0.4, note: 'Gray selenium.' },
  Br: { color: 0x9a3418, note: 'Bromine is a red-brown liquid that gives off red-brown vapor.' },
  I: { color: 0x5a2a7a, note: 'Iodine solid gives off a violet vapor.' },
  Cl: { color: 0xc6d65a, note: 'Chlorine is a yellow-green gas.' },
  F: { color: 0xe8e2a0, note: 'Fluorine is a very pale yellow gas.' },
  He: { color: 0xffc7a0, note: 'Helium glows peach-pink in a discharge tube.' },
  Ne: { color: 0xff5a2a, note: 'Neon glows red-orange: the color of classic neon signs.' },
  Ar: { color: 0xb07cff, note: 'Argon glows violet.' },
  Kr: { color: 0xe6e6ff, note: 'Krypton glows a pale white-lavender.' },
  Xe: { color: 0x7fa8ff, note: 'Xenon glows blue.' },
  Rn: { color: 0xff6a8a, note: 'Radon is radioactive; a tube of it is not something anyone handles.' },
  Og: { color: 0x8a8aa0, note: 'Only a few atoms of oganesson have ever been made. Its look is unknown.' },
  Si: { color: 0x6f7a8c, note: 'Silicon is blue-gray and shiny, and it shatters when struck.' },
  Fe: { color: 0x9a9ea4, roughness: 0.32, note: 'Freshly polished iron is a gray mirror. Left out in damp air, it rusts orange.' },
});

export function finishFor(el) {
  const fam = FAMILY_FINISH[el.category] || FAMILY_FINISH.transition;
  const own = ELEMENT_FINISH[el.symbol] || {};
  return { ...fam, ...own, family: el.category };
}
