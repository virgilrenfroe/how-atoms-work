# Applied pieces 06, 05 and 04: rebuild plans

Plans only, for review before any building. Each piece keeps the house rules: InstancedMesh for anything
repeated, phone DPR ≤ 1.5, a reduced-motion still pose, context-loss and pageshow handling, a 1200×630
share image rendered from its own scene, and known-answer tests with sources. Red is used for one thing only.

## 06 · Airbag (lesson 06, reactions)

- **Scene.** The driver's corner of a car cabin, seen from the passenger side at shoulder height:
  dash with instrument binnacle, steering wheel on its tilted column, windscreen edge, door card, and a
  seated crash-test dummy (yellow/black hip and head targets) wearing a three-point belt. Behind it, a
  pale crash-wall backdrop with a faint 10 cm grid, kept low-contrast.
- **Hero object.** The steering-wheel hub module: its cover splits on tear seams, the inflator canister
  sits behind it, and the fabric bag unfolds toward the dummy's chest.
- **Idle loop (about 8 s).** A slow-motion replay with an on-screen clock: 0 ms sensor trip, 2 ms
  ignition, the hub cover splits, and the bag fills to full volume at 30 ms while the dummy has barely
  begun to move; hold 1.5 s, deflate through the vent, repeat. A time bar reads "slowed about 250×".
- **Red accent.** The N₂ molecules streaming out of the inflator into the bag. Nothing else is red
  (button and readouts in ink).
- **Instanced parts.** N₂ molecules (two-sphere dimers, up to ~1,500 desktop / 600 phone, each dot a
  fixed number of moles); NaN₃ pellets in the inflator; the grid tiles of the backdrop; belt webbing
  stitch marks.
- **Numbers kept.** 2 NaN₃ → 2 Na + 3 N₂; 125.4 g azide → 2.89 mol N₂ → bag volume from PV = nRT at the
  existing tested temperature and pressure; the 44.3 g figure stays. The bag mesh's volume will be
  checked against the computed litres in a test (mesh volume within 5 %).
- **Honesty.** Note that modern inflators mostly use other propellants (already in copy); the bag
  shape is simplified; the time is slowed and labelled.

## 05 · Breath tester (lesson 05, ethanol)

- **Scene.** A real handheld fuel-cell breathalyzer on a desk, cut away along its length like a
  service-manual drawing: disposable mouthpiece, breath tube, the sample piston chamber, the fuel cell
  (two platinum-black discs on either side of a porous electrolyte wafer), the wire pair to the
  circuit board, and the LCD reading BrAC.
- **Hero object.** The fuel cell, shown big in the cutaway: grey-black platinum discs with the wafer
  between, the anode side facing the sampled breath.
- **Idle loop (about 9 s).** A breath flows in through the mouthpiece; the piston pulls a fixed 1 mL
  sample into the cell chamber; ethanol molecules land on the anode disc and are oxidized to acetic
  acid; electrons run out along the wire to the meter as a red stream while H⁺ crosses the wafer;
  the current trace on the LCD rises and falls, and the reading settles (for example 0.040 g/210 L);
  the chamber purges and the loop repeats.
- **Red accent.** Electron flow on the wire to the meter (a stream of red dots), and nothing else.
- **Instanced parts.** Ethanol molecules (ball-and-stick, a few hundred), water/air molecules in the
  breath (sparse, grey), H⁺ crossing the wafer, electrons on the wire, and the grille holes of the
  case.
- **Numbers kept.** The existing tested chain: 8.27 nmol ethanol in the sample, 4 electrons per
  ethanol → 1.99 × 10¹⁶ e⁻ → 3.191 mC; and the "same electrons, twice the current" point stays in the
  phone idea box.
- **Honesty.** The cutaway is a generic design, not any one brand; molecule counts are scaled and
  labelled; electron speed on the wire is drawn, not real drift speed.

## 04 · Molecular-sieve dryer (lesson 04, molecules)

- **Scene, three linked levels.** (1) A packed dryer column on a gas skid: a steel tower with a
  window showing 3 mm sieve beads, wet gas in at the bottom, dry gas out at the top. (2) A zoom box
  into one bead, then into one pore. (3) The hero: a real zeolite 3A (LTA) cage window.
- **Hero object.** The 8-ring window of the LTA α-cage, built from the real framework (Si/Al
  tetrahedra as small linked units, O bridges), with a K⁺ ion sitting in the window and narrowing
  the opening to about 3 Å; an Å scale bar beside it.
- **Opening state, within 1–2 s.** Molecules already arriving at the window: H₂O (2.65 Å kinetic
  diameter) and NH₃ (2.6 Å) slip through into the cage, CO₂ (3.3 Å) and CH₄ (3.8 Å) bounce off the
  window. Counters for "inside the cage" start moving immediately, never all zero.
- **Idle loop.** A continuous stream at the window; the cage slowly fills with water; when the
  counter reaches its capacity the column view shows the bed's wet front moving up, then the loop
  regenerates (heat, water leaves) and starts again.
- **Red accent.** The K⁺ ion in the window that sets the size cut, and nothing else (buttons in ink).
- **Instanced parts.** Beads in the column (thousands, packed), framework T-atoms and O-atoms of the
  cage, gas molecules of each kind, and the water collected inside.
- **Known-answer tests.** Kinetic diameters (H₂O 2.65, NH₃ 2.6, CO₂ 3.3, CH₄ 3.8 Å; Breck, *Zeolite
  Molecular Sieves*, 1974) against the 3A effective aperture (about 3 Å); the pass/bounce rule must
  match each species; the column's water capacity from the existing tested figure.
- **Honesty.** The cage is a single window drawn from the real topology, not a full unit cell;
  molecules move far faster in reality; the kinetic-diameter cut is a simplification (shape and
  polarity matter too) and the copy says so.
