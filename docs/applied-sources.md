# See it applied: sources for every number

Each applied page puts one lesson idea inside a real thing a professional builds.
The math lives in `applied/core/*.mjs`, the page imports the same functions, and
`applied/check-applied.mjs` (run by `check-all.mjs`, so a wrong number fails the
Docker/Railway build) checks each one against the known answers below.

## Shared constants
- c = 299 792 458 m/s, R = 8.314 462 618 J/(mol·K), F = 96 485.332 12 C/mol, N_A = 6.022 140 76 × 10²³ /mol, e = 1.602 176 634 × 10⁻¹⁹ C, 1 u = 1.660 539 066 60 × 10⁻²⁷ kg: CODATA 2018, NIST, https://physics.nist.gov/cuu/Constants/
- Standard atomic weights (H 1.008, C 12.011, N 14.007, O 15.999, Na 22.989 769 28, Cl 35.45, K 39.098): IUPAC CIAAW, https://www.ciaaw.org/atomic-weights.htm

## 01 Mass spectrometer (lesson 01, Atom builder; `applied/01-atoms.html`) · analytical chemists
- Isotope masses and abundances: NIST, “Atomic Weights and Isotopic Compositions for All Elements”, https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl — Cl-35 34.968 852 68 u, 75.76 %; Cl-37 36.965 902 59 u, 24.24 % (3.13 : 1). Also B, C, Ne, Mg, Cu, Br.
- Tests: abundance-weighted means reproduce the standard atomic weights (Cl 35.45, Br 79.904, Cu 63.546, Mg 24.305, B 10.81, C 12.011, Ne 20.180); abundances sum to 100 %; neutrons = A − Z.
- Magnetic sector radius r = √(2mV/q)/B (e.g., Harris, *Quantitative Chemical Analysis*, ch. 21). Test: r(37)/r(35) = √(m37/m35) = 1.0282.

## 02 Salt crystallizer (lesson 02, How atoms bond; `applied/02-bonds.html`) · salt-plant process engineers
- Halite: Fm-3m, a = 5.640 Å; Shannon (1976) radii Na⁺ 1.02 Å, Cl⁻ 1.81 Å (same sources as the bonding lesson).
- Tests: ρ = 4M/(N_A a³) = 2.164 g/cm³ (measured 2.165, CRC Handbook); Na–Cl = a/2 = 2.820 Å ≈ 1.02 + 1.81 Å; a 1 mm grain holds 4.46 × 10¹⁹ ions.
- Born–Haber cycle (CRC Handbook / NIST-JANAF): 107.3 + 495.8 + 121.7 − 348.6 − 787.4 = −411.2 kJ/mol = ΔH_f(NaCl, s) −411.2 kJ/mol. Test.

