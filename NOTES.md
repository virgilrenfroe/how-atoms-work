# Periodic table · intro chemistry

Teachable drill-down for every element, hydrogen through oganesson. One path, named in the page header:

**Atom structure → nucleus → quarks → Standard Model atlas**

Intro chemistry stays exact on the way down. Shells and orbitals are labels on the Atom readout, not extra zoom stages. After the nucleus, any element can open one nucleon’s quarks, then a separate Standard Model atlas room. Mesons live only in that room.

## Open

From the repo root:

```bash
python3 -m http.server 8080
```

Visit `http://localhost:8080/demos/01-atoms.html`

Query params:

- `?el=C` / `?z=6` — open that element on the Atom stage
- `?embed=1` — chrome-less stage (defaults to C if no el/z)
- `?still=1` — static pose (also respects `prefers-reduced-motion`)

## Files

- `demos/01-atoms.html` — table, WebGL ladder, quark stage, atlas room
- `assets/periodic-table-data.js` — Z 1–118 (symbol, name, category, atomicMass, neutrons, period, group)

Local three r170 via `./assets/vendor/three/` import map.

## Chemistry

| Quantity | Rule |
|----------|------|
| Protons | Z |
| Electrons | Z (neutral) |
| Neutrons | `Math.round(atomicMass) − Z` |

Masses: IUPAC CIAAW conventional atomic weights where available; radioactive/synthetic elements use a commonly listed standard weight or the most-stable isotope mass number.

Spot checks (p / n / e): H 1/0/1 · He 2/2/2 · C 6/6/6 · O 8/8/8 · Ne 10/10/10 · Ar 18/22/18 · Fe 26/30/26 · Au 79/118/79 · U 92/146/92 · Og 118/176/118.

Electron heads sit on faint Bohr rings, one head per electron, grouped by principal **n**. Totals always equal Z. Outer shells compress visually for Z > 36. Carbon is K 2 + L 4. Hydrogen is one electron on K.

**Electron finish B2 (Atom):** bright discrete heads on faint Bohr rings. Count = Z. No comet dust, trails, or decorative points in the empty space between the heads and the nucleus. Nucleons stay satin.

Shells and orbitals are HUD labels, not stages. The Atom readout shows the Madelung string and the shell summary, for example Carbon `1s² 2s² 2p²` and `K2 · L4`, with `Σ e⁻ = Z`. Hydrogen is `1s¹` · `K1`. Iron’s string includes `4s² 3d⁶`. Oganesson runs through `7p⁶`. A few real atoms (Cr, Cu, and some heavier cases) differ from this Madelung order; the page keeps one fill so the Aufbau string and the shell summary match. There are no plastic s/p/d/f volumes.

## What finished means

A student can open any of the 118 elements and walk the same lesson:

1. **Atom** — Z protons, `round(mass) − Z` neutrons, Z electrons as bright B2 heads on faint rings. The readout shows the Aufbau string, the shell summary (`K2 · L4` for carbon), and `Σ e⁻ = Z`.
2. **Nucleus** — satin protons and neutrons with a small gap between neighbors, not one fused blob.
3. **Quark** — the chosen proton is uud (+1), the chosen neutron is udd (0). Hydrogen has no neutron.
4. **Atlas door**, then the **atlas room** — fermions, gauge bosons, the Higgs, and mesons (π⁺ = u d̄). Mesons are not nucleons. Nothing in that room is packed into the nucleus.

Esc or Back walks atlas → quark → nucleus → atom. The page is the whole lesson: `demos/01-atoms.html` plus `assets/periodic-table-data.js` (Z 1–118), served from the repo root.

## Ladder

```
Atom → Nucleus → Quark ┆ door ┆ Atlas room
```

