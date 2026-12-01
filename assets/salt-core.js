// Rock-salt (NaCl) crystal math for applied/06-salt-crystal.
import { N_A, molarMass } from './constants-core.js';

export const A_NACL = 5.640;                 // Å, cubic cell edge (halite, Fm-3m)
export const R_NA = 1.02, R_CL = 1.81;       // Å, Shannon 1976 six-coordinate radii
export const M_NACL = molarMass({ Na: 1, Cl: 1 });
export const IONS_PER_CELL = 8;              // 4 Na+ and 4 Cl−
export const nearest = (a = A_NACL) => a / 2;
export const density = (a = A_NACL) => (4 * M_NACL) / (N_A * (a * 1e-8) ** 3);   // g/cm³
// Ions in a cube of edge L (metres): each ion owns a cube (a/2)³.
export const ionsInCube = (L, a = A_NACL) => (L / (a * 1e-10 / 2)) ** 3;
// Born–Haber cycle for NaCl(s), kJ/mol (NIST-JANAF / CRC values).
export const BORN_HABER = {
  sublimeNa: 107.3, ionizeNa: 495.8, halfBondCl2: 121.7, electronGainCl: -348.6, lattice: -787.4,
};
export const formationEnthalpy = (b = BORN_HABER) => b.sublimeNa + b.ionizeNa + b.halfBondCl2 + b.electronGainCl + b.lattice;
// Simple-cubic site (i,j,k) on the a/2 grid holds Na+ when i+j+k is even, Cl− when odd.
export const ionAt = (i, j, k) => (((i + j + k) % 2) + 2) % 2 === 0 ? 'Na' : 'Cl';