## 03 Microwave oven (lesson 03, How molecules shape; `applied/03-shape.html`) · RF and appliance engineers
- 2.45 GHz is an ISM frequency for ovens: 47 CFR §18.301, https://www.ecfr.gov/current/title-47/chapter-I/subchapter-A/part-18/subpart-C/section-18.301
- λ = c/f = 12.24 cm; standing-wave hot spots repeat every λ/2 = 6.12 cm. Known-answer test.
- Rectangular cavity TE(m,0,p) resonance f = (c/2)·√((m/a)² + (p/d)²) (Pozar, *Microwave Engineering*, 4th ed., §6.3). This page's cavity: 40.0 cm deep, 30.96 cm wide, TE(5,0,1) exactly at 2.45 GHz, so the five hot spots are 6.19 cm apart (within 2% of λ/2). Test: the mode frequency, the five antinodes, zero field at the wall.
- Water: H–O–H 104.5° and dipole 1.855 D (ground state): NIST CCCBDB, https://cccbdb.nist.gov/exp2x.asp?casno=7732185 ; Shostak, Ebenstein & Muenter, *J. Chem. Phys.* 94, 5875 (1991). CO₂ is linear, 0 D.
- Net dipole of a symmetric bent molecule μ = 2 μ_bond cos(θ/2): μ_bond = 1.515 D reproduces 1.855 D; at 180° it is 0. Tests.
- Heating is dipole rotation (dielectric loss), not a water resonance; the absorption peak of liquid water is near 20 GHz at room temperature (Kaatze, *J. Chem. Eng. Data* 34, 371 (1989)).
- ΔT = P·t/(m·c), c(water) = 4.184 J/(g·K). Test: 800 W, 30 s, 250 g → +22.94 °C. The 800 W absorbed power is a stated assumption.
- Door screen: holes far smaller than λ block the waves (FDA, “Microwave Oven Radiation”, https://www.fda.gov/radiation-emitting-products/resources-you-radiation-emitting-products/microwave-oven-radiation).

## 04 Molecular sieve dryer (lesson 04, 115 molecules; `applied/04-molecules.html`) · chemical process engineers
- Kinetic diameters: Breck, *Zeolite Molecular Sieves* (Wiley, 1974), Table 8.14 — H₂O 2.65 Å, NH₃ 2.6 Å, CO₂ 3.3 Å, CO 3.76 Å, CH₄ 3.8 Å, C₆H₆ 5.85 Å.
- Nominal apertures 3A ≈ 3 Å, 4A ≈ 4 Å, 5A ≈ 5 Å, 13X ≈ 8 Å (Breck; manufacturer grade names). 3A is used to dry gases and ethanol because water enters and larger molecules do not.
- The 3D models are the lesson's own coordinates from `demos/04-molecules/geometries.js`.

## 05 Breathalyzer fuel cell (lesson 05, Ethanol; `applied/05-ethanol.html`) · sensor engineers
- On platinum, ethanol oxidizes to acetaldehyde (2 e⁻) and on to acetic acid (4 e⁻ total): Altarawneh, Majidi & Pickup, *J. Power Sources* 351, 106 (2017); cathode O₂ + 4 H⁺ + 4 e⁻ → 2 H₂O.
- Current is proportional to the ethanol in the sample: Wikipedia “Breathalyzer” (fuel cell section); MDPI *Sensors* 22, 6819 (2022).
- US statutory 2100 : 1 blood-to-breath ratio, so g/210 L breath = g/100 mL blood: NHTSA model specifications for evidential breath testers (Federal Register 58 FR 48705, 1993) and the reviews above.
- M(C₂H₅OH) = 46.069 g/mol. Tests: every half-reaction balances in atoms and charge; 1.0 mL of breath at 0.080 → 8.27 × 10⁻⁹ mol → 1.60 mC (2 e⁻) or 3.19 mC (4 e⁻); a calibrated reading is linear through zero.

## 06 Airbag inflator (lesson 06, How reactions happen; `applied/06-reactions.html`) · automotive safety engineers
- 2 NaN₃ → 2 Na + 3 N₂; 130 g of sodium azide gives about 67 L of N₂; sensor-to-full-bag about 30 ms: Scientific American, “How do airbags work?” (2001), https://www.scientificamerican.com/article/how-do-airbags-work/
- NHTSA: inflates in less than 1/20 s, https://www.nhtsa.gov/vehicle-safety/air-bags
- Driver bag 2.5 ft³ (70.8 L); deployment decisions within 8–40 ms: Car and Driver, “The Physics of Airbags” (2011), https://www.caranddriver.com/features/a15121591/the-physics-of-airbags-feature/
- Sodium cleanup 10 Na + 2 KNO₃ → K₂O + 5 Na₂O + N₂, oxides bound by SiO₂ into silicate glass: standard description of azide propellant mixes (e.g., Chemistry LibreTexts, airbag stoichiometry; Betterton, *Rev. Environ. Contam. Toxicol.* 2003 on sodium azide). Tests: both equations balance; an unbalanced version is caught.
- Most inflators moved off sodium azide by about 2000–2002 (TK Holdings report to NHTSA, 2016, §A; Car and Driver 2011).
- M(NaN₃) = 65.010 g/mol. Tests: 130 g = 2.00 mol → 3.00 mol N₂ → 67.2 L at 0 °C, 1 atm; 70.8 L at 25 °C, 1 atm needs 2.894 mol N₂ = 125.4 g NaN₃.
- The crash pulse (half-sine, Δv 30 mph over 100 ms, peak = πΔv/2T = 20.9 g) and the S-shaped fill curve are labeled models; only the end volume is computed.

## 07 Pool pH controller (lesson 07, Acids and bases; `applied/07-acids.html`) · water-treatment operators
- pH = −log[H⁺]; pool range 7.2–7.8; approved adjusters include muriatic acid and CO₂: CDC Model Aquatic Health Code §5.7.3.4.1, https://www.cdc.gov/model-aquatic-health-code/
- Kw = 1.0 × 10⁻¹⁴ at 25 °C; carbonic acid pKa1 6.35, pKa2 10.33 (Stumm & Morgan, *Aquatic Chemistry*, 3rd ed.).
- Tests: strong acid + strong base at the equivalence point gives pH 7.00; 25.0 mL 0.100 M HCl with 24.9 mL / 25.1 mL 0.100 M NaOH gives 3.70 / 10.30 (the jump); [H⁺] at 7.2 is 3.98× that at 7.8; a 100 ppm alkalinity pool needs 1.02 × 10⁻⁴ mol/L acid to go from 7.8 to 7.4. Unbuffered water from 7.9 to 7.5 needs Δ[H₃O⁺] + Δ[OH⁻] = 1.90 × 10⁻⁸ + 4.78 × 10⁻⁷ = 4.97 × 10⁻⁷ mol/L, so 50,000 L takes 0.025 mol HCl ≈ 2.5 mL of 31.45 % muriatic (charge balance with Kw = 1.0 × 10⁻¹⁴).
- 31.45 % muriatic acid, 1.16 g/mL → 10.0 mol/L HCl (CRC Handbook density table).