1. Tap an element. The panel opens on **Atom** (p / n / e, plus the Aufbau string, shell summary, and Σ e⁻ = Z). Electrons are B2 heads on faint rings. Tap the nucleus or Next to open Nucleus.
2. **Nucleus** — proton and neutron spheres only, spaced so neighbors leave a small gap instead of merging into one blob. No quarks, gluons, bosons, or mesons in the pack.
3. **Quark** — from Nucleus, tap a nucleon or press Next. A proton shows **uud** (+2/3, +2/3, −1/3 = +1). A neutron shows **udd** (+2/3, −1/3, −1/3 = 0). Both are labeled baryons. Hydrogen has no neutron, so the only nucleon is the proton.
4. **Atlas door** — Next on Quark is “Open door”. The handoff card reads “Leaving the atom · Standard Model atlas”. Enter atlas, or Esc to stay on the quark. This is a separate room, not a deeper nucleus.
5. **Atlas room** — hard cut (atom hidden, blue dashed frame). Browse fermions (6 quarks, 6 leptons), gauge bosons (γ, g, W±, Z⁰), Higgs (H⁰), and mesons (π⁺ = u d̄, π⁻ = d ū, π⁰ = (uū − dd̄)/√2, K⁺ = u s̄). A dashed contrast group shows p = uud and n = udd as baryons, not mesons and not elementary.

Quark stays locked on Atom. The Atlas chip opens only from Quark, and only through the handoff card.

Esc or Back steps **atlas → quark → nucleus → atom** (Esc closes the handoff card first). The Atom chip returns straight to the Atom stage. On a phone, ← back uses the same steps, then ← table closes the panel.

Keys: ← → step, Enter confirms the door, 0 jumps to Atom.

## Atlas bookkeeping

| Rule | Value |
|------|--------|
| Proton | uud · charge +1 · baryon B = 1 · spin ½ |
| Neutron | udd · charge 0 · baryon · spin ½ |
| Quark charges | u +2/3 · d −1/3 (stored as thirds) |
| Mesons | q q̄, spin 0. Not nucleons. |
| Elementary list | 17 entries: 6 quarks, 6 leptons, γ, g, W±, Z⁰, H⁰ |

Particle-symbol chips (γ, μ, ν, π, uud, …) do **not** use CSS `text-transform: uppercase`.

## Craft

Family tiles use the legend hues at about half opacity, with a solid left edge in the same hex, so alkali through actinide read at a glance. Selected tiles keep that fill and pick up a warm ring. Corridor void `#140818`, Bricolage Grotesque / Instrument Sans / Space Mono, warm accent. Satin nucleons: metalness 0.32, roughness 0.45, clearcoat 0.22 / 0.38. Anisotropy 0.55 on desktop WebGL2 and **off on mobile**. Atom electrons are B2 heads (no clearcoat): bright teal beads, ring opacity about 0.16. Shared nucleon, quark, and glow spheres are 24×20 on mobile and 32×28 on desktop so a nucleus zoom does not look faceted. Electron heads stay a step lower (16×14 mobile, 24×20 desktop) because there is one per electron. Hemisphere + warm point light. Subtle UnrealBloom on desktop only.

DPR ≤ 1.5. `setSize(w, h, true)` on mobile. The atom panel and stage use `minmax(0, 1fr)` so the canvas cannot collapse to 0×0. Touch-friendly cells. Mobile atom panel is full screen.

Colours: p `#ff6b3d` · n `#6c84a8` · e `#5fd6c6` · u `#ffd166` · d `#a78bfa`.

The page is a split. The periodic table is the left panel; the WebGL atom is the right panel. The canvas does not sit under the tiles, and the table is not a tilted plate. Inside the atom stage only, the room is a floor: a sparse grid, a low disc, and a center ring. Atom keeps the floor under the model. Nucleus and quark drop it away. Atlas raises a cooler floor under that same stage. Pointer parallax offsets the camera for one frame (then restores it) so the floor shears against the nucleons. Chemistry meshes, counts, and the ladder are not part of that motion. On a narrow screen the atom stage is its own opaque sheet, not a drawing over the tiles.

