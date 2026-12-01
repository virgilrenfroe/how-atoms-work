// pH and titration math for applied/07-pool-ph. Kw = 1.0e-14 at 25 °C.
export const KW = 1.0e-14;
export const PKA1 = 6.35, PKA2 = 10.33;          // carbonic acid, 25 °C
export const pH = (h) => -Math.log10(h);
export const hFromPH = (p) => 10 ** -p;

// Strong acid (Ca mol/L, Va L) titrated with strong base (Cb mol/L, Vb L).
// Charge balance: [H+] − Kw/[H+] = (Ca·Va − Cb·Vb)/(Va + Vb) = D → [H+] = (D + sqrt(D² + 4Kw)) / 2.
export function titrationPH(Ca, Va, Cb, Vb) {
  const D = (Ca * Va - Cb * Vb) / (Va + Vb);
  return pH((D + Math.sqrt(D * D + 4 * KW)) / 2);
}
export const equivalenceVolume = (Ca, Va, Cb) => (Ca * Va) / Cb;

// Carbonate-buffered pool water. Alkalinity A (eq/L) = C_T(α1 + 2α2) + Kw/[H] − [H].
const K1 = 10 ** -PKA1, K2 = 10 ** -PKA2;
export function alphas(h) {
  const d = h * h + K1 * h + K1 * K2;
  return [h * h / d, K1 * h / d, K1 * K2 / d];
}
export const alkalinity = (h, CT) => { const [, a1, a2] = alphas(h); return CT * (a1 + 2 * a2) + KW / h - h; };
export function totalCarbonate(pHv, alkEq) { const h = hFromPH(pHv); const [, a1, a2] = alphas(h); return (alkEq - KW / h + h) / (a1 + 2 * a2); }
// Solve pH for a given alkalinity and total carbonate (closed system), by bisection.
export function solvePH(alkEq, CT) {
  let lo = 2, hi = 12;
  for (let i = 0; i < 100; i += 1) {
    const mid = (lo + hi) / 2;
    if (alkalinity(hFromPH(mid), CT) > alkEq) hi = mid; else lo = mid;
  }
  return (lo + hi) / 2;
}
// ppm as CaCO3 → eq/L (CaCO3 equivalent weight 50.04 g/eq).
export const ppmToEq = (ppm) => ppm / 50.04 / 1000;
// Moles of strong acid (H+) per litre to move a pool from pH0 to pH1 at fixed C_T.
export function acidToReach(pH0, pH1, alkPpm) {
  const A0 = ppmToEq(alkPpm), CT = totalCarbonate(pH0, A0);
  return A0 - alkalinity(hFromPH(pH1), CT);
}
// 31.45 % muriatic acid: 1.16 g/mL → mol/L of HCl.
export const MURIATIC_M = (1160 * 0.3145) / 36.46;
