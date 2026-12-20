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
