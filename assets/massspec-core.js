// Mass spectrometer math for applied/03-mass-spec. Isotope masses (u) and
// abundances (atom %) from NIST "Atomic Weights and Isotopic Compositions".
export const U_KG = 1.66053906660e-27;     // kg per u (CODATA 2018)
export const E_C = 1.602176634e-19;        // C, exact

export const ISOTOPES = {
  B:  { Z: 5,  name: 'Boron',     iso: [[10, 10.0129369, 19.9], [11, 11.0093052, 80.1]], standard: 10.81 },
  C:  { Z: 6,  name: 'Carbon',    iso: [[12, 12.0, 98.93], [13, 13.00335484, 1.07]], standard: 12.011 },
  Ne: { Z: 10, name: 'Neon',      iso: [[20, 19.9924401754, 90.48], [21, 20.99384668, 0.27], [22, 21.991385114, 9.25]], standard: 20.180 },
  Mg: { Z: 12, name: 'Magnesium', iso: [[24, 23.9850417, 78.99], [25, 24.98583692, 10.0], [26, 25.98259293, 11.01]], standard: 24.305 },
  Cl: { Z: 17, name: 'Chlorine',  iso: [[35, 34.96885268, 75.76], [37, 36.96590259, 24.24]], standard: 35.45 },
  Cu: { Z: 29, name: 'Copper',    iso: [[63, 62.9295975, 69.15], [65, 64.9277895, 30.85]], standard: 63.546 },
  Br: { Z: 35, name: 'Bromine',   iso: [[79, 78.9183371, 50.69], [81, 80.9162906, 49.31]], standard: 79.904 },
};
export const neutrons = (el, A) => A - ISOTOPES[el].Z;
export const averageMass = (el) => ISOTOPES[el].iso.reduce((s, [, m, p]) => s + (m * p) / 100, 0);
export const abundanceSum = (el) => ISOTOPES[el].iso.reduce((s, [, , p]) => s + p, 0);
// Magnetic sector: an ion of mass m (u), charge q (e), accelerated through V volts, in field B tesla,
// moves on a circle of radius r = sqrt(2 m V / q) / B.
export const sectorRadius = (mU, V, B, q = 1) => Math.sqrt((2 * mU * U_KG * V) / (q * E_C)) / B;
// Expected ion counts for N ions of one element, split by abundance.
export const expectedCounts = (el, N) => ISOTOPES[el].iso.map(([A, m, p]) => ({ A, m, count: (N * p) / 100 }));