## Ethanol · C₂H₆O

`demos/05-ethanol.html` — Intro chem · molecular structure / bonding. Ball-and-stick anti conformer, staggered.

| Quantity | Value |
|----------|--------|
| Formula | C₂H₆O · 2 C, 6 H, 1 O · 8 single bonds |
| C–C | 1.512 Å |
| C–O | 1.431 Å |
| C–H | 1.096 Å |
| O–H | 0.971 Å |
| Carbon angles | tetrahedral, arccos(−1/3) ≈ 109.47° |
| ∠C–O–H | 108.5° |
| Dihedral H–O–C–C | 180° (anti) |
| Methyl vs O | one H anti (180°), two gauche (±60°) |

CPK (Jmol): C `#909090` · H `#FFFFFF` · O `#FF0D0D`. Satin `MeshPhysicalMaterial` metalness 0.32, roughness 0.45, clearcoat 0.22, clearcoat roughness 0.38. Anisotropy 0.55 on desktop WebGL2 and off on mobile. Sphere display radii are not van der Waals radii, so the sticks stay visible. Oxygen’s two lone pairs are not drawn. Void `#140818`. DPR ≤ 1.5. Linked from the atom-room header and from the molecule gallery.

## 115 molecules

`demos/04-molecules.html` lists ten groups. `demos/04-molecules/molecules-data.js` holds the entries. The list column and the model column do not overlap. The lesson sits under the model, on its own band, so the structure stays clear.

Ball-and-stick covers the small molecules from the earlier waves, plus every later entry that has an exact public 3D structure: PubChem 3D conformers, or ideal coordinates from the PDB Chemical Component Dictionary (paclitaxel as TA1, chlorophyll a as CLA). Aromatic bonds are order 1.5. Fragments are labeled as pieces: coronene for graphene, a capped aramid for Kevlar, decane for polyethylene, perfluorohexane for Teflon, a short siloxane for PDMS, chitobiose for chitin, and hexamethylene bisacetamide for the diamine piece of nylon 6,6. Adenine, guanine, cytosine, ATP, and indigo are not separate catalog entries. Ethanol is the existing page, not a second model.

Entries without an exact structure open a lesson: name, formula, and what it is, where it shows up, and why it matters. Graphyne and carbyne add a predicted bonding diagram. Prithivi, metallic hydrogen, and N₈ stay labeled as predictions or names. Explosives, toxins, nerve agents, and other dual-use or controlled entries are cards only, even when a public 3D file exists. The card keeps the name, the formula, and public facts, with no preparation and no coordinates.

`node --test tests/molecules.test.mjs` checks that each ball-and-stick atom list matches its formula and that every atom has a valid valence, including formal charge and the hypervalent cases (sulfate sulfur, phosphate phosphorus).

Water, carbon dioxide, ozone, methane, and ammonia use textbook gas-phase distances and angles. C₆₀ is a truncated icosahedron: 5–6 bonds 1.455 Å, 6–6 bonds 1.391 Å. The nanotube is a hydrogen-capped graphene roll, C–C about 1.42 Å. The other ball-and-stick entries use PubChem 3D conformers or PDB ideal coordinates. Atom counts have to match the formula.

## How Atoms Bond · `bonds/`

`demos/02-bonds.html` — Intro chem · ionic, covalent, and polar covalent bonds. Three 3D stages, each in its own column beside the lesson text (never under it), then an **In the real world** band and a Check yourself list for the classroom. Linked from the hub header (`index.html` and `demos/01-atoms.html`) as “How atoms bond”.

`node --test tests/bonds.test.mjs` checks the formulas, bond orders, valences, model distances against the measured values, the salt cell, and the page copy. `node demos/02-bonds/build-geometry.mjs` rebuilds `demos/02-bonds/geometry.js` from `demos/02-bonds/sdf/`.

### Scenes

