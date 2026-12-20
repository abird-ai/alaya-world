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
  a closed set loops. For an open set, `ends` trims only the first path:
  `from` and `to` must be nodes on its first and last ways respectively.
  Check junctions and endpoint order against the actual pack.
- Waterfront groups `scenic`, `promenade` and `coastTrack` use distinct
  way IDs, not display names. A cycleway may also have a deck role.
- `airport.aisle` measures setbacks from the front and rear of east- and
  west-facing halls. After projection the north line must increase in z,
  the south line in x.
- A footprint matches the first vertex and vertex count, not a nearby
  building. Edge and cut indices start at zero. Model angles are radians;
  bus dwell and interval are seconds, cruise is metres per second.
- `downtown` binds each way to its footprint. List the eight market
  spokes in ring order. The temple starts on the edge from its first
  vertex to `second`. ION uses the podium height, not the tower height.
- [Beach and anchorage](../src/city-coast.ts) indices use the full
  mainland ring, increasing east to west. Each reach is [start, end]
  or [start, end, rock tip]. Leave gaps for piers and inlets. Verify
  both axis marks and the jetty channel against the selected pack.
  Offshore stations must decrease in x. Rows run west for `run` metres;
  `depth` and `spread` measure seaward distance, not water depth.
- In `coast`, match park and mainland separately. Pair each open shelter
  with its replaced footprint. Jetty half-width, head half-depth and
  transverse reach share one centreline. Rod offsets must fit the head.
  Arcade `open` lists serving edges; signs use [edge, metres along].
  Terrace roofs use [first vertex, last vertex, high edge in metres].
  Market hips span vertices a to b with optional fractional cuts (0 to 1).
  The first sets building height; a four-sided annex can use its own depth.
- `hill.terraces` is a rectangular height grid, north to south with
  rows running west to east. Use pitch-aligned origins, zero outer edges
  and a level cell enclosing the well. Its four corners set the stair rise.
  Keep the summit enclosure separate from the park ring and gate footprint.
- `reservoir.dam` follows the mapped way from start to end. Leave a flat
  crest between the two ramps, after the lead-in and before the lead-out.
  Measure benches and spillway along the crest. Measure lip and wet toe
  towards the water; half-width and bank toe towards the lawn.
- `lakeside` accompanies `reservoir` and `bandstand`. Use tee and green
  points, half-width and signed midline bend for each fairway. Crest
  boards reference a place and sit along the dam, offset towards the bank.
  Other boards use their own text and point. Bearings are compass degrees.
  The jetty axis runs from land to water. Buoys run west at each interval,
  rows south at each spacing. Keep the lily channel open.
- `fort` accompanies `hill`. Match buildings to solid rings and place
  arches independently. Tablet walls and hedges run from start to end.
  The approach uses eastings for the west cut, east branch and split.
- `botanic` selects the park, beds, lakes and landmark buildings. Use
  north/south limits for palm rows and arbors. Keep planting clear of
  the valley, entrances and specified sightlines. Bird and kayak angles
  turn from east towards south. Colours use `#rrggbb`.
- `marina` selects the connected waterfront as one unit. Shore marks
  pair a ring index with its exact vertex. Edge and canopy ranges stop
  before the last edge. Frontage frames run from vertex `edge+1` to `edge`.
  Vault pairs and cuts index the original building ring.
- `marina.water` paths are closed scenic laps. Supply 4–64 control points
  in order, 5–500 m apart including the closing leg. Do not repeat the
  first point. Speed is m/s, one crew or dinghy per colour.
- Reflection uses a point and unit normal for the hotel, and a constant
  x for the opposite skyline. Fade along z from north to start and end
  to south. In view zones, `full` and `end` are distances in metres
  from a point, the basin rectangle or the reservoir sight line.
- Helix spiral stations use metres along the deck. Its ramps and the
  Bayfront crossings use map z coordinates. Parkway bearings follow the
  channel on z, the basin and river on x. Grade endpoints use the same axes.
- The bridge path runs east from the roof to the gardens. Supply one
  street way per leg, except the indoor crossing (`null`). Set `groundFrom`
  to the x where ground-level walkers can join the garden steps, between
  path points 5 and 8 (zero-based, end excluded). Group concentric
  Supertree rings by tree. Terrace stations use metres along the promenade.
- Planting grids sample one candidate per step, starting at the northwest
  corner plus inset, with jitter inside the cell. Keep each grid within
  40,000 candidates. Changing its extent changes the planting sequence.
- [Peninsula](../src/city-peninsula.ts) binds the relief grid, terrain
  cuts, two crossings, harbor, frontage districts and skyline together.
  Grade samples are unique grid vertices, with height in decimetres.
  `ocean` fades swell from west to east.
  Beaches and Mission use x = origin.x + slope × (z − origin.z);
  Haight swaps x and z. Widths are measured across the corresponding axis.
- Keep the east walk separate from the other deck ways. Check portal
  nodes, rails and heights at both ends. The bay anchor is a distance
  from the start along the span. Boat rows advance by `step` per vessel;
  colors repeat in order. Angles and turns use radians.
- In `peninsula.districts`, `center` places a model; `focus` centres the
  visibility window. Planting clearings use half-extents.
- Compare the resulting snapshot before selection. Check referenced packs,
  locators, ground, visuals and rights separately. Successful compilation
  does not grant a runtime capability, a Live room, or publication.
