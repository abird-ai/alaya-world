# Studio · local district studies

Offline authoring for **one flat outdoor district** at a time. The geography
and starts compile as [City 1](CITIES.md); the drawing is a separate local
review input. This is not a published SDK contract or an arrival approval.

## Inputs

- A registered country workspace with `region.json`, `sources.json` and
  `districts/<slug>/`. Keep the recipe, reference notes, rights and map
  provenance with that district. Never include photos in an export.
- `district.json`: `slug`, `name`, WGS84 `lat`, `lon`, `east` (metres per
  degree longitude), `countryCode`, IANA `timeZone`, `traffic` (left or
  right), `speed` (km/h or mph), optional home `aliases`.
- `source.json` and the matching local OSM PBF. Follow [extraction](EXTRACTION.md);
  latest URLs rotate. Retain © OpenStreetMap contributors, ODbL 1.0 and
  offer the derived geography separately from the art. Do not commit
  extracts, generated packs or temporary workspaces.
- `district.py` exports `draw(v)` and may use local helpers. **It is code.**
  Review first. Run only in a disposable, unprivileged, networkless sandbox
  without credentials or host workspace access. Mount only the interpreter,
  [tool](../tools/world_studio.py) and district read-only, with a private temp
  directory. Bound time, memory and output; capture only stdout to a fresh
  `study.json` outside the sandbox. Python isolated mode alone is not a sandbox.

```sh
# Inside the authoring sandbox; /district is the individual district.
python3 -IB /world_studio.py /district
```

## Prepare the review

From the World root, with the dependencies in [extraction](EXTRACTION.md) and
the built CLI. Set `REGION`, `SLUG`, `PBF` and a fresh absolute `OUT` containing
only the reviewed `study.json`. Use a staging area, not the source checkout.

```sh
set -eu
D="$REGION/districts/$SLUG"
mkdir "$OUT/maps" "$OUT/assets"
cp "$D/source.json" "$OUT/maps/"
python3 -B tools/world_extract.py "$D/district.json" "$OUT/maps/source.json" "$PBF" "$OUT/maps/map.jsonl.gz"
python3 -B tools/world_district.py "$D/district.json" "$OUT/maps" "$OUT/study.json" "$OUT"
cp "$REGION/region.json" "$REGION/sources.json" "$OUT/source/"
bun dist/alaya-world.js --workspace "$OUT/source" assemble "$SLUG" "$OUT/inputs" "$OUT/assets/$SLUG"
```

- Check the emitted row and pack identities. For a Studio-capable local
  consumer, put the exact `study.json` beside the assembled body and add
  `studio` (lowercase SHA-256 of those bytes) to the corresponding local
  selection row. Never append the recipe. Ordinary City 1 does not read it.
- The [packer](../tools/world_district.py) clips coverage to ±1,750 m, cuts
  edge-connected water from the land and separates ponds and parks. At
  most 12,000 mapped trees, nearest first if over budget. Elevation,
  multi-level routes, public access and terrain are not inferred.
- Verify every start on the actual scene. Walk across joins in both
  directions, including after a window shift. Check rails and shore edges,
  camera clearance, silhouettes and material response in daylight and at
  night. Assembly alone does not exercise these.

## Drawing vocabulary · schema 1

Metres east/up/south, ground at Y=0. `xy(lat, lon)` gives district X,Z.
`at(x, z, angle=0, y=0)` nests a local frame; radians turn +X toward +Z.
Coordinates round to millimetres. Angles in drawing tuples are radians.

- `box`, `beam`, `face`, `tube`: centred boxes, endpoint beams, four-corner
  faces and tapered vertical drums. Integer sRGB colour; material 0–9:
  matte, glass, metal, light, masonry, timber, paving, night wash, grass,
  rock. ≤16,000 commands, ≤110,000 triangles, ≤3 MiB total drawing data.
- `clear` replaces mapped context; `solid` supplies collision. Explicit
  `deck(a, b, half)` provides level walking support between X,Z endpoints,
  0.5–10 m half-width, 0.1–400 m long. Graphics alone grant no access.
  ≤128 clearings, 1,024 solids, 64 deck strips.
- ≤512 trees, 40 lights, 128 signs, 16 groups of 1–4 people. `group` and
  `view` take headings in degrees clockwise from north. Use 1–12 distinct
  public starts; pitch in radians, positive down. First view opens the
  district. The ordered keys, labels, coordinates and lenses must match
  the selection.