1. **Ionic · Na + Cl.** Bohr shells, B2 electrons (bright heads on faint rings, no trails). Na 11 p / 12 n / 11 e, shells 2, 8, 1 → Na⁺ 2, 8 (10 e). Cl 17 p / 18 n / 17 e, shells 2, 8, 7 → Cl⁻ 2, 8, 8 (18 e). Neutrons follow the site rule `round(mass) − Z` (Na 22.99 → 12, Cl 35.45 → 18). Steps: Atoms → Transfer → Ions → Crystal. The crystal is one conventional rock-salt cell, 3 × 3 × 3 sites, 14 Na⁺ + 13 Cl⁻, spacing a/2. Sphere radii are 42% of the Shannon ionic radii so the inside shows; Na⁺ stays smaller than Cl⁻.
2. **Covalent.** H₂, CH₄, O₂, N₂. Each shared pair is one faint ring with two electron heads around its bond. Single, double, triple bonds draw 1, 2, 3 sticks and 1, 2, 3 rings. Unshared pairs are not drawn (the caption says so).
3. **Polar covalent · H₂O.** δ− on O, δ+ on each H, Pauling values beside each atom. Shared-pair rings sit 36% of the way from O to H (a drawing choice to show unequal sharing, not a measured electron position).

### Geometry source

| Model | Source | Model value | Measured (quoted on page) |
|---|---|---|---|
| CH₄ | PubChem CID 297 3D conformer | C–H 1.092 Å, 109.47° | C–H 1.087 Å, 109.471° |
| O₂ | PubChem CID 977 3D conformer | O=O 1.232 Å | 1.2075 Å |
| N₂ | PubChem CID 947 3D conformer | N≡N 1.112 Å | 1.0977 Å |
| H₂O | PubChem CID 962 3D conformer | O–H 0.969 Å, 104.0° | O–H 0.958 Å, 104.48° |
| H₂ | **No PubChem 3D conformer** (PUG REST `cid/783/SDF?record_type=3d` → 404) | H–H 0.7414 Å | 0.7414 Å |

SDF files fetched 2026-10-06 from `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/<CID>/SDF?record_type=3d` and stored in `demos/02-bonds/sdf/`. PubChem conformers are computed (MMFF94s), so their lengths differ from experiment by up to 0.025 Å; the page text quotes the measured values and the sources line says the shapes come from PubChem. H₂ is a diatomic, so its only geometric parameter is its bond length; it is placed at ±0.3707 Å from the measured r_e. NaCl has no molecular conformer either; the cell is built from the crystal structure below.

### Values and sources

| Value | Source |
|---|---|
| H–H r_e 0.7414 Å | NIST CCCBDB experimental data, H₂ (Huber & Herzberg 1979) — https://cccbdb.nist.gov/exp2x.asp?casno=1333740 |
| N≡N r_e 1.0977 Å | NIST CCCBDB, N₂ (Huber & Herzberg 1979) — https://cccbdb.nist.gov/exp2x.asp?casno=7727379 |
| O=O r_e 1.2075 Å | NIST CCCBDB, O₂ (Huber & Herzberg 1979) — https://cccbdb.nist.gov/exp2x.asp?casno=7782447 |
| O–H 0.958 Å, ∠HOH 104.4776° | NIST CCCBDB, H₂O (Hoy & Bunker 1979) — https://cccbdb.nist.gov/exp2x.asp?casno=7732185 |
| C–H 1.087 Å, ∠HCH 109.471° | NIST CCCBDB, CH₄ — https://cccbdb.nist.gov/exp2x.asp?casno=74828 |
| NaCl rock salt, Fm-3m (No. 225), a = 5.640 Å (5.6402–5.6406), Z = 4, Na–Cl = a/2 = 2.820 Å | Handbook of Mineralogy, halite (a = 5.6404 Å); COD 9008678 (Wyckoff, *Crystal Structures*, a = 5.64056 Å) |
| Na⁺ 1.02 Å, Cl⁻ 1.81 Å (CN 6) | Shannon, *Acta Cryst.* A32, 751 (1976) |
| Pauling χ: H 2.20, C 2.55, N 3.04, O 3.44, Na 0.93, Cl 3.16 | CRC Handbook / WebElements values, as tabulated at https://en.wikipedia.org/wiki/Electronegativities_of_the_elements_(data_page) and LibreTexts A2 |
| Differences: H–H 0.00, C–H 0.35, O–H 1.24, Na–Cl 2.23 | computed from the Pauling values |
| 0.4 / 1.7 polarity cut-offs | a common textbook rule of thumb; the page calls it “a rough guide, not a hard line” |

