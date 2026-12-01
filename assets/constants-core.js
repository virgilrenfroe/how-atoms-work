// Physical constants and atomic weights used by every applied page and its checks.
// CODATA 2018 exact SI values (NIST, physics.nist.gov/cuu/Constants) and
// IUPAC/CIAAW 2021 abridged standard atomic weights (ciaaw.org).
export const C_LIGHT = 299792458;            // m/s, exact
export const R_GAS = 8.314462618;            // J/(mol·K), exact (NA·k)
export const FARADAY = 96485.33212;          // C/mol, exact (NA·e)
export const N_A = 6.02214076e23;            // 1/mol, exact
export const ATM = 101325;                   // Pa, exact
export const DEBYE = 3.33564e-30;            // C·m per debye

export const AW = {
  H: 1.008, Li: 6.94, C: 12.011, N: 14.007, O: 15.999, Na: 22.98976928,
  Cl: 35.45, K: 39.098, Si: 28.085, Co: 58.933194, Br: 79.904, Cu: 63.546,
};

export function molarMass(formula) {
  // formula as { El: count }
  return Object.entries(formula).reduce((s, [el, n]) => {
    if (!(el in AW)) throw new Error(`no atomic weight for ${el}`);
    return s + AW[el] * n;
  }, 0);
}
