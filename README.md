# Inside the Atom

Intro chemistry · atom structure → nucleus → quarks → Standard Model atlas.

**Live:** https://seethesystems.com/how-atoms-work/


Railway is a deploy preview only, not the public share link: https://how-atoms-work-production.up.railway.app/

Static three.js lab. Open any element from hydrogen through oganesson and walk one ladder: Atom → Nucleus → Quark, then a door into a separate Standard Model atlas room. Shells and orbitals stay on the Atom readout. They are not extra zoom stages.

The page is a split: the periodic table is one panel, the atom stage is the other. The WebGL view never sits under the tiles. Inside the stage, a floor grid drops away in the nucleus and rises on the atlas. Type is Bricolage Grotesque, Instrument Sans, and Space Mono. Counts, family colors, B2 electrons, satin nucleons, and the ladder are unchanged.

The molecule gallery is the same kind of split. Categories and names stay in one column. The model or the teaching card stays in the other. Ethanol remains its own page and is linked from the atom-room header and from the history group.

## Layout

Same layout as Seen Geometry:

- `index.html` — the hub (periodic table and atom builder)
- `demos/NN-slug.html` — the seven lessons in teaching order: `01-atoms`, `02-bonds`, `03-shape`, `04-molecules`, `05-ethanol`, `06-reactions`, `07-acids`. Lesson code sits beside the page as `demos/NN-slug.js`; a `demos/NN-slug/` folder holds only that lesson's data (SDF files, generated geometry and the script that rebuilds it)
- `applied/NN-slug.html` — See it applied pieces, one per lesson, same number and slug as the lesson
- `assets/` — shared CSS and JS (`theme.css`, `sts-system.css`, `tilt.js`, element data) and `assets/vendor/three`
- `tests/*.test.mjs` — known-answer tests on `node:test`; `npm test` (or `npm run check`) must pass before a deploy
- Old lesson URLs (`acids/`, `bonds/`, `molecules/`, `reactions/`, `shape/`, `ethanol.html`, `periodic-table-atoms.html`) are one-hop meta-refresh pages straight to the numbered lesson (these work on GitHub Pages too)

## Demos

- [`index.html`](index.html) — homepage. Full H–Og periodic table and the WebGL drill-down.
- [`demos/01-atoms.html`](demos/01-atoms.html) — Lesson 01, the periodic table and atom builder as its own page (the hub is the same table with the lesson doors).
- [`demos/05-ethanol.html`](demos/05-ethanol.html) — Intro chem · molecular structure / bonding. Satin ethanol, C₂H₆O, anti conformer.
- [`demos/02-bonds.html`](demos/02-bonds.html) — How Atoms Bond. Ionic (Na + Cl → Na⁺ Cl⁻, rock-salt cell), covalent (H₂, CH₄, O₂, N₂), and polar covalent (H₂O) in 3D, with an In the real world section.
- [`tests/bonds.test.mjs`](tests/bonds.test.mjs) — checks the bond lesson’s formulas, bond orders, distances, and salt cell against cited values.
- [`demos/03-shape.html`](demos/03-shape.html) — How Molecules Shape. VSEPR shapes in 3D (CO₂, SO₃, CH₄, NH₃, H₂O).
- [`tests/shape.test.mjs`](tests/shape.test.mjs) — checks VSEPR domain counts, formulas, and model distances and angles against cited values.
- [`demos/07-acids.html`](demos/07-acids.html) — How Acids and Bases Work. Proton transfer, neutralization, strong vs weak, and the pH idea in 3D, with an In the real world section.
- [`tests/acids.test.mjs`](tests/acids.test.mjs) — checks the acids lesson’s formulas, connectivity, and model distances against cited values.
- [`demos/06-reactions.html`](demos/06-reactions.html) — How Reactions Happen. Conservation, combustion, decomposition, and a coefficient balancer in 3D.
- [`tests/reactions.test.mjs`](tests/reactions.test.mjs) — checks atom tallies, connectivity, and that page copy has no developer text.
- [`demos/04-molecules.html`](demos/04-molecules.html) — 115 incredible molecules. Category hub, teaching cards, and ball-and-stick models.
- [`demos/04-molecules/molecules-data.js`](demos/04-molecules/molecules-data.js) — the hundred entries (id, name, formula, category, teaching sentence, structure mode).
- [`demos/04-molecules/geometries.js`](demos/04-molecules/geometries.js) — coordinates for the ball-and-stick set.
- [`tests/molecules.test.mjs`](tests/molecules.test.mjs) — checks each model’s formula against its atoms, and each atom’s valence.
- [`assets/periodic-table-data.js`](assets/periodic-table-data.js) — Z 1–118 (symbol, name, category, atomic mass, neutrons, period, group).
- [`NOTES.md`](NOTES.md) — chemistry rules, ladder, ethanol geometry, molecule gallery, and craft notes.

Query params (either HTML page):

- `?el=C` / `?z=6` — open that element on the Atom stage
- `?embed=1` — chrome-less stage (defaults to C if no el/z)
- `?still=1` — static pose (also respects `prefers-reduced-motion`)

## Checks

Formula and data checks must pass before a release. They import the same geometry the pages draw, and each check names its source and tolerance. A failing check fails the Docker build, so Railway will not deploy.

```bash
npm test
```

## Local

```bash
python3 -m http.server 8877
```

Open http://localhost:8877/

## Stack

- three.js r170, local import map (`assets/vendor/three`)
- Google Fonts: Bricolage Grotesque, Instrument Sans, Space Mono
- No backend
- Public site: GitHub Pages at https://seethesystems.com/how-atoms-work/
- Railway (nginx static) is a deploy preview, not the featured link