Physics on the page that is stated qualitatively (no numbers): removing Na’s electron costs more energy than Cl releases on gaining it, and the lattice energy makes NaCl stable; O₂ has two unpaired electrons (paramagnetic, liquid O₂ is attracted to a magnet); N≡N is very strong, which is why fixing nitrogen (Haber–Bosch) needs high heat and pressure.

### In the real world (all true, plain sentences)

Rock salt on winter roads (highway maintenance crews; freezing-point depression). Normal saline, 0.9% NaCl, as IV fluid (nurses). Sodium and potassium ions in sports drinks. Water’s polarity dissolves salts and minerals (water treatment operators). Natural gas is mostly methane and is odorless, so utilities add an odorant (HVAC technicians, gas utility workers). N₂’s triple bond, ammonia, nitrogen fertilizer (farmers). Supplemental oxygen from tanks and concentrators (respiratory therapists).

### Craft

Same void, fonts, and satin as the rest of the site: `MeshPhysicalMaterial` metalness 0.32, roughness 0.45, clearcoat 0.22, clearcoat roughness 0.38; anisotropy 0.55 on desktop WebGL2 only, off on mobile. Protons `#ff6b3d`, neutrons `#6c84a8`, electrons `#5fd6c6`. CPK: H `#ffffff`, C `#55555c` (dark grey), N `#3050f8`, O `#ff0d0d`, Na `#ab5cf2`, Cl `#1ff01f`. Oversized Bricolage headings, outlined chapter numbers, chapters alternate text-left / stage-left, and the real-world band is a full-bleed proton-orange block. DPR ≤ 1.5. One renderer per stage, drawn only while on screen. Drag to turn on desktop; on phones the page scrolls normally over the stage and the models turn on their own.

## How Molecules Shape · `shape/`

`demos/03-shape.html` — Intro chem · VSEPR molecular geometry. One interactive 3D stage with a shape picker, then a quick-reference grid, an **In the real world** band, and Check yourself questions. Linked from the hub header as “How molecules shape”.

`node --test tests/shape.test.mjs` checks formulas, connectivity, bond orders, model distances and angles against measured values, VSEPR domain counts, and that the page copy has no developer text. `node demos/03-shape/build-geometry.mjs` rebuilds `demos/03-shape/geometry.js` from `demos/03-shape/sdf/`.

### Scenes

Interactive picker: CO₂ (linear), SO₃ (trigonal planar), CH₄ (tetrahedral), NH₃ (trigonal pyramidal), H₂O (bent). Each model uses satin `MeshPhysicalMaterial` (metalness 0.32, roughness 0.45, clearcoat 0.22), CPK colours, bond cylinders, teal bonded-pair markers, and gold lone-pair markers. The measured bond angle is drawn on the stage. Stage and lesson text sit in separate columns — never overlaid.

### Geometry source

