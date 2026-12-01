// Molecular-sieve (zeolite) math for applied/04-molecular-sieve.
// Kinetic diameters in Å from D. W. Breck, Zeolite Molecular Sieves (Wiley, 1974), Table 8.14.
// Molecule ids match molecules/geometries.js, so the page draws the lesson's own 3D models.
export const KINETIC = {
  water: { d: 2.65, label: 'Water', formula: 'H₂O' },
  ammonia: { d: 2.6, label: 'Ammonia', formula: 'NH₃' },
  'carbon-dioxide': { d: 3.3, label: 'Carbon dioxide', formula: 'CO₂' },
  'carbon-monoxide': { d: 3.76, label: 'Carbon monoxide', formula: 'CO' },
  methane: { d: 3.8, label: 'Methane', formula: 'CH₄' },
  benzene: { d: 5.85, label: 'Benzene', formula: 'C₆H₆' },
};
// Nominal pore openings of the common zeolite grades, Å.
export const SIEVES = { '3A': 3.0, '4A': 4.0, '5A': 5.0, '13X': 8.0 };
export const passes = (mol, grade) => KINETIC[mol].d < SIEVES[grade];

// ---- LTA (zeolite A) alpha-cage, from the framework topology ----
// The alpha cage is a truncated cuboctahedron: T atoms (Si, Al) at its 48 vertices, one bridging O on
// each of its 72 edges; faces are 12 four-rings, 8 six-rings and 6 eight-rings (IZA Atlas, LTA).
export const O_RADIUS = 1.35;          // Å, framework oxygen
export const K_RADIUS = 1.38;          // Å, K+ (Shannon, 6-coordinate)
export const RING8_FREE = 4.1;         // Å, free diameter of the LTA 8-ring (IZA Atlas of Zeolite Framework Types)
export const GRADE_3A = 3.0;           // Å, effective opening with K+ in the window
export function ltaCage() {
  const a = 1, b = 1 + Math.SQRT2, c = 1 + 2 * Math.SQRT2;
  const base = [];
  for (const [x, y, z] of [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]])
    for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) base.push([sx * x, sy * y, sz * z]);
  // scale so the eight-ring's oxygens leave a 4.1 Å free opening: apothem (1 + √2) · k − O radius = 2.05 Å
  const k = (RING8_FREE / 2 + O_RADIUS) / (1 + Math.SQRT2);
  const T = base.map((p) => p.map((v) => v * k));
  const edges = [];
  for (let i = 0; i < T.length; i += 1) for (let j = i + 1; j < T.length; j += 1) {
    const d = Math.hypot(T[i][0] - T[j][0], T[i][1] - T[j][1], T[i][2] - T[j][2]);
    if (Math.abs(d - 2 * k) < 1e-6) edges.push([i, j]);
  }
  return { T, edges, edgeT: 2 * k, window: (1 + 2 * Math.SQRT2) * k, apothem: (1 + Math.SQRT2) * k };
}
// Largest sphere that fits the 8-ring opening when K+ sits in the window plane `offset` Å from its centre.
export const openingWithK = (offset) => (RING8_FREE / 2) + (offset - K_RADIUS);
// K+ offset that narrows the window to the 3A opening.
export const kOffsetFor = (opening) => opening - RING8_FREE / 2 + K_RADIUS;
// Where the K+ sits: in the plane of the window's eight T atoms, `kOffsetFor(opening)` Å up from the ring's centre,
// so it narrows the opening by itself rather than hanging in front of it.
export const kSite = (cage, opening) => [0, kOffsetFor(opening), cage.window];
