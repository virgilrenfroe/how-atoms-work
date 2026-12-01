# How Atoms Work

Intro chemistry · atom structure → nucleus → quarks → Standard Model atlas.

**Live:** https://seethesystems.com/how-atoms-work/


Railway is a deploy preview only, not the public share link: https://how-atoms-work-production.up.railway.app/

Static three.js lab. Open any element from hydrogen through oganesson and walk one ladder: Atom → Nucleus → Quark, then a door into a separate Standard Model atlas room. Shells and orbitals stay on the Atom readout. They are not extra zoom stages.

The page is a split: the periodic table is one panel, the atom stage is the other. The WebGL view never sits under the tiles. Inside the stage, a floor grid drops away in the nucleus and rises on the atlas. Type is Bricolage Grotesque, Instrument Sans, and Space Mono. Counts, family colors, B2 electrons, satin nucleons, and the ladder are unchanged.

The molecule gallery is the same kind of split. Categories and names stay in one column. The model or the teaching card stays in the other. Ethanol remains its own page and is linked from the atom-room header and from the history group.

## Layout

Same layout as Seen Geometry:

- `index.html` — the hub (periodic table and atom builder)
- `demos/` — the lessons (`acids/`, `bonds/`, `molecules/`, `reactions/`, `shape/`, `ethanol.html`, `periodic-table-atoms.html`)
- `applied/` — See it applied pieces, one per lesson
- `assets/` — shared CSS and JS (`theme.css`, `sts-system.css`, `tilt.js`, element data) and `assets/vendor/three`
- `tests/` — known-answer checks; `npm run check` (`node tests/check-all.mjs`) must pass before a deploy
- Old lesson URLs (`acids/`, `bonds/`, `molecules/`, `reactions/`, `shape/`, `ethanol.html`, `periodic-table-atoms.html`) are redirect stubs to `demos/`

## Demos

- [`index.html`](index.html) — homepage. Full H–Og periodic table and the WebGL drill-down.
- [`demos/periodic-table-atoms.html`](demos/periodic-table-atoms.html) — the same lesson at the source filename.
- [`demos/ethanol.html`](demos/ethanol.html) — Intro chem · molecular structure / bonding. Satin ethanol, C₂H₆O, anti conformer.
- [`demos/bonds/index.html`](demos/bonds/index.html) — How Atoms Bond. Ionic (Na + Cl → Na⁺ Cl⁻, rock-salt cell), covalent (H₂, CH₄, O₂, N₂), and polar covalent (H₂O) in 3D, with an In the real world section.
- [`tests/check-bonds.mjs`](tests/check-bonds.mjs) — checks the bond lesson’s formulas, bond orders, distances, and salt cell against cited values.
- [`demos/shape/index.html`](demos/shape/index.html) — How Molecules Shape. VSEPR shapes in 3D (CO₂, SO₃, CH₄, NH₃, H₂O).
- [`tests/check-shape.mjs`](tests/check-shape.mjs) — checks VSEPR domain counts, formulas, and model distances and angles against cited values.
- [`demos/acids/index.html`](demos/acids/index.html) — How Acids and Bases Work. Proton transfer, neutralization, strong vs weak, and the pH idea in 3D, with an In the real world section.
- [`tests/check-acids.mjs`](tests/check-acids.mjs) — checks the acids lesson’s formulas, connectivity, and model distances against cited values.
- [`demos/reactions/index.html`](demos/reactions/index.html) — How Reactions Happen. Conservation, combustion, decomposition, and a coefficient balancer in 3D.
- [`tests/check-reactions.mjs`](tests/check-reactions.mjs) — checks atom tallies, connectivity, and that page copy has no developer text.
- [`demos/molecules/index.html`](demos/molecules/index.html) — 115 incredible molecules. Category hub, teaching cards, and ball-and-stick models.
- [`demos/molecules/molecules-data.js`](demos/molecules/molecules-data.js) — the hundred entries (id, name, formula, category, teaching sentence, structure mode).
- [`molecules/geometries.js`](molecules/geometries.js) — coordinates for the ball-and-stick set.
- [`tests/check-molecules.mjs`](tests/check-molecules.mjs) — checks each model’s formula against its atoms, and each atom’s valence.
- [`assets/periodic-table-data.js`](assets/periodic-table-data.js) — Z 1–118 (symbol, name, category, atomic mass, neutrons, period, group).
- [`NOTES.md`](NOTES.md) — chemistry rules, ladder, ethanol geometry, molecule gallery, and craft notes.

Query params (either HTML page):

- `?el=C` / `?z=6` — open that element on the Atom stage
- `?embed=1` — chrome-less stage (defaults to C if no el/z)
- `?still=1` — static pose (also respects `prefers-reduced-motion`)

## Checks

Formula and data checks must pass before a release. They import the same geometry the pages draw, and each check names its source and tolerance. A failing check fails the Docker build, so Railway will not deploy.

```bash
npm run check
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
- Railway (Caddy static) is a deploy preview, not the featured link
