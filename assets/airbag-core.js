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

// ---- the slow-motion cockpit replay ----
export const IGNITE_MS = 2;          // sensor trip at 0 ms, squib fires the propellant at about 2 ms
export const SLOWMO = 250;           // replay speed: 1 ms of crash plays over 0.25 s
export const BAG_DEPTH = 0.55;       // the bag is an oblate ellipsoid, depth 0.55 × its radius
// Bag fill measured from the sensor trip: empty until ignition, full at FILL_MS.
export function bagFill(msSinceSensor) {
  const u = Math.min(1, Math.max(0, (msSinceSensor - IGNITE_MS) / (FILL_MS - IGNITE_MS)));
  return u * u * (3 - 2 * u);
}
// Semi-axes (cm) of the bag ellipsoid that holds `litres`: V = 4/3 π a·a·(depth·a).
export function bagAxes(litres) {
  const a = Math.cbrt((litres * 1000) / ((4 / 3) * Math.PI * BAG_DEPTH));
  return { radius: a, depth: BAG_DEPTH * a };
}
// Volume (cm³) of a latitude-longitude mesh of that ellipsoid, as drawn: sum of signed tetrahedra.
export function ellipsoidMeshVolume(a, b, c, wSeg = 48, hSeg = 32) {
  const P = (i, j) => {
    const th = (j / hSeg) * Math.PI, ph = (i / wSeg) * 2 * Math.PI;
    return [a * Math.sin(th) * Math.cos(ph), b * Math.cos(th), c * Math.sin(th) * Math.sin(ph)];
  };
  const tet = (p, q, r) => (p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6;
  let v = 0;
  for (let j = 0; j < hSeg; j += 1) for (let i = 0; i < wSeg; i += 1) {
    const p00 = P(i, j), p10 = P(i + 1, j), p01 = P(i, j + 1), p11 = P(i + 1, j + 1);
    v += tet(p00, p01, p10) + tet(p10, p01, p11);
  }
  return Math.abs(v);
}
// Occupant travel relative to the car (m) under a half-sine pulse of duration T (s) and Δv (m/s),
// t seconds after the pulse starts, with no restraint: x = A T/π (t − T/π sin(πt/T)), A = πΔv/(2T).
export function freeTravel(t, dv, T) {
  const tt = Math.min(t, T), A = (Math.PI * dv) / (2 * T);
  const x = (A * T / Math.PI) * (tt - (T / Math.PI) * Math.sin((Math.PI * tt) / T));
  return t <= T ? x : x + dv * (t - T);
}