| Model | Source | Model value | Measured (quoted on page) |
|---|---|---|---|
| CO₂ | PubChem CID 280 3D conformer | C=O 1.197 Å, 180.0° | C=O 1.162 Å, 180° |
| SO₃ | PubChem CID 24682 3D conformer | S=O 1.451 Å, 120.0° | S=O 1.418 Å, 120° |
| CH₄ | PubChem CID 297 3D conformer | C–H 1.092 Å, 109.47° | C–H 1.087 Å, 109.471° |
| NH₃ | PubChem CID 222 3D conformer | N–H 1.019 Å, 106.0° | N–H 1.012 Å, 106.67° |
| H₂O | PubChem CID 962 3D conformer | O–H 0.969 Å, 104.0° | O–H 0.958 Å, 104.4776° |

SDF files fetched 2026-10-06 from `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/<CID>/SDF?record_type=3d`. PubChem conformers are computed (MMFF94s), so lengths can differ from experiment by up to about 0.04 Å; the page quotes the measured values. **BF₃** (CID 6356), **PCl₅** (CID 24819), and **SF₆** (CID 17358) return 404 for `record_type=3d`, so trigonal planar uses SO₃ instead of BF₃, and trigonal bipyramidal / octahedral examples are omitted.

### Values and sources

| Value | Source |
|---|---|
| O=C=O 180°, C=O 1.162 Å | NIST CCCBDB, CO₂ (Herzberg 1966) — https://cccbdb.nist.gov/exp2x.asp?casno=124389 |
| O=S=O 120°, S=O 1.418 Å | NIST CCCBDB, SO₃ — https://cccbdb.nist.gov/exp2x.asp?casno=7446119 |
| ∠HCH 109.471°, C–H 1.087 Å | NIST CCCBDB, CH₄ — https://cccbdb.nist.gov/exp2x.asp?casno=74828 |
| ∠HNH 106.67°, N–H 1.012 Å | NIST CCCBDB, NH₃ (Herzberg 1966) — https://cccbdb.nist.gov/exp2x.asp?casno=7664417 |
| ∠HOH 104.4776°, O–H 0.958 Å | NIST CCCBDB, H₂O (Hoy & Bunker 1979) — https://cccbdb.nist.gov/exp2x.asp?casno=7732185 |

Classroom angles on the page are rounded the usual way: 180°, 120°, ~109.5°, ~107°, ~104.5°.

### In the real world (all true, plain sentences)

Water’s bent shape → polarity → dissolving salts (water treatment operators). Methane tetrahedral → natural gas (HVAC technicians, gas utility workers). CO₂ linear → carbonation and CO₂ extinguishers / dry ice (beverage plant techs, firefighters). Ammonia pyramidal → fertilizer and cleaners (farmers, janitorial chemists). Drug molecule shape fitting receptors (pharmacists, medicinal chemists). SO₃ planar → sulfuric acid manufacture (sulfuric acid plant operators).

### Craft

Same void, fonts, and satin as the rest of the site. CPK: H `#ffffff`, C `#55555c`, N `#3050f8`, O `#ff0d0d`, S `#ffff30`. Bonded-pair markers teal `#5fd6c6`; lone-pair markers gold `#f0c45c`. Anisotropy 0.55 on desktop WebGL2 only, off on mobile. DPR ≤ 1.5. One renderer for the shape stage, drawn only while on screen.

## How Acids and Bases Work · `acids/`

`demos/07-acids.html` — Intro chem · Brønsted–Lowry acids and bases. Five 3D stages (proton transfer, hydroxide dissolve, neutralization, strong vs weak, pH idea), an **In the real world** band, and Check yourself questions. Linked from the hub lesson list as “Acids and bases” and from the bonds and shape lesson headers.

`node --test tests/acids.test.mjs` checks formulas, connectivity, bond orders, model distances/angles against measured values, and that the page copy has no developer text. `node demos/07-acids/build-geometry.mjs` rebuilds `demos/07-acids/geometry.js` from `demos/07-acids/sdf/`.

### Teaching goals

