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
