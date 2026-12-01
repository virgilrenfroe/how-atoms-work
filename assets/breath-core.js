// Fuel-cell breath alcohol sensor math for applied/05-breathalyzer.
import { FARADAY, molarMass } from './constants-core.js';

export const M_ETHANOL = molarMass({ C: 2, H: 6, O: 1 });   // g/mol
export const PARTITION = 2100;                              // US statutory blood:breath ratio
// Anode steps on platinum:
//   C2H5OH → CH3CHO + 2 H+ + 2 e−      (ethanol → acetaldehyde)
//   CH3CHO + H2O → CH3COOH + 2 H+ + 2 e−  (acetaldehyde → acetic acid)
// Cathode: O2 + 4 H+ + 4 e− → 2 H2O
export const STEPS = [
  { left: [[1, { C: 2, H: 6, O: 1 }]], right: [[1, { C: 2, H: 4, O: 1 }], [2, { H: 1 }]], electrons: 2, charge: [0, 2] },
  { left: [[1, { C: 2, H: 4, O: 1 }], [1, { H: 2, O: 1 }]], right: [[1, { C: 2, H: 4, O: 2 }], [2, { H: 1 }]], electrons: 2, charge: [0, 2] },
  { left: [[1, { O: 2 }], [4, { H: 1 }]], right: [[2, { H: 2, O: 1 }]], electrons: 4, charge: [4, 0] },
];
// BrAC in g per 210 L of breath equals BAC in g per 100 mL of blood at 2100:1.
export const bracGPerL = (bacGper100mL) => bacGper100mL / 210;
export const bacFromBrac = (gPerL) => gPerL * 210;
// Ethanol in a breath sample of mL millilitres at a given BAC (g/100 mL).
export const ethanolMoles = (bac, sampleML) => (bracGPerL(bac) * sampleML / 1000) / M_ETHANOL;
// Charge if every ethanol molecule gives n electrons (2: acetaldehyde, 4: acetic acid).
export const charge = (bac, sampleML, nElectrons) => ethanolMoles(bac, sampleML) * nElectrons * FARADAY;
// Calibrated meter: reading = charge / slope, slope set from a 0.080 dry-gas standard.
export const calibrate = (stdBac, stdCharge) => stdCharge / stdBac;

// The handheld's sample piston draws a fixed breath volume through the cell.
export const SAMPLE_ML = 1.0;
export const PISTON_BORE_MM = 8;
// Stroke (mm) a piston of bore d (mm) must travel to draw mL millilitres: V = π (d/2)² · stroke.
export const pistonStroke = (mL, boreMm = PISTON_BORE_MM) => (mL * 1000) / (Math.PI * (boreMm / 2) ** 2);

// Electron stream on the wire, drawn from the cell current i(s) = Q s e^(-s/τ) / τ² (area Q).
// density: dots on the wire, as a share of the 0.080 standard's peak current; travel: wire lengths moved,
// proportional to the charge passed so far, so the stream rushes at the peak and trickles in the tail.
export function electronStream(s, Q, Qstd, tau, laps = 7) {
  if (s <= 0 || Q <= 0) return { density: 0, travel: 0 };
  const i = (q, t) => (q / (tau * tau)) * t * Math.exp(-t / tau);
  const passed = 1 - Math.exp(-s / tau) * (1 + s / tau);
  return { density: Math.min(1, i(Q, s) / i(Qstd, tau)), travel: laps * (Q / Qstd) * passed };
}