1. Acids donate H⁺ (a proton); bases accept H⁺.
2. In water, H⁺ joins H₂O to make hydronium H₃O⁺.
3. Strong vs weak = complete vs partial transfer (HCl vs acetic acid / vinegar).
4. Neutralization: H₃O⁺ + OH⁻ → 2 H₂O (acid + base → water + salt).
5. pH as a scale of how many H₃O⁺ ions are in the water (concept, not a calculator).

### Scenes

| Scene | Model | Source |
|---|---|---|
| Proton transfer | HCl, H₂O → H₃O⁺ + Cl⁻ | PubChem CID 313, 962, 123332; Cl⁻ monoatomic |
| Hydroxide | Na⁺ + OH⁻ dissolve | OH⁻ PubChem CID 961; Na⁺ Shannon radius (NaOH has no molecular 3D) |
| Neutralization | H₃O⁺ + OH⁻ → 2 H₂O | CID 123332, 961, 962 |
| Strong vs weak | HCl products vs intact CH₃COOH | CID 313/123332 vs CID 176 |
| pH | Waters + H₃O⁺ clusters | CID 962, 123332 |

### Geometry source

| Model | Source | Model value | Measured (quoted on page) |
|---|---|---|---|
| HCl | PubChem CID 313 3D | H–Cl 1.306 Å | H–Cl r_e 1.2746 Å |
| H₂O | PubChem CID 962 3D | O–H 0.969 Å, 104.0° | O–H 0.958 Å, 104.48° |
| H₃O⁺ | PubChem CID 123332 3D | O–H 0.991 Å, 111.4° | O–H 0.976 Å, 111.30° |
| OH⁻ | PubChem CID 961 3D | O–H 0.970 Å | O–H 0.964 Å |
| CH₃COOH | PubChem CID 176 3D | carboxyl O–H 0.981 Å | ~0.97 Å (typical carboxyl) |

SDF files fetched 2026-10-06 from `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/<CID>/SDF?record_type=3d`. **NaOH** (CID 14798) returns 404 for `record_type=3d` because it is an ionic lattice, not a covalent molecule; the lesson draws dissolved Na⁺ and OH⁻ instead.

### Values and sources

| Value | Source |
|---|---|
| HCl r_e 1.2746 Å | NIST CCCBDB / Huber & Herzberg |
| H₂O O–H 0.958 Å, ∠HOH 104.48° | NIST CCCBDB (Hoy & Bunker 1979) |
| H₃O⁺ O–H 0.976 Å, ∠HOH 111.30° | NIST CCCBDB experimental |
| OH⁻ O–H 0.964 Å | NIST CCCBDB experimental |
| Na⁺ 1.02 Å | Shannon (1976) ionic radii, CN 6 |

### In the real world (all true, plain sentences)

Stomach acid / antacids (nurses, pharmacists). Pool pH (pool technicians). Soil lime (farmers). Vinegar cleaning (janitorial workers). Battery acid (auto technicians). Baking soda in dough (bakers). Wastewater neutralization (water treatment operators).

### Craft

Same void, fonts, and satin as the rest of the site. CPK: H `#ffffff`, C `#55555c`, O `#ff0d0d`, Cl `#1ff01f`, Na `#ab5cf2`. Stage and lesson text in separate columns. Anisotropy off on mobile. DPR ≤ 1.5.

## How Reactions Happen · `reactions/`

`demos/06-reactions.html` — Intro chem · conservation of atoms, balanced equations, and early reaction types (combination, decomposition, combustion). Four 3D stages (conservation, combustion, decomposition, coefficient checker), an **In the real world** band, and Check yourself. Linked from the hub header (`index.html` only) as “How reactions happen”.

`node --test tests/reactions.test.mjs` checks formulas, bond orders, valences, model distances against measured values, that each demo equation conserves atoms, that the balance interactive’s target coefficients work, and that the page copy has no developer text. `node demos/06-reactions/build-geometry.mjs` rebuilds `demos/06-reactions/geometry.js` from `demos/06-reactions/sdf/`.

### Scenes

