// Microwave oven math for applied/01-microwave. Pure functions, shared by the page
// and by applied/check-applied.mjs.
import { C_LIGHT } from './constants-core.js';

export const F_OVEN = 2.45e9;            // Hz, ISM band used by household ovens (47 CFR 18.301)
export const WATER_ANGLE = 104.48;       // degrees, H–O–H, gas phase (NIST CCCBDB)
export const WATER_DIPOLE = 1.855;       // debye, ground state (Shostak, Ebenstein & Muenter 1991)
export const CP_WATER = 4.184;           // J/(g·K), liquid water near 25 °C

export const wavelength = (f = F_OVEN) => C_LIGHT / f;                 // m
export const hotSpotSpacing = (f = F_OVEN) => wavelength(f) / 2;      // m, standing wave

// Net dipole of a symmetric AX2 molecule: two equal bond dipoles that meet at angle θ.
export const netDipole = (bondDipole, angleDeg) => 2 * bondDipole * Math.cos((angleDeg * Math.PI) / 360);
// Bond dipole that reproduces water's measured net dipole at its measured angle.
export const WATER_BOND_DIPOLE = WATER_DIPOLE / (2 * Math.cos((WATER_ANGLE * Math.PI) / 360));

// Cavity: a rectangular metal box. The TE(m,0,p) mode has Ey = E0 sin(mπx/a) sin(pπz/d),
// with resonant frequency f = (c/2) sqrt((m/a)^2 + (p/d)^2).
export const modeFrequency = (m, a, p, d) => (C_LIGHT / 2) * Math.hypot(m / a, p / d);
// This page's cavity: 40.0 cm deep, width chosen so TE(5,0,1) sits exactly at 2.45 GHz.
export const CAVITY = (() => {
  const m = 5, p = 1, d = 0.4;
  const k = (2 * F_OVEN) / C_LIGHT;
  const a = m / Math.sqrt(k * k - (p / d) ** 2);
  return { m, p, a, d };
})();
// Field strength squared (heating rate is proportional to it), x in [0,a], z in [0,d].
export const fieldIntensity = (x, z, c = CAVITY) =>
  (Math.sin((c.m * Math.PI * x) / c.a) * Math.sin((c.p * Math.PI * z) / c.d)) ** 2;
export const modeSpacingX = (c = CAVITY) => c.a / c.m;   // m between hot spots across the width

// Temperature rise if water absorbs power P (W) for t seconds: ΔT = P·t / (m·c).
export const tempRise = (powerW, seconds, grams, cp = CP_WATER) => (powerW * seconds) / (grams * cp);
// What the readout shows: the time rounded to whole seconds, and ΔT computed from that shown time,
// so the two numbers on screen always satisfy ΔT = P·t/(m·c).
export const shownReading = (powerW, seconds, grams, cp = CP_WATER) => {
  const t = Math.round(seconds);
  return { t, dT: Math.round(tempRise(powerW, t, grams, cp) * 100) / 100 };
};
