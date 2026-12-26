# Offline district extraction

From the World root, with Python 3.13, pyosmium 4.3.1 and Shapely 2.1.2
(GEOS 3.14.1):

```sh
python3 -B tools/world_extract.py spec.json maps/source.json input.osm.pbf maps/map.jsonl.gz
```

- Supply one regional district spec, not a city list. Uses WGS84 `lat`, `lon`
  and `east` (metres per degree longitude). The square extends 1,750 m each
  way; coordinates are integer centimetres east/south, 111,180 m/° south.
- Supply the reviewed local PBF. The extractor checks `sha256` and the exact
  PBF header `timestamp` against the notice. No download or update. Keep the
  original `source` URL, `credit` and `license` for the [district packer](../tools/world_district.py).
  The derived database remains © OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), not MIT.
- Use a fresh output path in an existing directory. The gzip contains ordered
  [street rows](../tools/world_streets.py), not packs. Pass `maps/` with the
  notice and `map.jsonl.gz` to the packer. Keep inputs and checks regional.

## Optional `extract` object in source.json

- `profile`: `"coast"` (default) intersects all mapped water with the square,
  cuts short channels to islands, and closes directed coastline ways against
  the boundary. Sea is on the right; subtract mapped basins before emitting
  synthetic `water` ID 0. `"inland"` uses only mapped areas, preserves
  contained polygons without intersection and splits islands vertically.
  Use the original profile even away from the sea: vertex order affects packs.
- `wet`, `dry`: arrays of `[x, z]` points in local cm. Water must cover all
  wet points and touch none of the dry points.
- `bridges`: OSM way IDs. Each must have a `bridge=yes` road run crossing
  the same connected water polygon. Checks inspect the output, not access
  rights or physical deck support.

Roads keep in-bounds node runs. Buildings and parks use exterior rings;
water restores mapped relation holes before splitting into single rings.
Edge features and incomplete coastlines need regional review. Extraction
does not establish walkability, survey accuracy or publication rights.
