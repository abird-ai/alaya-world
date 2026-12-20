# @alaya/sdk · local authoring core

Private source package, not a published dependency. Import from
`src/index.ts`. With the root's locked dependencies installed, run
`bun test` and `bun run build` here. No atlas, host or renderer required.

- Use local XZ metres in one frame. The owning kit supplies the height datum.
- `compileDeck` checks the grade, its unit axis, coverage, contact rule
  and landings. Stations are signed dot products, not path indices.
  Use a ramp between two heights, a raised crossing with eased ends, or a
  crowned span with graded approaches. See [a local ramp](tests/deck.test.ts).
- Resolve the ordered alignment in the kit or target. Reject the entire
  binding if node count, ends or landing lengths disagree. A shore strip
  does not erase walls; a span leaves its terminal approaches open.
- `tiers` checks a bounded stack of local solids and finishes. Assign
  source identities and choose any geographic footprint outside the core.
- [`compileStructure`](src/structure.ts) admits an ordered visual model:
  boxes, wall faces, lofts, domes, rods, panels, rims and swept eaves.
  Use local metres, radians, integer RGB or named kit paints. Refer to an
  existing outline with `{scale:1}` or author independent contours.
  Corresponding contours have the same vertex count. No contact, asset
  lookup or execution implied. Maximum 768 parts and 8,192 surface units.
  See [a lantern without a map](tests/structure.test.ts).
- [`compileSpan`](src/span.ts) places self-contained Structure 1 models
  along a straight line. Station is measured from the start; model X
  points right, Z follows the line. Use numeric paints and local boxes,
  rods, panels or closed polygon lofts. The model centre is the mount.
  A graded layer samples its named deck at the centreline station before
  applying lift. A footing extends from an absolute bottom to the layer.
  The target must resolve the deck ID and both axis points together.
  Runs repeat at explicit stations; the 65,536-unit surface budget counts
  every placement, including close details and paired suspension cables.
  See [a local trestle](tests/span.test.ts).
- [`compileSweep`](src/sweep.ts) stations a curved path (≤500 m, 2–256
  points) for a named deck. Rail limits and cuts use distance along the
  polyline, not grade stations. At up to 32 ordered interior joints,
  specify a platform depth along the normal (side +1 uses `(uz,-ux)`).
  The mouth spans twice the half-width. Keep mouths apart and inside
  the rails. The inset stops contact short of the rounded rim.
  See [a gallery without an atlas](tests/sweep.test.ts).
