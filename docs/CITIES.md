# City selections · schema 1

`alaya-world --workspace <region> city <district>` writes a JSON selection
to stdout. In the SDK checkout use `bun src/cli.ts` in place of
`alaya-world`. The SDK equivalent is `workspace(root).city(district)`.
No application checkout, network, regional scripts or account required.

- Edit `districts/<district>/city.json` and `places.json` (64 KiB each).
  See [the reader](../src/city.ts) for the supported fields.
- The city owns the WGS84 window, local grid, traffic side, speed units,
  reviewed pack sizes and digests, artwork parameters and map display order.
  Pack roles name data, not arbitrary paths. Keep the source notice with
  each database. A changed street selection requires fresh physical review.
- Each place has a stable ID, display name, relative address and one
  entrance: a view and bearing, named road, compiled walk key or reference
  to a direct start. Only the city has the empty relative address.
  Atlas centres are not starts. Bearings are degrees clockwise from north;
  camera pitch is radians, lift and distance are metres.
- Use a local place ID for an area or guide reference. Use aliases for
  durable old links. Labels and camera presets are data, not scripts.
- To include a local layout, declare `"layout": "layout.json"` in `city.json`
  and add that file alongside it (64 KiB). The SDK equivalent passes the
  parsed layout as the fifth argument to `compileCity`. No other paths.
- [Layout 1](../src/city-layout.ts) uses the exact street frame, x east,
  z south in metres. Ways use map IDs; node offsets use the selected road
  pack's local node indices. A trail path is an ordered list of ways or a
  reference to a reviewed way group in the city. Only the first path of
  a closed set loops. Check junctions against the actual pack.
- A footprint matches the first vertex and vertex count, not a nearby
  building. Edge and cut indices start at zero. Model angles are radians;
  bus dwell and interval are seconds, cruise is metres per second.
- In `coast`, match park and mainland separately. Pair each open shelter
  with its replaced footprint. Jetty half-width, head half-depth and
  transverse reach share one centreline. Rod offsets must fit the head.
  Arcade `open` lists serving edges; signs use [edge, metres along].
  Terrace roofs use [first vertex, last vertex, high edge in metres].
  Market hips span vertices a to b with optional fractional cuts (0 to 1).
  The first sets building height; a four-sided annex can use its own depth.
- In `districts`, `center` places a model; `focus` centres the visibility
  window for a long or offset feature. Planting clearings use half-extents.
  Check rails and approach heights against both bridge ends.
- Compare the resulting snapshot before selection. Check referenced packs,
  locators, ground, visuals and rights separately. Successful compilation
  does not grant a runtime capability, a Live room, or publication.