1. **Conservation · 2 H₂ + O₂ → 2 H₂O.** Reactants → rearrange → products. Live H/O tally stays 4 H and 2 O. Combination (synthesis) example.
2. **Combustion · CH₄ + 2 O₂ → CO₂ + 2 H₂O.** Same morph pattern; tally 1 C, 4 H, 4 O.
3. **Decomposition · 2 H₂O₂ → 2 H₂O + O₂.** Tally 4 H, 4 O. Stage shows balanced start and finish only (no invented intermediates).
4. **Check the balance.** Student sets coefficients for `_ H₂ + _ O₂ → _ H₂O` (0–4 each). Atom counts go green when equal; the smallest whole-number set is 2, 1, 2.

### Geometry source

| Model | Source | Model value | Measured (quoted on page) |
|---|---|---|---|
| H₂ | **No PubChem 3D conformer** (CID 783 → 404) | H–H 0.7414 Å | 0.7414 Å |
| O₂ | PubChem CID 977 3D conformer | O=O 1.232 Å | 1.2075 Å |
| H₂O | PubChem CID 962 3D conformer | O–H 0.969 Å, 104.0° | O–H 0.958 Å, 104.48° |
| CH₄ | PubChem CID 297 3D conformer | C–H 1.092 Å, 109.47° | C–H 1.087 Å, 109.471° |
| CO₂ | PubChem CID 280 3D conformer | C=O 1.197 Å, 180° | C=O 1.162 Å, 180° |
| H₂O₂ | PubChem CID 784 3D conformer | O–O 1.449 Å, O–H 0.972 Å, ∠HOO 95.8° | O–O 1.475 Å, O–H 0.950 Å, ∠HOO 94.8° |

SDF files fetched 2026-10-06 from `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/<CID>/SDF?record_type=3d` and stored in `demos/06-reactions/sdf/`. H₂ uses the same NIST exception as the bonds lesson.

### Values and sources

| Value | Source |
|---|---|
| H–H r_e 0.7414 Å | NIST CCCBDB, H₂ (Huber & Herzberg 1979) — https://cccbdb.nist.gov/exp2x.asp?casno=1333740 |
| O=O r_e 1.2075 Å | NIST CCCBDB, O₂ — https://cccbdb.nist.gov/exp2x.asp?casno=7782447 |
| O–H 0.958 Å, ∠HOH 104.4776° | NIST CCCBDB, H₂O (Hoy & Bunker 1979) — https://cccbdb.nist.gov/exp2x.asp?casno=7732185 |
| C–H 1.087 Å, ∠HCH 109.471° | NIST CCCBDB, CH₄ — https://cccbdb.nist.gov/exp2x.asp?casno=74828 |
| C=O 1.162 Å, ∠OCO 180° | NIST CCCBDB, CO₂ (Herzberg 1966) — https://cccbdb.nist.gov/exp2x.asp?casno=124389 |
| O–H 0.950 Å, O–O 1.475 Å, ∠HOO 94.8°, dihedral 119.8° | NIST CCCBDB, H₂O₂ (Redington, Olson & Cross 1962) — https://cccbdb.nist.gov/exp2x.asp?casno=7722841 |

### In the real world (all true, plain sentences)

Natural-gas furnace combustion (HVAC technicians). Hydrocarbon combustion in engines (auto technicians). Combustion triangle / extinguishers (firefighters). Peroxide dosing in treatment (wastewater operators). Dilute peroxide cleaners (janitorial workers). CO₂ from baking-soda reactions lifting dough (bakers). Food + O₂ rearranged to CO₂ + H₂O in metabolism, framed carefully as classroom chemistry parallel (biology teachers) — not medical advice.

### Craft

Same void, fonts, and satin as the rest of the site. CPK: H `#ffffff`, C `#55555c`, O `#ff0d0d`. Stage and lesson text in separate columns. Anisotropy off on mobile. DPR ≤ 1.5. One renderer per stage.
