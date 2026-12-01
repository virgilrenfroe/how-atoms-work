// Airbag inflator stoichiometry for applied/02-airbag.
import { R_GAS, ATM, molarMass } from './constants-core.js';

export const M_NAN3 = molarMass({ Na: 1, N: 3 });  // g/mol
export const M_N2 = molarMass({ N: 2 });
// 2 NaN3 -> 2 Na + 3 N2
export const MAIN = { left: [[2, { Na: 1, N: 3 }]], right: [[2, { Na: 1 }], [3, { N: 2 }]] };
// Sodium cleanup in azide inflators: 10 Na + 2 KNO3 -> K2O + 5 Na2O + N2
export const CLEANUP = {
  left: [[10, { Na: 1 }], [2, { K: 1, N: 1, O: 3 }]],
  right: [[1, { K: 2, O: 1 }], [5, { Na: 2, O: 1 }], [1, { N: 2 }]],
};

export function tally(side) {
  const t = {};
  for (const [k, f] of side) for (const [el, n] of Object.entries(f)) t[el] = (t[el] || 0) + k * n;
  return t;
}
export const balanced = (eq) => {
  const a = tally(eq.left), b = tally(eq.right);
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((k) => a[k] === b[k]);
};

// Ideal gas: n = PV/(RT). V in litres, T in kelvin, P in pascals.
export const molesGas = (litres, kelvin, pascal = ATM) => (pascal * litres / 1000) / (R_GAS * kelvin);
export const litresGas = (moles, kelvin, pascal = ATM) => (moles * R_GAS * kelvin / pascal) * 1000;

// Grams of NaN3 to fill a bag of V litres at T and P, from the main reaction only.
export function azideFor(litres, kelvin, pascal = ATM) {
  const nN2 = molesGas(litres, kelvin, pascal);
  const nAzide = (2 / 3) * nN2;
  return { nN2, nAzide, grams: nAzide * M_NAN3, gramsNa: nAzide * 22.98976928 };
}
// Forward: grams of NaN3 -> moles N2 and litres at T, P.
export function gasFrom(grams, kelvin, pascal = ATM) {
  const nAzide = grams / M_NAN3;
  const nN2 = 1.5 * nAzide;
  return { nAzide, nN2, litres: litresGas(nN2, kelvin, pascal) };
}

export const FT3_L = 28.316846592;   // litres per cubic foot, exact
export const DRIVER_BAG_L = 2.5 * FT3_L; // 2.5 ft³ driver bag (Car and Driver, 2011)
export const FILL_MS = 30;           // sensor signal to full bag (Scientific American, 2001; NHTSA: < 50 ms)

// Illustrative S-shaped fill: smoothstep from trigger to trigger + FILL_MS. The end volume is exact.
export function fillFraction(msSinceTrigger) {
  const u = Math.min(1, Math.max(0, msSinceTrigger / FILL_MS));
  return u * u * (3 - 2 * u);
}
