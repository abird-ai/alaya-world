# City selections · schema 1

`alaya-world --workspace <region> city <district>` writes a JSON selection
to stdout. In the SDK checkout use `bun src/cli.ts` in place of
`alaya-world`. The SDK equivalent is `workspace(root).city(district)`.
No application checkout, network, regional scripts or account required.

## Compose a selection

The dev.20 layouts compile the Helix shore strip and the east span
approaches into [Deck 1](../packages/sdk/README.md). Author the measured
ends in path order, not north-to-south order. Review the corresponding
road pack together with the layout; the count includes inserted joins.
Earlier experimental layouts require their matching client and compiler.

Use the local dev.118 tool. `city` checks one district. `catalog` checks the
set, including pack roles, duplicate asset keys, place IDs and routes:

```sh
alaya-world catalog ../alaya-world-sg singapore ../alaya-world-us san-francisco
```

- The SDK equivalent is `cityCatalog([workspace(root).city(district), …])`.
  Supply 1–32 selections in display order. The result is catalog schema 1,
  keyed by city ID. Paths to workspaces never appear in it.
- `alaya-world --workspace ../alaya-world-sg package singapore > sg.bin`
  emits one City 1 body (`cityPackage(workspace(root).city(district))`):
  compact UTF-8 JSON, no trailing newline. Same bytes as
  `JSON.stringify(catalog.cities.singapore)`. Review the body and its
  SHA-256 together. The application selects the digest, never a regional URL.
  The review file is not a network object. Use a matching dev.57 host
  for Area 1. Earlier hosts require their original unsplit selections.
- `alaya-world --workspace ../alaya-world-sg areas singapore` reports
  `key`, `bytes` and `remaining` for each immutable part and the shared root.
  Same projection as release packaging, no geography files required.
- **Area 1:** omit `areas` for one small city body, or declare ownership
  in `city.json`, e.g. `"areas":{"old-port":["layout.harbor","art.details.pier"]}`.
  Use stable `<city-key>/<local-name>` IDs: lowercase ASCII words and digits,
  start with a letter, single hyphens, ≤48 characters per area name. Prefer
  recognizable neighborhoods. Split out a smaller named place or use
  `old-port-east` if needed. No ordinal chunks or automatic rebalancing.
  The example illustrates paths; only existing compiled groups are valid.
- Assign a whole object or array under `layout` or `art` once. No indices,
  overlapping claims or duplicate geometry. Keep a crossing and its contacts
  together. Shared resources, coordinates, guides and routes stay in the root.
  Up to 32 areas, each with 1–64 paths. The root and each area must separately
  fit **512 KiB (524,288 compact UTF-8 bytes)** including metadata.
  `areaParts(city)` returns the exact keyed bytes. A preview cannot reassign
  fields. Review a new selection to add an area or move a boundary.
- Omit `scene` or use `streets` for flat streets, buildings, trees and
  street detail. Supply roads, context and detail packs in one frame;
  no court walks. Start without a layout or extra packs. Optional features
  below include relief or a [local service](#a-local-bus-service), not both.
  Use `art: {}` if no facades.
- `estuary` and `relief` select supported assemblies, not a city ID.
  Bind a complete frame-matched layout and reviewed packs. Recompile
  these local drafts together. No module paths or regional code.
  Keep `singapore`/`sg` and `san-francisco`/`sf` paired; the original
  scene names remain aliases only for those identities.
- Estuary 1: bind each role (`promontory`, `apex`) to a distinct court
  destination in `estuary.walks` and a local place in `estuary.guides`.
  Several entrances can resolve to the same role. The guide names the
  one used for the map label and Share. Match the promenade guide, coast
  and crossing to the selected guide and labels. Omitted guide bindings
  default to the role IDs until pre-dev.38 sources leave support.
- Include coastal and Marina trails, landing nodes and path groups.
  [Bus service](#a-local-bus-service) is optional from dev.98.
  Use at most one correction per Marina or upper deck way.
  Corrected widths must match the crossing design. Without a correction,
  the selected pack itself must supply that width; verify in the app.
  Window ranges, widths, finishes, dash and rail spacing, rider lanes,
  stage offsets and instrument limits cannot grant access.
- Relief: pair the grid and suspended deck with a local bridge label
  and ordered scenic lanes. Keep their start and end margins beyond
  the visible run. These rows neither enable driving nor change grade.
- Compilation never installs a city. Review physical compatibility,
  database notices and art rights separately.

## Inspect Earth cells

Local inspection only. No street packs, generated files or published
sectors required. From the World checkout:

```sh
bun src/cli.ts --workspace ../alaya-world-sg cells singapore 15
bun src/cli.ts --workspace ../alaya-world-us cells san-francisco 15
```

`cityCells(workspace(root).city(district), level)` groups compiled place
points by cell. Each group gives its key, geographic origin and offsets
from that origin in east/up/south metres. A place can have both a map
`center` and a `view` or street `approach`. Resolve `unresolvedStarts` from
walk or road geometry; **never** substitute the map centre. Point samples
are not footprints, availability, ownership, safe landings or fetch keys.

### Grid operations

```ts
import {earthGrid, earthCoverage, earthFrame, earthPosition} from '@alaya/world';

const point = {lat: 1.3, lon: 103.8};
const cell = earthGrid.locate(point, 15); // '1301012001231200'
const nearby = earthGrid.intersect(point, 390, 15);
const local = earthFrame(earthGrid.center(cell)).toLocal(earthPosition(point));
const selection = earthCoverage(nearby);
selection.neighbors(cell); // only selected cells with a shared edge
```

- [Earth grid](../src/earth/grid.ts): WGS84 geodetic degrees, latitude ±90,
  longitude ±180. Use the ellipsoid **normal** on the unit sphere. The
  poles have one meridian; ±180° coincide. Dominant axis selects a face
  (+X, +Y, +Z, −X, −Y, −Z). Ties prefer X, then Y, then Z. Quadratic
  face spacing reduces area variation. Internal edge ties go to the high
  index; the outer edge stays on the selected face.
- `address(cell)` ↔ `key({face,level,i,j})`. A string of 1–31 digits:
  face then one quadrant per level, most significant first, digit =
  i bit + twice the j bit. Preserve leading zeroes. Prefixes are ancestors,
  not regional paths. These are **not** S2 IDs. `parent` stops at a face;
  `children` stops at level 30. `neighbors` returns −i, +i, −j, +j order,
  folding and reversing offsets across oriented seams. No diagonals.
- `bounds` returns four corners in winding order, joined by great-circle
  arcs. `intersect(point, radiusMetres, level)` tests a closed spherical
  cap, including edge and vertex contacts. Radius uses the mean sphere
  (6,371,008.8 m), not an ellipsoidal survey distance. A zero-radius
  query may touch several cells; `locate` always chooses one.
- `earthCoverage(leaves)` accepts distinct, non-overlapping keys at mixed
  levels. `at(point)` returns the covering leaf or `undefined`.
  `neighbors(leaf)` walks only touching branches, including finer leaves
  on another face. Merge object references **before** indexing. Cap and
  neighbor queries refuse more than 4,096 results rather than truncate;
  an excessive edge walk also fails. Coarsen or partition the selection.
- [Frames](../src/earth/frame.ts): `earthPosition(point, height)` and
  `earthFrame(point, height)` use Earth-centred, Earth-fixed metres and
  WGS84 ellipsoidal height (default zero). Local up includes curvature
  relative to the origin; it is not terrain height. Preserve each pack's
  own projection, vertical datum and support. See [seam tests](../tests/earth.test.ts).

## Compile sparse sectors

Local inspection, **not** a published format or an application
distribution. Use the same reviewed inputs as [assemble](#assemble-an-offline-distribution)
and a fresh output directory:

```sh
alaya-world --workspace ../alaya-world-sg sectors singapore "$geography" "$out"
```

`workspace(region).sectors(district, geography, out)` validates the entire
selection first. It writes unique content to `objects/<sha256>`, writes
`sectors.json` last and returns counts and byte costs. Keep the output
in ignored scratch. Do not use a region-provided program or issue a
network request to resolve a reference.

```text
sectors.json · one City 1 digest, grid and walk frame
├─ base + areas      exact Area 1 objects; resident lists unplaced groups
├─ assets            geography, optional walk map and guide images
└─ index             prefix pages → occupied sector objects
                       ├─ roads / features / trees → packed row numbers
                       └─ areas → named assembly slots
```

- [Street envelopes](../src/sectors/street-cover.ts): take full SGR1 polylines,
  SGC2 rings including tower extents, and trees. Use broad local bounds
  with width allowances, converted to conservative spherical caps. Keep
  original row numbers, not just OSM IDs: a way can have several records.
- [Assembly envelopes](../src/sectors/compile.ts): bind whole groups by
  surveyed fields, paths and site extents, including both bridge banks.
  No inferred ownership from map labels. The base, unplaced groups and
  separate pack dependencies stay required. Local footprints do **not**
  qualify unloading, distant visibility, collision or traversal.
  The owners of `layout.airport` and `art.drawings.terminal` share one
  rotated survey envelope, even when one is in the root. Group the
  terminal, apron, airframe and atrium drawings, paints and dedicated
  mounted model bodies with the terminal drawing. Keep shared models,
  display placements and required site data available at startup.
- [Packing](../src/sectors/builder.ts): begin at Earth level 11. Above 64 KiB of
  actual compact UTF-8, refine touching quadrants down to level 17. Keep
  members common to all four at the parent. A sector can have descendants;
  this is not a non-overlapping leaf list for `earthCoverage`. Index pages
  store at most 128 entries and skip unary prefixes. Directory, each page,
  each sector and each Area 1 object must fit 512 KiB including envelopes.
  A dense unsplittable body above the ceiling fails the entire compile.
- Bound one selection to 900,000 packed rows, one million envelopes,
  eight million placement visits, 16,384 objects and 192 MiB of unique
  object bytes. Geography and pictures also retain their individual
  limits. No author-defined dependency edges. These are compiler ceilings,
  not residency budgets.
- For an offline query, follow matching prefixes, including ancestor
  sectors. Union each role's rows and area names **before** binding.
  Verify byte length and SHA-256 against the selected directory and pages.
  Never load one copy of a building per cell. The full unique byte count
  includes the directory, pictures and external packs. It is not the size
  of a browser visit. Changing only paint can replace an assembly digest
  and directory without changing a sector or page.

### Query a mixed-resolution edge

On a [verified candidate](#rejoin-a-complete-candidate), call
[`sectorMembers(directory, readVerified, {lat, lon}, radiusMetres)`](../src/sectors/query.ts).
Supply a synchronous reader of local bytes checked against each reference's
size and SHA-256. A missing matching object must throw, not produce an
empty sector. This is offline inspection, not partial admission.

- Follow every prefix touched by the closed cap. Include matching parent
  sectors as well as finer neighbors. At radius zero an exact edge can
  still require more than one cell.
- The result has four sets: `areas` (including resident names), `roads`,
  `features` and `trees`. Filter the selected atlas by row membership,
  preserving its original order. Do not merge row numbers across roles
  or selections. The [mixed-depth test](../tests/sectors.test.ts) covers
  a coarse neighbor, two fine leaves and an inherited crossing.
- Include the full local tile margin. Query distant scenery separately;
  the walking radius alone does not cover the skyline.

### Project area footprints

For an area-only query over a [verified candidate](#rejoin-a-complete-candidate),
use [`sectorFootprints(directory, readVerified)`](../src/sectors/query.ts)
at build time with the [same checked reader](#query-a-mixed-resolution-edge).
The result maps each area to its occupied cells, including parent sectors;
`null` means always resident. An absent leaf fails the projection.

`sectorAreas(footprints, {lat, lon}, radiusMetres)` returns sorted names
intersecting the closed cap, including resident names. A consumer can
query just selected entries if it already holds every other dependency.
Bind the projection to the same selection. This avoids reading packed
row lists for a drawing lookup; it does not replace the packs, authorize
partial assembly or add a wire format.

## Rejoin a complete candidate

```sh
alaya-world --workspace ../alaya-world-sg rejoin singapore "$out" "$new"
```

- Use the same reviewed region and compiler as for `sectors`. The CLI
  takes the packs, pictures and walk map from **candidate objects**, not
  the original geography directory. It reproduces the expected graph
  locally and checks the directory and every referenced object, including
  index pages and sector leaves. No paths or sizes come from unchecked data.
- The SDK joins the verified root and named areas. The resulting City 1
  bytes must match the regional selection before any output is created.
  A missing or changed dependency fails the whole operation.
- `await workspace(region).rejoin(district, candidate, out)` and the CLI
  produce the same fresh city directory and selection entry as
  [assemble](#assemble-an-offline-distribution). Compare both outputs
  before using the candidate. This is an offline check of the **full**
  selection, not an independent trust source or a partial reader.

## Assemble an offline distribution

```sh
alaya-world --workspace ../alaya-world-sg assemble singapore "$inputs" "$new"
```

- Use the trusted CLI, not scripts from a proposed revision. No network, rendering,
  remote URLs or publication. Supply an explicit directory of approved inputs and
  a fresh destination. Do not use the output directory on failure.
- `packs` names fixed roles: `roads.bin`, `context.bin`, `detail.bin` and the
  selected `buses.bin` or `relief.bin`. Use the exact byte lengths and SHA-256s.
  `images` binds guide image IDs to `places/<id>.jpg` the same way (1 MiB each,
  16 MiB total). Image rights are independent of the regional source licence.
- A city with geographic walks supplies `walks.json`: `districts` maps each role
  to a local district slug; `notices` supplies map credit and scope. Assembly
  compiles those districts, checks the destination and includes the regional
  LICENSE, rather than trusting prebuilt walks from the input directory.
- The output contains compact City 1 `city.json`, its checked files and, if
  applicable, compiled `walks.json`. Stdout identifies the city and walk bytes
  for review. The city body already binds the packs and images. Assembly is not
  acceptance, a physical compatibility check, or a right to distribute assets.

## Author a city

- Edit `districts/<district>/city.json` and `places.json` (64 KiB each).
  See [the reader](../src/city/compile.ts) for the supported fields.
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
  durable old links. Optional `search` strings are local spellings or
  abbreviations, never routes. Labels and camera presets are data, not scripts.

### Visit options

- `visit` selects a view range in metres (500–12,000), [panorama](#panorama-windows),
  trails (`none`, `follow`, `promenade`) and waters (`none`, `ocean`, or the
  original `basin` selection). Plain streets can select open views and
  follow existing trails without a site layout.
- `arrivalCaption`, `coast`, `crossing`, `levels`, `promenade.guide` and
  [`cycle.place`](#cycle-circuits) are local place IDs. Check the corresponding
  layout and walk inputs together. The gallery owns its title, level
  names, descriptions, arrival cue and bridge captions.
- Optional `climate` contains cloud and mist as [winter level, summer
  delta], plus warmth and evergreen strength. Both endpoints must stay
  between 0 and 1. Seasonal appearance never authorizes forecast queries.
- `playlist` orders supported scores with local place captions. A street
  stage selects a song ID, never a URL or script. `listed:false` preserves
  an address without suggesting it twice in the general walk list.
- A selection can request only supported behavior. It cannot name a
  provider, load code, grant a Live room or waive a physical review.

### Ferry crossings

Optional `visit.ferry` (World dev.105+, estuary with launch fleet):
`schema:1`, two `ports` with distinct view `place` IDs and local
`shore` / `head` [x,z] pairs. Keep each start on the last 3–16 m of
a 20–150 m pier. Supply 1–32 intermediate `course` points in sailing
order; check the smoothed path and both shore connections against the
actual pack. Select `layout.parkland` for mapped woodland. Changes to
walkable piers or tree contacts require a new walk frame.

### Winter fairs

Optional `visit.winterFair` (World dev.103+ and matching client). A flat
outdoor event site, installed for the entire selection, not by device date:

```json
{"schema":1,"gate":"bayfront-christmas","stalls":["rings","snowballs","cocoa","waffles","gifts","chestnuts"]}
```

`gate` names a view start aimed along the fair aisle. Reserve a clear
55 m radius centred 48 m ahead of that view. No relief pack or overlapping
landing. The client checks the lot against the selected geography. Keep
each stall once; pairs run left/right from the entrance. Omitting the
field removes the entire site including contact and play. Select together
with its entrance in Solo; existing cities require no changes.

For the larger waterfront layout (dev.104), use `schema:2` and add
`"walk":"christmas-walk"`. This second view faces right across the aisle,
73 m left of the centre and 37.5 m back towards the gate. It must match
the deck approach within 0.75 m. Reserve both spurs and the marker line
in addition to the central lot. The matching client checks dry clearances;
the lights add no access over water or roads. Keep schema 1 for compact
sites without a deck.

### Cycle circuits

Optional `visit.cycle` ([Circuit 1](../src/city/streets/circuit.ts),
dev.102 and matching client). This selects a gold map line, a hint and
steering for **Cycle → Wander**. It adds no surface or access.

- Set `schema:1`. Use a local `place` with a view start on the circuit
  and a heading along it. Check both directions, including the return.
- Set `pace` in m/s: `cycle` above 3 and at most 12 for cycleways,
  `raised` and `shared` each 1–3 for other elevated and surface segments.
  The client retains braking, cornering, vehicle limits and collision.
- `route:"promenade"` reuses the first closed path of `trails.marina`,
  including its offsets. No guide, audience or resident riders required
  for guidance. Removing `cycle` leaves the walking line on the map.
- Or supply `route:{center:{x,z},range,ways}` in local metres. Use 3–32
  distinct SGR1 way IDs in lap order, joined at shared nodes, including
  the last to first join. Keep all points within `range` (1–1,000 m).
  At most 256 distinct nodes; no repeated nodes except closure.
  Only two-way surface cycleways, paths, footways, pedestrian and service
  ways. No limited, no-foot, crossing, bridge or tunnel segments. The
  client checks the packed alignment before activation. Check turns and
  obstructions in Solo. A mapped line is not real-world permission.

Do not mix with the old `visit.promenade.circuit` and
`layout.estuary.activity.pace` pair. Keep older data with its own shell.

### Resident riders

Optional `visit.riders` ([Riders 1](../src/city/streets/circuit.ts),
World dev.106+ and matching client). Set `schema:1` and exactly two
`lanes`, each with `step` (32–500 m spacing) and `speed` (1–12 m/s).
Select `loop`, `track` or both. Each takes a positive `offset` up to
2 m and a `route`:

- `loop`: `"lap"` follows the selected [cycle circuit](#cycle-circuits).
  `"promenade"` uses the closed estuary Marina trail. Or supply a Circuit 1
  `{center,range,ways}` route without selecting cycle guidance.
- `track`: `"coast"` uses the estuary's `layout.groups.coastTrack`.
  Or supply an array of 1–64 distinct positive uint32 SGR1 way IDs.

The client checks actual geometry and clearance. Do not mix with legacy
`layout.estuary.activity.riders`, where `visit.promenade` enables the loop
and `visit.coast` enables the track. Omit both rider fields for no riders.

### Street gatherings

World dev.107+ and matching client. Select `art.gatherings` inline or as
one local JSON component, not in the required directory. For example:

```json
{"schema":1,"wardrobe":"harbour","tracks":true,
 "groups":[[[12,8,90,0,"reader"],[13,8,270,1,"phone"]]]}
```

- [Gatherings 1](../src/city/streets/gatherings.ts): up to 512 groups
  of 2–6 people. Local east and south in metres (±40 km), clockwise
  heading in [0,360), look index 0–15, optional action and outfit.
  Empty groups explicitly select no stationary gatherings.
- Ordinary actions: `stand` (default), `vendor`, `shopper`, `meditate`,
  `prayer`, `tree`, `warrior`, `bench`. Optional `veshti` or `saree`.
  The closed role list also supports cricket, couriers, spectators,
  musicians and congregations. No outfit overrides on these roles.
- Optional `wardrobe`: `tailored`, `harbour` or `alpine`; looks 0–5,
  actions `stand`, `vendor`, `shopper`, `reader`, `bag`, `phone`, plus
  `service` on the last two. No external resources or code.
- `aisles`: `short` or `long` approach clearance. `tracks:true` keeps
  strolls off surface tracks. `full:true` permits the existing full
  resident budget instead of half. `solo:true` omits this selection
  in Live builds. The client still checks all resting spots, visibility,
  quiet mode and peer capacity. Never grants access.

### Activity sites

Set `art.activities` in `city.json` to an [Activities 1](../packages/sdk/src/activities.ts)
object, a district-relative JSON path or an ordered list of 1–15 such paths
(≤64 KiB per file). Use `file.json` or `folder/file.json`, never a deeper
path. For example, `"activities":["beach/games.json","pier/walk.json"]`.
Each file is a complete plan for the same frame and walk. The SDK’s
[`joinActivities`](../packages/sdk/src/join-activities.ts) merges identical friends
by ID, rejects conflicting definitions, then checks combined references, site
clearance and limits. The compiler embeds one object; area ownership refers
to that object, not filenames. Start with an empty court in a fictional grid:

```json
{"schema":1,"frame":"port-v1","walk":"port/walk-v1",
 "nets":[{"id":"pier-net","name":"Pier court","x":36,"z":18,
          "angle":-0.5,"height":2.4,"span":9.6}]}
```

- Match `frame` to `grid.frame` and `walk` to `walkFrame` exactly. Supply
  `nets` (0–7) and optionally `routines` (0–8), at least one site in all.
  Use `nets:[]` for routines alone. Omit `art.activities` and its area
  references if removing the last site.
- Each site has `id`, `name`, centre `x,z` (metres east, south) and `angle`
  (−π…π radians, +X toward +Z). Local `u,v` rotate with the site. Keep
  the full rectangles inside ±40 km and city bounds, with no overlap.
  A common edge is allowed. Site, player and person IDs must be unique
  across the component (`[a-z][a-z0-9-]{0,47}`). Names: 1–42 characters.
- The net ID identifies its equipment. `height` 2.1–2.5 m, `span` 9–10 m
  along `u` at `v=0`. Reserve ±8 × ±11 m: court ±4 × ±8, sand ±7 × ±10,
  waiting at `(5.9,±3.8)`, approach `(-7,2)`, exit `(-7,-3)`. Optional
  `program:{kind:"doubles",seed,players}`: integer seed 1…2147483647,
  exactly six fictional players (`id`, `name`, integer `look` 0–5, `skill`
  and `stamina` 0.25–1, optional `partner` ID from the other five).
  Omit `program` to keep the equipment and contacts without a match.
- Routines require `people`; omit it otherwise. Supply 1–32 fictional people
  with `id`, `name`, integer `look` 0–5, `pace` 0.65–1.65 m/s and optional
  `partner` naming another person in this pool. Each `cast` lists 1–6
  distinct person IDs. Use everyone at least once. Schedules can overlap,
  but the host can place a person in only one routine at a time. Doubles
  players stay with their own net.
- A routine reserves ±8 × ±8 m. Set `days` (0 Sunday…6 Saturday), optional
  `months` (1–12), and city-local `hours` as two integers `[start,end]`,
  end exclusive, 0 ≤ start < end ≤ 24. List each day or month once.
  Give 2–12 `spots` a routine-local `id`, `u` (±4.8 m), `v` (±6.5 m) and
  `capacity` (1–6). Allow 1.05 m between people along `u`.
- `steps` contains 2–24 cues (`do`, `seconds` 0.5–30). Start with `meet`
  and end with `leave`, each once, unconditionally, with room for the whole
  cast. These and `walk` require `at` and may name a different `alternate`
  spot in case the first is full or blocked. For stationary cues (`wait`,
  `greet`, `wave`, `watch`, `clap`, `stretch`, `rest`), use `who` to single
  out one cast member. Only `watch` can also take `at`, for gaze.
- Interior cues can use `when` (`together`, `partner`, `rain`, `clear` or
  `visitor`) with optional `otherwise` (`wait`, `wave`, `rest` or `leave`).
  Count `repeat` (1–6 total plays per interior cue) toward both limits:
  48 cues and 300 seconds per routine.

Try the [authoring guide](ACTIVITIES.md) or the [Courtyard of Two Shadows](../packages/sdk/examples/living-courtyard.md).
Rebuild the [complete selection](#compose-a-selection) with matching tools.
Review site changes against actual dry ground, obstacles, approaches, camera
clearance and exits. A spot does not create a path or seat. Changed equipment
requires physical review, not a paint edit. Keep the city, areas, directory,
Solo client and worker together for rollback. No Live admission or shared
score. Creative brief: Gwen’s Palawan volleyball study.

### Street life and railway surveys

World dev.108+ and matching client. Plain streets only. Supply each
selection inline or as one district-local JSON file (≤64 KiB).

- [Street Life 1](../src/city/streets/life.ts) (`art.streetLife`):
  `schema:1`, ten `traffic` slots, up to four distinct models including
  the optional northern zone. A slot is a model or [model, integer RGB].
  Models: `saloon`, `wagon`, `meter`, `checker`, `two-tone`, `scooter`,
  `auto`, `green-auto`, `black-auto`. Optional `north:{z,from,model}`
  switches slots ≥ `from` on lanes starting north of Z, never mid-trip.
  `trim:true` dresses saloons. `busy:true` selects denser initial traffic;
  the simulation retains its cap, right of way and braking rules.
- Ordinary `walkers`: `tailored`, `harbour` or `alpine`, independent of
  stationary groups. `crowd:true` permits extra residents near large groups.
  Use local time, optional `dry:true` lighting, and `camera:"eye"` or
  `"framed"` to accept first-person arrival links, not to force a view.
- [Railway 1–2](../src/city/streets/railway.ts) (`art.railway`) requires
  elevation, `schema`, exact grid `frame`, `walk`, `credit` (© OpenStreetMap
  contributors · ODbL 1.0), `kind` and `data`. Local east/south metres.
  Directed distance along the axis selects stops and parked trains.
  Limit 4,096 corridor points, 110 km, 128 stops and 128 train placements.
  Reject zero-length or reversing segments. Keep the derivative database
  available with the street sources.
- Supported fits: Bengaluru v2 `viaduct` (ramps, crossing, gates and
  pier offsets); Mumbai v2 `suburban` (rail and metro, clear spans, offices
  and substations); Chicago v2 `trestle` (platforms, street stairs, lifts,
  mezzanines and transfer galleries); New London v1 `coastal` (datum,
  inclines, bridge axes, platforms, fencing and optional paired train).
  Station drawings still depend on matching street and building packs.
  These selections do not grant service, routing or pedestrian levels.
  Recheck contacts and sight lines before accepting a changed edition.
- Use `schema:1` for existing fits. World dev.127 adds `schema:2` for
  coastal platforms only, with required `data.furniture`: 1–16 distinct
  `{model,contact:[width,depth,height],mounts}` rows, ≤64 placements total.
  Reference a Detail drawing without slots or absolute instances. Its
  declared bounds must match the contact within 8 cm on each horizontal
  side, 6 cm at the base and 10 cm at the top. Each placement charges the
  model budget (≤256) against the same 4,096 as absolute displays.
- Mount: `[run,bay,x,z,facing]`. Index `data.platforms` and the bay
  from zero. Only covered runs accept mounts. Each run has
  `ceil(length/5.54)` equal bays. Metres from the bay centre, X along
  increasing chainage, Z away from the track. Facing 1 keeps the rail
  frame, −1 turns the drawing 180°. The platform sets
  grade, curve and visibility. Keep contacts clear of posts, edges,
  warning strips and each other. Mount or contact changes need a new fit.

### Ground cover and passenger routes

- [Ground Cover 1](../src/city/streets/cover.ts): optional `art.cover` on
  elevated streets. Supply `schema:1`, a Parkland 1 `forest` and up to
  32 `hardscape` boxes [west,north,east,south] in metres. The credited
  `survey` uses the grid frame and centimetres: flat X,Z pairs for
  parking and clearance rings, first directed edges for woodland.
  Preserve the survey licence. Changing tree contacts requires a new
  reviewed city selection, not just a paint update.
- [Passenger routes](../src/city/streets/rides.ts): `art.bayTour`
  selects an estuary launch circuit, local boarding point, throttle
  orders and timed views. `art.streetcar` (Streetcar 2) selects directed
  track and platform calls on the supported market walk. Keep source
  notices. The client checks the supported alignment, stops and path
  geometry; neither file grants real-world access.
- [Upper Bay 1](../src/city/streets/rides.ts) · dev.156, private New York
  walking edition only. `art.upperBay` names a district JSON file with
  `schema: 1`, `frame: "nyc/walk-v2"` and `service`. Use `false` to suspend
  the crossing. Omission selects the earlier guide behavior, not suspension.
  Otherwise supply integer `seconds` (60–120) and three four-number windows:
  `libertyOutbound` (0.12–0.5), `libertyReturn` (0.4–0.8), `downtownReturn`
  (0.3–1). Fractions of elapsed time mark start, full view, end of hold and
  finish. Leave at least 0.04 between each pair in one window. Return views
  may overlap. Both terminal starts must be within 17 m of their respective
  boarding points. The matching client checks the four survey packs and
  owns the vessel, channel, camera targets and access. Roll back together.
- [Rail service](../src/city/streets/rail-service.ts) binds both termini,
  shared platforms, reserved medians and tight camera spans by stop ID.
  Give `name` a one-character line code followed by a space; `via`, `car`,
  `operator` and `cards` supply coach lettering. Change the track and
  service together. Each interval list has up to eight forward pairs;
  keep them in order without overlap. No frame or relation substitution.

### Panorama windows

`visit.panorama` is `none` for the local 290 m view, `open` for
`visit.range` everywhere, or [Panorama 1](../src/city/streets/panorama.ts)
(dev.101 and matching client). Set `schema:1` and one or more triggers.
Any match opens the long view for that street window:

- `zones`: 1–8 regions. Give each local `bounds` (west, north, east,
  south in metres) and `reach` (0–5,000 m, excluding zero). Count
  points and lines as valid bounds. Distance from window centre to
  the nearest point must be **less** than the reach. Corners are round.
- `walks`: 1–8 different keys in the city's `walks` list. Tests the
  resident court layer, not whether a visitor is following a guide.
- `trails:true`: a trail is present on the loaded ground. Independent
  of the visit's guidance mode.

Allow for movement between windows: the client requests a refresh after
90 m and keeps the last accepted view while it loads. Check the return
trip too. This changes the far plane and distance fog, not streaming,
terrain, walking or collision. Older `panorama:"basin"` needs
`waters:"basin"` and a promenade. Roll back shell, directory and city
together.

### A local bus service

- dev.97 and matching client: flat `streets`, left traffic, `walks:[]`.
  Select a reviewed SGB1 as `packs.buses` with its roads, context and
  detail. Keep the original attribution, database terms and download.
- In Layout 1, use the city frame, empty `ways` and `groups`,
  `bus:{"dwell":10,"headway":90,"cruise":12}` (seconds, seconds, m/s)
  and `service:"service.json"`. The timetable is simulated.
- dev.98 and matching client: an estuary can use the same service and
  timing alongside its own ways, groups and verified walks. Remove both
  `art.palettes.coach` and `art.drawings.coach`. Keep both instead, with
  pack and timing but no `service`, for the original full network.
  To omit buses remove all five fields, including `packs.buses`.
  Keep mapped stops and bus lanes regardless of service.
- [Street Service 1](../src/city/streets/service.ts): `schema:1`, `runs`,
  `paint` (integer RGB slots) and `drawing`. Each run is `[relation,from,to,...]` with 2–5
  platform IDs, not stop codes. Use 1–4 distinct relations. Assembly
  requires exactly one consecutive match per run in one fitted section.
- Cover all stops and their 10 m door search in the address bounds.
  Frame the route on the chart. The client build checks the road digest,
  stops and joins, then sweeps the selected lanes and doors against actual
  fixtures (at most 16 tiles of 460 m). No new walking or vehicle access.
  Change only livery colors in a finish edit; reselect to change trim,
  timing, route, map or packs. A missing download leaves no departures.

### A mapped street walk

- dev.65 and a matching shell: `scene:"streets"`, `visit.trails:"follow"`,
  `layout:"layout.json"`. In Layout 1 use the city frame, empty `ways`
  and `groups`, and [`trails.walk`](../src/city/streets/layout.ts). It works
  alone or alongside a landing or elevation (both from dev.96). Keep `walks:[]`.
- With dev.87 and its shell, a relief crossing using `layout.elevation`,
  `span.wallRange` and no legacy frontages can also select `trails.walk`.
  Keep the crossing groups and the reviewed east walk. Add just one
  open surface line, with explicit way IDs and `visit.trails:"follow"`.
  The map shows both when in range, crossing first. Only the surveyed
  deck supplies elevated support. Earlier relief shells ignore this line.
- Supply `center:{x,z}` in grid metres, `range` (1–1000 m), `closed:false`,
  `offsets:[]`, `paths:[[way,…]]` (1–16 distinct OSM way IDs in travel
  order) and `ends:{from,to}` (street-pack node indices, not OSM IDs).
  Start in the direction of the first way. Review both ends with the
  exact roads pack. An area may own `layout.trails` as a whole.
- The client build and worker join existing surface footways, paths or
  pedestrian streets at shared nodes. At most 256 distinct nodes inside
  the circle, steps ≥0.3 m. No bridge, crossing, tunnel, separate grade,
  limited access or foot exclusion. Start facing along the line and
  choose **Wander**. Map and guidance only; no new deck or access.
  Keep the matching rollback shell.

### Mapped street borders

- [Street Borders 1](../src/city/streets/borders.ts) (dev.77 and matching
  worker): `layout.borders` on plain streets or a peninsula. Use `schema:1`
  and 1–16 `sites` in drawing order. No walk, landing or crossing required.
- Per site, supply one complete directed SGR1 `survey`:
  `way,kind,flags,grade,half,line`. Use a distinct surface residential,
  pedestrian, footway or path ID. No bridge, tunnel or crossing. Preserve
  every `[x,z]` in metres to the centimetre, including both endpoints.
  The worker checks the actual pack before streaming. No change to access.
- Keep the way inside `range` (1–1200 m) of `focus:{x,z}`. Each link
  restarts at zero, stepping by `pitch` (1–16 m) before the endpoint.
  Budget 512 pairs across all links, charging one plus whole pitches
  per link. Plant both sides at `offset` (1–12 m). Skip centres nearer
  than `clear` to any link of that way, or half-width plus `margin`
  (0–4 m) to any other road. Require half-width + `shrub` ≤ `clear` < `offset`.
- `shrub` radius 0.2–1.5 m; `spread` (0.05–1 m) plus `bloom` radius
  (0.05–0.4 m) must be smaller. Draw after square mounts, before
  parkland. Only `paint` slots change in place: `leaf,hedge,rose,lilac`
  and `tint` (#RRGGBB). Tint covers the entire way even outside the
  planting window. An area owns all of `layout.borders`.
- Never mix with `ways.lombard`, its trailing crossing survey,
  district `bends` and `border` or the old festival tables. Retire these
  together after pre-dev.77 stock, offline and rollback use ends.

### Mapped parkland

- [Parkland 1](../src/city/streets/parkland.ts) (dev.73 and matching worker):
  select `layout.parkland` on ordinary streets or a peninsula. Works alone
  or with a walk, landing or survey. Keep its area resident. Edits move
  solid trunks and require a new physical selection.
- With dev.85 and its shell, a crossing using `layout.elevation` and
  `span.wallRange` without legacy frontages can omit `layout.parkland`,
  `art.rows` or both. Remove the matching area entries. Without parkland
  the grid adds no stems or contacts. Keep mapped and roadside planting,
  and check new sign clearances. Older layouts still require both layers.
- `schema:1`, integer `seed` (0–65535) and `step` (10–50 m), `jitter`
  (0 to half the step minus 1 m), `range` (80–500 m, less than 32 steps)
  and `detail` (50 m to range). Beyond detail, reduce foliage only.
  `minBoundsArea` (0–10⁷ m²) tests each mapped park's bounding rectangle.
- First matching zone wins. Supply 1–8 `zones` with 1–8 open `boxes`
  each (`west,north,east,south` in grid metres). No match means no tree.
  A seeded value in [−1,1] must reach `threshold`; the same value times
  `variation` offsets `height`. Keep both extremes within 3–24 m.
  Repeat 1–8 `forms` by grid column from x=0: broadleaf 0, palm 1,
  rain tree 2.
- `clearings`: up to 64 open rectangles with `center:{x,z}`, `halfWidth`
  and `halfDepth` (1–2000 m). Keep approaches and sightlines clear.
  Existing streets, crossings, water, walls and scene exclusions still win.
  Do not mix with the old peninsula district `forest` and `clearings` pair.
  Retire the pair only when pre-dev.73 selections leave stock, offline
  and rollback support.

### Streets on a survey

- dev.64 adds [Elevation 1](../src/city/streets/survey.ts). Use `scene:"streets"`,
  `packs.relief` and `layout:"layout.json"`. Supply `schema:1`, the street
  `frame`, empty `ways` and `groups`, and one `elevation` in that layout.
  No supported crossing, court walks or buses. Optional [walk-in hall](#a-walk-in-hall)
  from dev.96 and [scenic span](#span-assemblies) from dev.81. Keep the matching client
  with a rollback selection.
- With dev.83 and its matching shell, use the same `layout.elevation`
  and `packs.relief` on `scene:"relief"`. Keep the crossing, ways and
  toll groups separate. A survey never adds a deck, trail or entry.
  Supply exactly one survey. Retain nested `peninsula.terrain` only
  until pre-dev.83 selections leave stock, offline and rollback use.
- `elevation`: `schema:1`, `grid`, `grade`, `paint`, optional `ocean`, `shore` and `view`.
  `grid` matches the 24-byte relief.bin header: ASCII SFE1, signed west
  and north in grid metres (100 m multiples), unsigned pitch (20), columns
  and rows. All five integers little-endian 32-bit. Each dimension is
  5n+1, 6–4096. Follow with signed little-endian 16-bit decimetres, west
  to east then north to south. Cover the visit area; check source rights.
- `grade` replaces up to 32 distinct sample nodes: [x,z,decimetres].
  Ground follows the NE–SW split, clamped at edges and at least 0.8 m
  above sea level at each vertex. These are design heights, not safe
  navigation claims. Review joins, visual mounts and access against the
  actual draped streets; the grid grants no crossing or public right of way.
- `paint`: land, water, park, bank and sea as integer RGB. Set
  `visit.waters:"ocean"` only with a local `ocean:{west,east}` range.
  Omit it for still water. Keep the survey declaration and its exact pack
  together when changing terrain.

### Survey views

- With dev.91 and its matching worker, select `layout.elevation.view`
  on plain streets or a crossing. Use an explicit `visit.range`. Set
  `seaExtent` to the half-width in metres of the sea square around each
  window centre, at least `visit.range + 500` and at most 14,000.
  Horizon range controls land tiles, not this square.
- Optional `treeDetail` (125–500 m): switch mapped and roadside trees
  to distant forms **beyond** this radius. Omit for full detail. No
  change to stems, park planting, grades, swell or support.
- Without `view`, plain streets use `visit.range + 500` and full forms.
  Reserve omission on crossings for compatibility (9,200 / 125 m).
  Retire that fallback when every supported stock, offline and rollback
  crossing declares its view.
  Never put `view` on the old nested `peninsula.terrain`.

### A survey shore

- With dev.68 and the matching shell, add [Shore 1](../src/city/streets/survey.ts)
  to an elevation. Supply `schema:1`, bank drawing `range` in metres,
  near `cut`, distant `drop`, and integer RGB `slope`, `sand`, `dune`.
- Up to 16 `beaches` and 16 `shades`. Within open north/south bounds,
  mark sand on the `west` or `east` side of
  `x = origin.x + (z - origin.z) * slope` and omit automatic trees there.
  First matching west/north/east/south rectangle sets distant `color`.
- Optional `fill` closes a clipped survey northwest of `corner`. List 1–16
  eastward, north-stepping `limits` (x,z), `seam` below grade, infill
  `color` and `green` finish up to `landTo`. No access or grade change.
- A crossing does not imply swell. Set `visit.waters:"none"` for
  still water or bind the ocean range on the survey. See
  [distant blocks](#distant-blocks-and-skyline) for roof and wall
  finishes. Use displays for floating models.
  Do not mix in the earlier harbor, ocean paint or flotilla kit. Retain
  those together only for pre-dev.68 selections in offline or rollback use.

### Distant blocks and skyline

[Street Horizon 1](../src/city/streets/horizon.ts) (`art.horizon`, dev.79
and matching worker) needs a survey. Keep the whole selection resident.
No distant collision or access.

- Optional on plain streets. With dev.86 and its shell, a crossing using
  `layout.elevation` and `span.wallRange` without legacy frontages can set
  `layout.peninsula.wholeHeight` (30–500 m) and omit the horizon too.
  Keep local walls at or above this height whole at the edge of the
  selected atlas cells. With a horizon, use at most `mass.high`: the
  distant pass skips those cells. Without one, terrain uses `visit.range`.
  Older crossings require a horizon and take both heights from `mass.high`.

- `schema:1`. All dimensions in metres. Scan buildings in pack order.
  Keep whole outlines for heights ≥ `mass.high`, buildings with a mapped
  way and tower groups. Outside the local window, draw them when the first
  vertex is closer than `min(limit, base + height × gain)`. Supply
  `mass.sky` as `[base,gain,limit]`.
- For the rest, take the first low building in each `cell` (30–500).
  Sample its first vertex on the graded terrain. Start at `half` width
  each side; add `growth` per extra building up to `cap` (≤ half a cell).
- `500 ≤ min < facade < middle < far ≤ land ≤ 10000` in `mass`.
  Show blocks from `min` to `far`; beyond `middle` omit heights below
  `low`. Use `faces.foundation`, `bay` and `floor` through `facade`, then
  two visible faces with a deeper `skirt`. `land` sets distant terrain range.
- Edit only `paint.roof` and existing `paint.stucco` slots (1–32,
  `#RRGGBB`) in place. Do not mix with `peninsula.mass`, `stucco` or the
  `headlands` paint and drawing. Retain those four together until
  pre-dev.79 selections leave stock, offline and rollback support.

### A walk-in hall

- dev.63 adds optional [Landing 1](../src/city/streets/landing.ts) on plain streets.
  Supply `layout:"layout.json"`, with `schema:1`, the grid's `frame`,
  empty `ways` and `groups`, and one `landing`. Select its entrance
  with `visit.levels`. Omit both fields for ordinary streets. Earlier
  clients reject this pairing; use a matching shell for preview or rollback.
- `start` → `end` is the frontage in grid metres. From its midpoint,
  local +x follows the edge, +z enters the room. Set `depth`, deck height
  `roof`, lift offset `lift`, two `floors` names and `camera` (floor and
  roof pitch, lift, distance and field of view). Aim the entrance view
  down the clear aisle, 1–16 m outside and within 1 m of its centreline.
- `finish` = floor, metal, timber, grass (integer RGB). List `walls` as
  [left, front, right, back, paint], `benches` as [x,z] facing the entrance,
  `banks` as [x,z,half-width,rise,tree height,tree form]. The lift runs
  from street to roof at [lift, depth−2]. Keep the 3 m aisle and paths to
  seats free. Model trim separately with Detail instances, not contact walls.
- dev.96 and its matching shell also accept a [survey](#streets-on-a-survey).
  Set an explicit level pad in `elevation.grade`. Centre the lot halfway
  into the hall. Take the farthest corner of the full-width rectangle
  through depth + 4 m, any bank or the entrance strip (lift ±1 m out
  to 16 m). Add 2 m clearance.
  Use that radius on both grid axes. Round the bounds **out** to 20 m
  nodes and set every enclosed node to one value ≥8 dm, within the
  32-edit budget. No implicit grading or ground sample fallback.
  The roof and bank rises remain relative to the pad; Detail instance
  heights are absolute. Change grade and mounts as one selection.
- Use clear dry land. The consuming shell checks the lot against its actual
  street packs. Keep the entire landing together in one area or in the common
  body. Review entrances, sight lines, both floors and seated poses in Solo;
  source validation alone cannot verify map fit or decorative clearance.

### Replaceable local models

Use [Street Masonry 1](../src/city/streets/rows.ts) for a district of
coursed walls (`art.masonry`, dev.78 and matching worker). Works on
plain streets and peninsulas, independently of `art.rows`.

- `schema:1`, 1–16 ordered `zones`. The first open `bounds` rectangle
  (`west,north,east,south` in grid metres) containing the first mapped
  vertex wins. Keep the whole area resident. Explicit models, wall
  finishes and landmarks take precedence over masonry.
- Repeat a classic course every `floor` metres (2–10), rounding the
  number of storeys up. The coping starts `drop` (0.05–0.75 m) below
  the roof and ends `rise` (0.05–0.6 m) above it. Optional `ruins`
  (1–8 m) replaces the drawn height only for mapped ruins. Keep the
  original footprint, foundation and camera ceiling.
- Only existing `paint` slots (`wall,coping,roof`, #RRGGBB) can change
  in place. Never mix with `peninsula.frontages.compound`. Keep that
  older box and its paired paint reader until pre-dev.78 selections
  leave stock, offline and rollback support.

For repeated low-rise façades use [Street Rows 1](../src/city/streets/rows.ts)
(`art.rows`, dev.70 and matching shell). No site kit required.

- Apply after explicit models, surveyed walls, landmarks and masonry. Match
  `uses`, `course.min`–`max` height and optional `extent` at the first
  mapped vertex. That vertex also seeds the paint. Keep the owning area
  resident: the far end of an edge need not lie inside the box.
- Select shops by `retail` (subset of uses), `shops` boxes or ordered
  `corridors`. Each corridor follows X or Z from `from` to `to`, with
  an origin, slope and half-width. First match wins. `solid` suppresses
  contrasting stripes. Include `mural` only for a mural corridor.
- Set storey height, bay spacing, shop sill, width and near range in
  `course`. Set stripe pitch, projection and lip height in `shade`.
  Optional `oriel` sets minimum height, width interval and projection.
  Mural colors in order: alternating rays, front and back crests, disc.
  Paint uses #RRGGBB. Repaint existing slots without changing the
  pattern, its extent or its costs. No collision, grading or access edits.
- Where [independent layers](#mapped-parkland) are supported, omit
  `art.rows` to use ordinary buildings on unclaimed walls. This changes
  the drawing, not mapped heights or access. Otherwise select these rules
  or the older peninsula rows with their corresponding drawing and paint,
  never both. Keep the old adapter until pre-dev.70
  selections leave stock, offline and rollback support.

Use `art.details` inline or put the dictionary in `details.json`. A key names
one [Detail 1–4](../packages/sdk/README.md) drawing. For example, a stand-alone
display on a plain street (substitute an existing place and surveyed pose):

```json
{"lamp":{"place":"pier","instances":[{"x":12,"y":6,"z":3,"angle":0,"range":90}],
  "model":{"bounds":[-1,0,-1,1,2,1],"budget":12,"parts":[
    {"kind":"drum","a":[0,0,0],"b":[0,1,0],"radius":0.3,"top":0.6,
     "sides":6,"cap":true,"color":"#f4be79"}]}}}
```

- `place` selects the preview destination, not the model origin. For an
  absolute display use one to 64 instances in city XYZ metres, yaw in
  radians and range in metres. No palette or site provider required.
  At most 32 models, 256 units per display and 4,096 across all instances.
  Detail 3 adds per-instance `paint` (#RRGGBB in declared slot order,
  omit without slots) and optional `order` (0–4095, default 0, ascending,
  ties retain library and instance order). Own complete models as
  `art.details.<id>` to cover every pose in an area. Budget every instance,
  even when out of sight. Displays grant neither support nor camera contact.
- For a shared drawing only, `model` can instead name a region-root file,
  e.g. `"library/painted-row/gable.json"`. One JSON model (≤64 KiB), no
  links or nested references. Each district selects its own place, mounts
  and area. Packages contain the compiled drawing, never the source path.
- On plain streets and dev.82 relief, choose the four street exhibits
  independently. Draw in this order: marquees, gateways, stands, squares.
  Omit a group rather than sending empty sites. Remove its unused Details
  and area references too. Adding or removing a mount requires a new
  selection, not a presentation edit.
- [Street overlooks 1](../src/city/streets/overlooks.ts) (dev.88 and
  matching worker): optional `art.overlooks` on surveyed streets.
  Group the sites and their viewer Details in one area. No bridge,
  guidance, grade edits or walkable platform.
  - `schema:1`, 1–8 `sites`. Place the apron at `center` with yaw
    `angle` in radians. Face local +Z. Set `run:[left,right]` to whole
    metres either side of zero (1–16 per side). Cover the farthest
    corner (2.81 m deep) plus the distance from `focus` to `center`
    and a 390 m walking window with `range` (≤2,500 m).
  - `ledge` 0.45–0.95 m; `cap` at least 0.02 m higher, ≤1 m.
    Set seam width `joint` (0.01–0.12 m) and pedestal radius `post`
    (0.04–0.24 m). Order 1–8 `viewers` along X, ≥1.2 m apart and
    ≥0.6 m from either end. The wall and pedestals own fixed contacts.
  - `model`: one Detail per viewer, ≤24 units each. Bounds within
    ±0.55 m in X/Z and 1.1–1.6 m in Y, spanning 1.28 m.
    Use `paving, stone, trim, joint, metal, viewer` in `paint`. Repaint
    or edit the head inside its bounds; reselect to move a contact.
- [Street stands 1](../src/city/streets/stands.ts) (dev.72, matching
  plain or relief shell): use `art.stands` for **stationary** equipment
  on the local grade. No routing, boarding or walkable roof.
  - `schema:1`, one to 32 `sites`. Give each a Detail key `model`,
    `center`, yaw `angle`, visibility `focus` and `range` in metres.
    Cover the full contact plus a 390 m walking window. Sectors cover
    the focus range for both placement and drawing.
  - `contact:[width,depth,height]` fixes the rotated obstruction and
    camera wall. Fit the model bounds inside, allowing 0.5 m of trim
    on each side and 0.25 m below grade. Only parts inside the original
    mount and existing `paint` slots (#RRGGBB) are presentation edits.
  - Optional `pad` is a low disc (`radius,lo,hi,sides,color`). Optional
    `inlay` runs along local −Z: repeat each of its parallel `strips`
    (`offset,half,color`) by `pitch`, `count` times at `y`. Bind all
    colors to site paint. Charge every model budget, twice the disc
    sides and every strip segment against 4,096 units.
  - Keep positional `tram` with both `cableCar` tables and no stands until
    pre-dev.72 selections leave stock, offline and rollback use.
- [Street marquees 1](../src/city/streets/marquees.ts) (dev.74 and
  matching worker): `art.marquees` on plain streets or a peninsula.
  Use `schema:1` and 1–16 `sites` in draw order. Group with the crest
  drawings. Each site covers its whole range, including both posts.
  - `center` in grid metres, yaw `angle` in radians, local +Z toward the
    viewer. Give the 4:1 panel a `width` (2–40 m), `bottom` (2.5–20 m),
    `post` radius (0.04–0.17 m) and `range` (390.3 m plus half the width
    through 2,500 m). Supply nonblank `text` (≤48 characters) and
    `paint:{board,pole,cap}` in #RRGGBB.
  - Optional `bunting`: string `count` ropes back along −Z at `pitch`.
    Give each a `half` span, `height`, `rope` radius and `pennants`
    per rope. `width` is a fraction of a pennant interval; `tip` is
    the lower height. Cycle through 1–8 `colors` from the left.
  - Optional `crest`: Detail key `model`, exact slot `paint` and local
    six-value camera `box` enclosing the solid core inside the model.
    Keep the model inside the sign width, within ±1 m of the panel plane,
    from the panel bottom to at most 8 m above its top.
  - Charge 64 per sign, each Detail budget and `count × (pennants + 2)`
    against 4,096 units. Only lettering, existing paint and parts in
    the approved crest can change as presentation. Never mix with the
    old pier, wharf, bunting and matching drawing and paint tables.
    Retire those together when pre-dev.74 selections leave stock,
    offline and rollback use.
- [Street gateways 1](../src/city/streets/gateways.ts) (dev.75 and
  matching worker): `art.gateways` on plain or graded streets. Use
  `schema:1`, 1–8 `sites` in drawing order. Group with the mounted
  Details. Only paint and parts within approved mounts are editable.
  - Grid `center`, yaw `angle` in radians, local +Z faces the viewer.
    The `range` around `focus` must cover the outer posts plus a 390 m
    walk window and the whole lantern run (maximum 2,500 m).
  - `post` is the offset to either side, `base` and `column` are radii.
    Span both with the `beam` width. The opening is 5.8 m high.
    Set roof half-width, corner flare, rise and eave/ridge radii.
    Optional `wings` add two posts and lower bays (4.12 m clearance):
    `post`, roof `offset` and `beam` are offsets from the gate centre;
    `half` is roof half-width, `width` the full beam width.
  - Optional `plaque` inlay: Detail `model` and exact slot `paint` in
    #RRGGBB. Fit inside X ±2.22, Y 6.04–7.52, Z 1.11–1.4 m.
  - Optional `lanterns`: run `count` wires along −Z from `start` at
    `pitch`. Each rises by `sag` from centre `height` to either end
    at `half`. Give wire radius and color. Hang one Detail at centre
    plus `pairs` either side, at `spacing` and `lift` per step. Models
    face grid +Z, with origin 2 cm below the nominal centre attachment
    plus the step lift. Keep 2.5 m clear below, and match the wire slope.
  - Charge 640 per gate (1,536 with wings), four per wire and each
    mounted Detail budget per copy against 8,192. Do not combine with
    positional `gate`, `lanterns` or their festival and district slots.
    Retire those when pre-dev.75 stock, offline and rollback use ends.
- [Street squares 1](../src/city/streets/squares.ts) (dev.76 and matching
  worker): `art.squares` on plain or graded streets. Use `schema:1` and
  1–16 `sites` in draw order. Group with their Details in the same area.
  - Repeat one `model` at 1–32 grid `centers`, with yaw `angle` in radians
    and exact slot `paint` in #RRGGBB. Each hexagonal contact uses
    `radius` and `height` for walking and camera sight. Keep the drawing
    within ±(radius + 0.25) m on each axis and −0.25 m to contact height.
  - For flags add `pole:{width,color}`. Keep the pole radius ≤0.25 m.
    The Detail is the cloth and trim only: up to 6 m either way, between
    2.5 m and the mast head. The worker supplies the full-height pole.
  - Optional `grove`: 1–32 grid `centers`, tree `height`, `form` (0–2) and
    `detail` distance. Plant once per site after its last contact, before
    mapped parkland. Paths, crossings, buildings and water still exclude trees.
  - Use one `range` (390–2,500 m) about `focus` per site. Allow 390 m past
    each monument contact and 391 m past each tree centre. A row of poles
    may extend to 300 m inside the selection (twice held travel).
  - Up to 128 contacts including tree candidates. Charge each Detail
    copy and two units per pole against 4,096. Edit only paint and parts
    within existing mounts. Do not mix with positional `column`, `flags`,
    district paint or matching festival slots. Retire those together when
    pre-dev.76 stock, offline and rollback use ends.
- [Wall finishes 1](../src/city/streets/walls.ts) (dev.69 and matching shell):
  `art.walls` has `schema:1` and `groups`. Each group pairs `sites` with
  one to 16 ordered `layers` of `{id,y}` (detail key, metres above the
  original foundation). At most 32 sites and 4,096 units across all
  repeats, separate from absolute displays.
  - Author each site with a directed SGC2 `outline` of [x,z] pairs on
    the cm grid, `sourceHeight`, optional `way`, local origin `center`,
    yaw `angle` in radians and `paint` for exactly the union of layer slots.
    The rotated envelopes must fit the outline's XZ box plus 5 m for
    eaves and steps. No second building owner.
  - The worker matches the full trace and original height before use.
    Replace the visible wall only. Keep ground, collision and camera on
    the survey. Retain the peninsula's old gable list, drawing and paint
    together until pre-dev.69 selections leave offline and rollback use.
- [Street rotundas 1](../src/city/streets/walls.ts) (dev.89 and matching
  worker): `art.rotundas` on plain streets or relief. Pair 1–8 `sites`
  with their roof Details in one area. Use the same directed survey,
  `center`, `angle` and paint rules as wall finishes. One owner per wall.
  - Use at least 12 vertices in one turn around the center, no gap
    over 45°. Match every vertex to `front.radius` (4–18 m) within 0.4 m.
    `height` (5–30 m) must match a nonzero `sourceHeight`. Zero means
    unmeasured: supply the local height, not a distant override.
  - `front`: 12–96 `panes`, glazing top `glass`, higher `rim`, post
    radius `mullion` and narrower `bead`. Give the closed door a yaw
    `entry`, half-spacing `jamb` and shade width `awning`. All dimensions
    in metres. `sign` has its own yaw `angle`, board `width`, lettering
    half-width `half` and nonblank `text` (≤48 characters).
  - `eaves` selects a Detail starting between glass and rim and ending
    at the reviewed height. Bind `base, band, trim, glass, door, handle`
    plus its slots in `paint`. Charge roof budget + 2 per pane + 5 per
    vertex + 64 per site against 4,096 units. Only paint, lettering and
    parts inside the approved mount can change in place.
  - Keep the old crossing `cafe`, sign, survey, toll profile and paint
    together without rotundas until pre-dev.89 selections leave stock,
    offline and rollback support.
- For a site mount omit instances and bind its key from the assembly.
  Mounts supply their local axes and paint slots. Train bodies repeat on
  the guideway; the paired links mirror about the hall axis. Booth islands
  follow grade while the canopy and lane signals follow one roof datum.
  The [binding checks](../src/city/compile.ts) cap each recurring use independently.
- Each hall selects a ceiling section and can combine a hanging array
  with a rear curtain or cascade. The first hall alone opens to the apron.
  Check maximum swing against both floor clearance and ceiling.
- [Preview](PREVIEW.md#preview-a-compiled-city-in-solo) changes to parts on
  a matching Solo baseline. The library keys, placements, preview places,
  model schema, bounds, reserved costs and paint names require a new selection.
  Keep older draft layouts with the compiler and shell that selected them.

### Facade lettering

`art.lettering` holds optional arrays of plain text. Omitted panels have
no lettering. Use 1–48 characters per line; check readability in Solo.
Keep the slots and line counts fixed for [preview](PREVIEW.md#preview-a-compiled-city-in-solo).

- `hotel` and `entry`: one line each. `gate`: name and subtitle.
  `crest`: three lines, top to bottom.
- `concourse`: four terminal names, atrium, airport and garden.
  `departures`: heading and ten preformatted rows, including spacing.
- `pairs`: four disc labels, left to right on each panel.
  `shops`: boutique, salon, cafe, books and gallery, in that order.

### Reusable facades

`art.palettes` supplies the named paints for each specialized scene.
Use the [exact groups, slots and swatch lengths](../src/city/palettes.ts)
with `#RRGGBB` colors. Change values, not the names, order or count of
swatches. The SDK converts colors to 24-bit integers. Plain street cities
use facade paints instead.

`art.facades` binds visual tiers to mapped building ways. For example:

```json
{"way":123,"center":{"x":20,"z":35},"tiers":[
  {"form":"footprint","base":0,"rise":6,"material":"stone","color":"#b6aba1"},
  {"form":"box","base":6,"rise":4,"count":3,"width":16,"depth":12,
   "widthStep":-1,"turn":0.1,"material":"glass","color":"#afc6ce"}
]}
```

- `footprint` follows the existing ring. `box` and `oval` take full width
  and depth in metres about the local centre. Repeat with `count`, adding
  `widthStep`, `depthStep` and `turn` to each section. Angles in radians.
  Heights start at the level plinth. Join successive tiers without gaps.
- Use `stone`, `glass`, `weave` or `arcade`; `rows` sets facade divisions.
  The [compiler](../src/city/facades.ts) expands at most 32 sections per
  building, 128 buildings and 512 sections per city. Check the fit against
  the original footprint. Art never opens a door or changes the walk.

### Structure models

`art.structures` binds [Structure 1](../packages/sdk/src/structure.ts) to
mapped outlines. A plain street city can use it without a layout:

```json
{"way":125,"model":{"id":"lantern","center":{"x":2,"z":3},
  "foot":{"x":0,"z":0,"count":5},
  "parts":[{"kind":"loft","base":{"scale":1},"top":{"scale":0.4},
    "lo":1,"hi":4,"color":16711388}]}}
```

- Author full members. After checks, dev.42 uses [Structure 3](../packages/sdk/src/structure.ts)
  for a mapped model only when indexing saves bytes. Coordinate values,
  named paints, anchors and member order are unchanged.
- Supply an array of bindings, at most 32 including expanded recipes.
  Do not reuse a model ID, footprint or facade way. Omit the way only
  for an unambiguous footprint. Match the first vertex and count; add
  ordered `foot.anchors` with zero-based indices for critical joins.
- Use XZ in the selected grid and heights above the level plinth.
  Scale contours about `center`. Use integer RGB or, with a named
  `palette`, a scalar slot from that group. Plain cities use RGB.
- dev.22 expands the [skyline](../src/city/skyline.ts) and
  [downtown roofs](../src/city/downtown/roofs.ts) into this same array.
  Pyramid paints now live in `art.palettes.skyline`. Recompile the
  two layouts with the matching tool and target. The package contains
  the results, not the recipe functions. Check the actual pack and
  physical fit separately; a loft or roof does not define clearance.

### Local wall heights

[Local Heights 1](../src/city/landmarks.ts) (`art.localHeights`, dev.90 and
matching worker) adjusts ordinary mapped buildings without a model.

- Use `schema:1` and 1–32 `walls` on plain streets or relief. Supply the
  full directed SGC2 `outline`, exact `sourceHeight` (zero if unmeasured),
  `way` if mapped and `localHeight` in metres (0 < height ≤ 500).
- Keep each wall and way exclusive. The worker checks every centimetre
  step before binding the local drawing and camera ceiling. No distant
  override, `whole` flag, new access or in-place paint edit. Omit the
  layer and its area entry to restore the mapped building.
- Select independently of the crossing. Keep legacy `span.vistaRoofs`
  with its crossing survey rows, without this layer, until pre-dev.90
  selections leave stock, offline and rollback support.

### Surveyed skyline models

[Landmarks 1](../src/city/landmarks.ts) (`art.landmarks`, dev.80 and its
matching worker) binds models to measured walls independently of a crossing.

- Supply `schema:1`, `walls` and ordered `buildings` on plain streets.
  Use numeric RGB. The relief selection also supports the eight named
  `profiles` with skyline paint. They expand before the authored buildings.
  Keep the combined Structure limit of 32, including direct bindings.
- One wall per model. Supply the full directed SGC2 `outline` starting at
  the model foot, its `sourceHeight` and the matching `way` on both sides
  if present. Survey order does not control draw order. Do not reuse a
  wall in a finish or crossing. Compiled `art.structures` carries each
  survey as centimetre steps with its model. Keep that area and any
  referenced paint groups resident.
- `height` applies locally and to distant selection; `localHeight` only
  to local walls. Choose at most one. `whole:true` keeps the full wall
  at the edge of the relief window. These are selection rules, not paint
  edits or access grants. Keep `sourceHeight` unchanged.
- With dev.84 and its matching shell, a crossing using `layout.elevation`
  and `span.wallRange` without legacy frontages can omit landmarks.
  Omit the inventory, `art.palettes.frontage`, `art.palettes.skyline`
  and their area entries together. Neither an empty list nor direct
  Structures alone replace a surveyed inventory. Without landmarks,
  their original walls and heights feed both local and distant views.
  Keep the crossing survey and `art.horizon` independent.
- Do not mix with `peninsula.skyline`. Keep the earlier combined survey
  and skyline reader until pre-dev.80 selections leave stock, offline
  and rollback use. The positional models before dev.71 still require
  their matching `victorians` drawing and paint.
- Optional [perimeter](../src/city/perimeter.ts) appends courses in edge
  order, closing the loop. From `base`, use the first profile whose
  `above` threshold is strictly below the edge length. Descending
  thresholds must end at zero. Each course sets `top`, `color`, `rows`,
  bay `pitch` in metres and `finish` (`classic` or `arcade`).
- At vertex zero and each `station.every` vertices, rotate the station
  `model` (Detail rods and boxes) by `angle` radians. Repeat rows expand
  at compile time. Charge every copy to the final Structure limits.
  No callbacks or per-frame station construction.

### Waterfront sites

- dev.36 pairs `art.waterfront` and `art.skypark` with the `marina`
  layout. The Barrage, Kallang, bay, pavilion and grove surveys live
  beside their models in `waterfront.json`. Layout and city keep separate
  64 KiB source limits and share the footprint uniqueness check.
  [Crossings and stadiums](../src/city/marina/waterfront.ts) and the
  [Riverside frontage](../src/city/marina/fronts/riverside.ts) use checked Structure 1
  forms. [Index](../packages/sdk/src/structure.ts) their shared plan
  points and pack frequent members into Structure 3 rows after checking
  palette and cost. Keep floor order, full precision and optional finishes.
  Keep earlier layouts paired with their own compiler and shell.
- dev.42: `bay.hotel.roofDetails` binds the lantern and dormer IDs plus
  an inward offset from each dormer vertex. `barrage.lamp` selects one
  drawing for both sides; its complete envelope must fit between the
  walkway and the outside edge. Each lamp follows its own pier in draw
  order. The eight gatehouses share a drawing but retain independent
  centres and full directed surveys.
- [Planted waterfronts](../src/city/marina/layout.ts): supply complete SGR1
  rows for palms and the garden side in that order. The third row uses
  the first checked timber run. Distances use station along the way,
  not distance from the nearest window. Keep the boulevard gap open.
  Garden beds use the site grid, ordered clearings and thinning chances.
  Review the canopy, two-sided sign, event plaza and swept bridge pads
  against the same footways; decorative rings never add walking support.
- Match entire oriented SGC2 outlines. The folded roof also needs the
  upper outline and both measured heights. The residential frame follows
  the rear edge in reverse order; beds and trees use that local frame.
  Site height, ceiling, contacts, signage, camera boxes and planting
  candidates are explicit, separate from model parts.
- Supply the SGR1 positions for both crossing ways, in travel order.
  Keep the same deck roles, grade, width and access flags. Count crest
  stations across link boundaries. A crossing model only dresses an
  existing path. It grants no access or support.
- Check-only site, frontage and bed outlines use integer centimetre
  offsets from the first SGC2 vertex. Reject off-grid inputs; never
  round a model or replace the rest of a ring with its lookup key.
- Both paths and sites retain their palette references. Review expanded
  work and the final 512 KiB per-part limit, not just source size.

### Frontage profiles

- [Measure](../packages/sdk/src/frontage.ts) a source profile against
  the complete directed SGC2 outline. Check both podiums sharing a
  corner and the Sail heights. Keep contact heights separate from art.
- [Frontage 2](../src/city/marina/fronts/models.ts) carries the survey, palette and
  up to 24 ordered layers, not the source recipe. A focus and range
  select near or far layers. Only the covered podium has no drawing.
  Preserve the river, quay, shore and park visibility windows.
- [Elevations](../packages/sdk/src/elevation.ts) repeat wall courses
  by edge. [Screens and awnings](../src/city/marina/fronts/screens.ts) follow the
  directed bays; check camera clearance under each shade. Keep the
  [glass recess](../src/city/marina/fronts/entry.ts) and its sign in draw order,
  with one approach outside. Neither stairs nor wheel add a travel level.
- [River landmarks](../src/city/marina/fronts/river.ts) mix structures, column courses,
  mounted details and sampled folds. Repeat truss members by cadence
  rather than listing every brace.
- [Pavilions](../src/city/marina/fronts/pavilions.ts) share the [barrel profile](../src/city/marina/fronts/roof.ts)
  with the gallery. Keep vault pairs in survey order. For conservatories,
  pair the two sides by distance before sampling both rib grids.
  `arching.sillDepth` is the positive depth below grade. In
  `shelter.section`, raise the glass, belt, head, soffit and rim in order.
  The rim must overlap the head without cutting through the belt.
- Pair dev.44 drawings and gallery roofs with their matching client.
  Named paint slots can follow palette edits. Changes to sections,
  layers or samples need a new reviewed selection.

### Shared deck and grove

- Author `art.skypark` inline or in `skypark.json`. Measure the three
  towers and cap with the [Terrace 1 profile](../packages/sdk/src/terrace.ts).
  `joins.first` names each walk ring’s first vertex in SGC2. Match
  the full directed ring and heights. Do not duplicate walk geometry.
- [Terrace 2](../src/city/marina/terrace.ts) stores paired offsets per floor
  and shared wall sections. The worker mirrors end strips and repeats
  the dividers along each mapped front. The upper ring carries the
  roof layers, rail, pool strip, planting runs and lookout models.
  Leave the gaps below it open.
  In `cladding.ends` and `dividers`, each strip joins two [rail, along,
  normal] points in metres. Rail 0 is the front, rail 1 the back.
  Close the return between them. Keep `return` / `divider` only for
  sources predating explicit strips.
- The museum binds a Structure drawing to the forecourt drum. Author
  the supports and radial shell separately. Only the drum supplies
  contact. These drawings require the matching dev.45 reader and a
  reviewed selection; they are not independent palette edits.
- [Grove 1](../src/city/marina/grove.ts): supply `height`, `tint` and `radius`
  (metres or `{"foot":fraction}`) per stem. Each bed has one bearing
  ring; give every other ring a `plinth` height. Never change SGC2
  `sourceHeight` to adjust the design. The first ring fixes the axis,
  the widest fixes the foot. Set `deck:true` for the observation deck.
  Golden stems take an explicit foot inside each closed path. Keep
  the whole path clear, including between samples.
- Bind the two Skyway ends to distinct supporting crowns. Check the
  ordered loops and raised path against SGR1; the suspended deck is
  scenery, not a route. Specify ordered rail [rise, thickness] pairs,
  post dimensions and stay pitch in samples.
  Use [Radial 1](../packages/sdk/src/radial.ts) for the annular canopy,
  plantings, observation deck and branching lattice. Bind each joint and
  finish at the selected scales; `tint` and `steel` vary by stem. Use
  dev.47 or later for the radial drawings.
- [Garden furnishing 1](../src/city/marina/garden.ts) binds court contact, suspended
  signs, tree heights and border plantings. Preserve the bridge landing
  width and a one-metre lane from the elbow along the approach. Use
  matching local World and worker builds; changes require reselection.
  Retire the unversioned grove and pavilion defaults when pre-profile
  sources leave support; retire the furnishing fallback when the last
  selection without it leaves support.

### Exhibition hall

- [Dev.50](../src/city/marina/quay/exhibition.ts) uses the directed first-to-last
  edge of the eight-corner survey as the entrance axis. Supply the apron,
  shop bays, glazing levels, door trim, screen and café dimensions. Keep
  the frit within the façade, cropped on the final bay.
- Each crease connects corresponding samples of the lip, ridge and back.
  Fit solar insets and gutter between consecutive folds. Compile the
  shell and its close-only members separately so the worker can preserve
  draw order. Use the matching Structure reader for solar and design
  finishes. The camera and walking contacts belong to the site.

### Promontory

- [Plaza](../src/city/marina/quay/plaza.ts), dev.49: measure sail positions and
  van pose along the seawall, then inland. Retain the rotor clearance
  and broad open approach. Align the radial seam with the daylight
  ring. The blade pitch is independent of the simulation clock.
- Mirror and door trim repeat on both sides of the van. The serving
  hatch draws once. Each [Detail](../src/city/details.ts) uses local
  metres and a budget of 16. Keep the wheels under the body, seven
  flavours inside the counter and the stop clear of the serving side.
  Mount, pose, fixture or service changes need a new selection.

### Fountain and public lookout

- [Bay 1](../src/city/marina/quay/fitout.ts): pair `quay.fitout` with
  `riverfront.merlion.carving`. Check the telescope, benches, promenade
  and Red Dot fittings against their hosts. Keep the relief inside the
  plinth radius and park height. The jet crosses an open pier span;
  both the dry base and outermost ripple must clear every pier segment.
  Retire the fixed inventory when no supported source uses a bare quay.
- [Fountain](../src/city/marina/fountain.ts), dev.48: use metres along the jet,
  across the face and up. Keep plinth waves inside the base and scales
  on the trunk. Fins share one mirrored sweep. Order the mane cutoffs;
  the rear repeats the supplied ends. The jet must land within 20 cm
  of water level. Spray uses the existing reduced-motion clock.
- [Lookout](../src/city/marina/quay/layout.ts): order rails by rise, no higher than
  the posts. Preserve the surveyed pier opening and step clearance.
  The stone finish is not a new support or walk surface.

### Connected galleries

- [Gallery 1](../packages/sdk/src/gallery.ts) cuts the floor at bends,
  crossings and openings. Divide shops between jambs, not at each cut.
  Keep the lower display beyond the final escalator and place each boat
  inside a single straight wet span.
- The [Earth binding](../src/city/marina/gallery.ts) selects two basement
  levels, street and roof. Use `marina.shoppes.design` for the vault,
  entrances, gallery frame spacing, canal, transfer paths and signs.
  Lift, upper flight and roof opening share the flat central landing.
  Reserve the full apron on both ends of each straight belt.
- [Concourse 1](../src/city/marina/concourse.ts): supply `design.concourse` instead
  of `front` bank counts and stack rules. Each door uses relative bay
  widths and a stack in metres. Leave 2 m clear per opening and keep
  the guided approach clear. Check the shaft and lantern at all stops,
  and both inclined atrium windows across the full bridge width.
  Retire pitch-based doors when no supported source uses them.
- Supply the shell, podium, water and atrium in SGC2 order. The reversed
  shell edge fixes the local frame. The roof walk must reach the first
  mapped node. Match each outdoor link by direction, grade, width, class,
  flags and node continuity. The indoor gap alone has no street record.
  Review the final stair and landing from both directions.
- Keep earlier city layouts with their own compiler and shell.
  Compiling a plan does not qualify a route for public access.

### Moving fleets

[Fleet 1](../src/city/streets/fleet.ts) (dev.99 and matching client):
`art.fleet` is optional on any street scene, independent of swell,
reflections and court visits. Set `schema:1` and select one to three
circuits: `launches`, `crews`, `dinghies`. Omit the entire field for none.
Each circuit can occupy its own area. No contact, boarding or access.

- Give each lap its own `path` of 4–64 local `{x,z}` points. Legs are
  5–500 m including the implicit closing leg. Check turns, hulls and wakes
  on the actual water. `level` is absolute (±500 m), `speed` in (0,12] m/s,
  `range` in (0,5000] m. For launches set `center` and `count` (1–16).
  For teams the range extends beyond the lap bounds; supply one
  `colors` entry per boat (1–16).
- Give each circuit its own `paint` and `drawing`. All colors are
  `#rrggbb` in source. Use 3–24 hull stations, stern to bow, as
  `[station, halfBeam, heightAboveWater]`; only tips may close.
  Keep launch cabins under awnings, paddlers between caller and sweep,
  sails below the mast. Preview can repaint, not resize or move a lap.
- Keep the original three `marina.water` paths and both `launch` and
  `regatta` profiles and palettes together for older estuaries. Never
  mix these with Fleet 1. Roll back the complete selection and client.

### Waterscapes

[Waterscape 1](../src/city/streets/waterscape.ts) (dev.100 and matching
client): optional `art.waterscape` on any street scene. Set `schema:1`
and supply `visibility`, `reflection` or both. Keep resident. Local metres,
east/south. This is drawing, not surface, camera or navigation coverage.

- `visibility`: base haze distance `far` (100–6,600 m), 1–8 `zones`.
  Give each a `box` [west,north,east,south] (lines and points allowed)
  and measure from `at` = `visitor` or `eye`. Choose `reach` [full,end,extra]
  for additional distance and/or `clarity` [full,end] to thin water fog.
  Fade smoothly to zero, 0 ≤ full < end ≤ 5,000. Maxima combine, not sums.
- `reflection`: pick a `surface` (`sea`, `bay` or `lake`) and a `screen`,
  a `strip` or both. Each plane has `center` [x,z] and unit `normal` [x,z]
  pointing **towards** the structure. Horizontal offsets run along
  [normal.z,−normal.x]. Check both banks, including after dark.
- `screen`: set ray `range` (1–5,000) and 1–8 `panels`. Give each a
  `rect` [offset,height,halfWidth,halfHeight], `feather` [horizontal,vertical]
  and `finish` (`shade`, `rim` or `light`). `strip`: vary a distant roofline
  with `spacing`, `heights` [low,high] and four increasing offsets in
  `fade` [start,full,release,end].
- For estuaries keep `marina.water.coverage` (`bounds`, `range`, `bayRange`)
  for streamed draws. Only the older basin panorama also uses it for
  the camera. Pre-dev.100 sources keep both
  `marina.water.view` and `reflection`, and `reservoir.view`, without
  `art.waterscape`. Never mix. Roll back client and selection together.

### Regional drawings

- Set `art.drawings` to `drawings.json` for surveyed scenes. Keep
  [drawing dimensions](../src/city/drawings.ts) in metres and finish
  names in [palettes](../src/city/palettes.ts). Assign related paths to
  the same area. Drawing revisions require selection with a matching
  worker and renderer. Preview may repaint existing slots, not change
  measurements.
- Coach trim does not change the bus envelope or door anchors.
- Keep navigation, camera and contacts on the surveyed layout. Check
  adjacent views too: Bedok Jetty shares the boardwalk life ring.
- Supply the complete estuary or peninsula set for the selected scene.
  Plain streets omit drawings. Pitches, repeats and dimensions are bounded;
  keep units, ratios and level order as in the corresponding drawing.
  City walk finishes do not replace the standalone court payloads.

### Residential exteriors

- Set `layout.estate` to `"apex"` to select [Estate 1](../src/city/estate.ts).
  The compiler resolves `garden.json` beside the selected walk and
  `exterior.json` beside its family. No second district, family or URL.
  Keep `layout.estate`, `art.drawings.estate` and `art.palettes.estate`
  together in one area.
- The compiled design binds the exact Reader 3 root. The walk owns
  footprints, levels, party walls, signs, garden route and bed centres.
  Check the exterior against the family and drawing together: ground
  relief, readable plates, clear screens and a crown within the cap.
  Keep each planter inside the reserved 1.55 m half-width.
- Select a matching worker for construction or contact changes. A
  palette edit cannot change either. Omit the selector for older cities;
  the standalone walk needs neither companion.

### Quays and boardwalks

- [Quay 1](../packages/sdk/src/quay.ts) supplies the lower walk, graded
  ends, risers and fixtures. Align `marina.terrace.section` with the
  entire boulevard link. Retain the activity prefix and stations.
- The [Earth binding](../src/city/marina/quay/layout.ts) joins the paved approach,
  boulevard and timber walk in order. Each `links` entry counts directed
  segments of one way. Piers consume the ordered `bayPier` group.
  `at` indexes the timber line, not the complete approach. Keep rails
  back at a direct junction. A separate landing needs an explicit step
  link in the selected street pack. Neither drawing opens a building.
- Use the directed `art.waterfront.survey.basin` ring for the shoreline,
  rail breaks, lookout and bank courses. The fountain jet must cross
  its selected pier edge. `shore.paths` stations run from the way start;
  signed shade offsets, roof style and planting rows survive streaming.
  In dev.121, set `shore.styles.<bank>.shelter` on all five banks or none.
  Schema 1: `covered` toggles posts and roof, not the station pad.
  Use one or two sorted `benchX` centres (−1.45…1.45 m, ≥2.16 m apart)
  and zero to three sorted `rackX` centres (3…4.24 m, ≥0.5 m apart).
  Leave ≥1.8 m between the last bench and first rack centre. Limit
  explicit profiles to 64 stations total, unique per way. Omission retains paired seats,
  three racks and cover. Use a matching client for changed contacts.
- Museum bays, canopy braces and pillars use metres from the first
  outline vertex towards the last. The plaza follows the adjacent walk
  in the opposite direction to the reservoir ring. Preserve its precision.

### Span assemblies

- [Span 1](../packages/sdk/src/span.ts) supports both a graded crossing
  and a scenic model. Pair [suspension](../src/city/peninsula/spans.ts)
  with `peninsula.span` and `art.suspension` on relief only.
- The east walk names the grade for tower splices, brackets, anchorages
  and hanger sockets. Side and main counts divide the cable into equal
  station intervals. End collars must fit inside each interval.
- Review the shaft clearance box and detail radius with the walk and
  camera. These are not presentation-only edits. Keep previous packages
  with the matching client; do not mix old layouts and new assemblies.

[Scenic Span 1](../src/city/spans.ts) (dev.81 and matching worker) is
optional on plain streets and relief. Put it in `city.json → art.scenic`
or reference a district file. The area stays resident; the worker draws
within `visibility` metres of the axis. No support, camera boxes or traffic.

- Supply `schema:1`, `steel` (`#RRGGBB`) and `twin`. Use grid metres for
  `start`, `end` and `length` (2,800–5,000). Set `width`, two `decks`,
  tower `braces` and a `cable` profile above the decks. Both runs meet
  at `anchor`; `halfMain` must be shorter than `halfRun`.
  Choose a truss `pitch` dividing the length and `halfRun` exactly.
- Optional `terminus`: one local Structure template in the Span vocabulary,
  placed at stations zero and `length`. Both count against the span budget.
- Optional `replace`: 1–16 distinct directed SGR1 motorway ways with
  positive grade, bridge flag and no tunnel, within 150 m of the segment.
  The worker verifies every point, ID, class, flags, half-width and grade
  before hiding those road drawings. Do not reuse crossing ways.
  Omit this field when no surveyed drawing needs replacement.
- Do not mix with the older `peninsula.bay`, `groups.bayBridge` and
  `art.suspension.steel` set. Retire that set only when pre-dev.81
  selections leave stock, offline and rollback use.

### Curved crossings

- dev.24 compiles the [Helix recipe](../src/city/marina/sweep.ts) to Deck 1
  and [Sweep 1](../packages/sdk/src/sweep.ts) with a winding finish.
  Provide the ordered spine in street metres. Bind each lookout by way,
  zero-based spine joint and surveyed far endpoint. A way may continue
  across the joint: the target checks both ends and node continuity.
- The grade follows z, but rails, mouths and portal limits follow path
  distance. Extend each surveyed branch length on the local normal.
  Stop the walking strip at the inset, not at the outer glass.
- Provide one even frame count per interval between the two portals and
  the lookouts. Each interior interval must span one turn. At most 192
  frames, 3–8 strand pairs, 768 frame-pairs. Both detail levels share
  half-frame screen mounts. Review lifts, clearances, trim and piers
  with the actual approach and camera, not as a paint-only edit.

### Elevated ribbons

- dev.25 compiles the [Bayfront approaches](../src/city/marina/ribbons.ts) to
  [Ribbon 1](../packages/sdk/src/ribbon.ts). Supply two one-way roads,
  a cycleway and a footway. Follow the road pack's directed node order,
  including the northbound carriageway. Specify each leg's way, far
  endpoint, half-width and lane count. Repeat a way only for consecutive
  legs in the same run.
- Use the shared z stations for bearings, shoulders and crown. Road
  and path grade limits differ. A taper reaches the **next** width at
  the joint. Inlay stripe half-widths are fractions of the local half-width.
- The clearance value splits low, solid approach intervals from the open
  crossing. It is not the soffit height or a grant of upper-deck travel.
  Review underside, camera bounds and the walk beneath both carriageways
  together. Use the matching compiler and client for older layouts.

- dev.26 adds [profiled runs](../src/city/marina/parkway.ts) for the East Coast
  Parkway, Ophir approaches and Merdeka crossing. Supply the street
  class, flags, grade, lanes, half-width and ordered `[x,z]` pairs for each
  way. The target checks every point and retains atlas drawing order.
- Select the grade by route. Map layers are not heights. Keep main ramps,
  links and flanking paths distinct. Sample at most 2,048 intervals
  across the network. Bearing rows are explicit: no automatic piers
  on the shore walks. Camera boxes and solid approaches follow the same
  profile as the road visible from across the water.

### Open canopies

- dev.27 compiles the [Barrage sections](../src/city/marina/canopies.ts) into
  [Canopy 1](../packages/sdk/src/canopy.ts). Keep the SGC2 vertex order
  and omit the repeated closing vertex. The target checks every point.
  Both roofs use the same column and fascia design; measure `neck`
  and fascia drops down from the finished roof. Paint with RGB hex or
  the Marina palette’s `white` and `steel`.
- The lawn gallery follows vertices `first` through `last`. Offset it
  south by `inset`, then west by one metre per vertex after `bend`, up
  to `setback`. Inspect the recessed wall, supports and path together.
  Neither roof grants a walkable level. Use older source only with its
  matching compiler and client.

### Site layouts

- To include a local layout, declare `"layout": "layout.json"` in `city.json`
  and add that file alongside it. Keep related pieces inline or use
  `<slug>.json` or, with dev.67, `<folder>/<slug>.json` (64 KiB each).
  Component references start at the district root. For example, even inside
  `harbor/layout.json` use `"shoppes":"harbor/gallery.json"`.
  - City art: `drawings`, `waterfront`, `skypark`, `details`, `walls`, `rows`, `masonry`, `horizon`, `landmarks`, `scenic`, `stands`,
    `overlooks`, `marquees`, `gateways`, `squares`, `rotundas`, `localHeights`, `fleet`.
  - Layout: `elevation`, `parkland`, `borders`, `marketHall`, `airport`, `shopfront`, each value in `shopfronts`, `coast`, `inland`, `marina`, `downtown`, `botanic`, `fort`, `lakeside`.
  - Airport: `atrium`, `fitout`; marina: `parkway`, `shoppes`; peninsula: `span`, `survey`, `terrain`; span: `toll`.
  - Market hall: `flags` (dev.162).
  - Landmarks: `walls`, `buildings`. Legacy peninsula skyline: `buildings` (dev.71).
  - Only those slots and the region library models above load files.
    Each name starts with a lower-case
    letter and uses up to 48 lower-case letters, digits and hyphens.
    No links, deeper paths, scripts, globbing or recursive includes.
    Pass resolved objects to `compileCity`. Folders never define area
    ownership, package keys or access.
- [Layout 1](../src/city/layout.ts) uses the exact street frame, x east,
  z south in metres. Ways use map IDs; node offsets use the selected road
  pack's local node indices. A trail path is an ordered list of ways or a
  reference to a reviewed way group in the city. Only the first path of
  a closed set loops. For an open set, `ends` trims only the first path:
  `from` and `to` must be nodes on its first and last ways respectively.
  Check junctions and endpoint order against the actual pack.
- Waterfront groups `scenic`, `promenade` and `coastTrack` use distinct
  way IDs, not display names. A cycleway may also have a deck role.
- Fitted drawings (dev.119, schema 1). Use the elevated street survey,
  matching grid and walk. Supply complete plans in `art`; keep each
  named source component within 64 KiB. Refit against the actual packs:
  the compiler cannot prove the on-site contacts by itself.
  - `depot` (New London) · station and plaza;
    `greenway` (NYC) · viaduct and stairways;
    `exposition` (Chicago) · museums and their approaches.
  - `conservatory` (Bengaluru) · glasshouse;
    `skyrail` (both New Delhi walks) · raised line and stops;
    `roadstead` (Mumbai) · moorings;
    `memorial` (Chennai) · monument and auditorium.
  - From dev.121, a Conservatory wing can set `gable` with `portalHalf`
    (2–4 m) and `sideBays` (1 or 2 per side, each 2.4–7 m). Fit the
    complete path and a visitor at either edge past both posts. Keep ≥2.4 m
    under the centre arch at its lowest point. Without this field the
    three equal bays retain their original fit and drawing order.
  - Use the [reader definitions](../src/city/streets/) for bounds.
    Preserve survey credits. No new boarding, shell access or paths.
- [Leisure 1](../src/city/streets/leisure.ts) (dev.119, `art.leisure`):
  `schema:1`, `frame`, `walk`, then optional `dogs`, `performers`,
  `seating` and `telescopes`. Omission **inside** the programme means
  off. Only an absent programme inherits earlier behavior. Use fitted
  quay stations and audience/sight indices, not new positions or media.
  Hall seats use exact local bench metres `[u,v]` or `[u,v,guest]`
  (guest 0–7 occupies the bench). Removing a seat cue leaves its solid.
- Boulevard 2 and Old Town 2 (dev.119) use a [motif book](../src/city/streets/heraldry.ts)
  of up to 16 named drawings. Flag slots accept an ID or `null`. Each
  motif has 1–12 folds, 1–12 bands and at most 24 expanded patches.
  The cloth does not change access. Use schema 1 with older workers.
- Fitted parcels (dev.118): supply the complete ordered ring and surveyed
  height. Identify each lot by its first directed wall and vertex count,
  not just its first corner. Applies to Civic, Old Town, Harbour,
  Boulevard and Precinct. Keep each lot in one group. Earlier clients
  can reject or misidentify same-corner neighbours; use the matching
  worker for these pairs.
- [Townscape 1](../src/city/streets/townscape.ts) (dev.117, `art.townscape`).
  Private elevated Zürich walk only. Supply schema, frame and walk. The
  ordered `quarters` list contains each selected `precinct`, `oldTown`,
  `boulevard`, `civic` or `harbour` exactly once. Omit unselected drawings
  and their area references. An empty list leaves the ordinary surveyed
  buildings. Always supply river, fabric, tram, roofProfiles, ridges,
  gatherings and streetLife. Omitting the composition itself selects the
  previous five-group reader, not an empty town.
  - `sett`: [cos, sin, width, depth], 0.1–0.6 m. `eaves`: [low, variation]
    of the reflected roofline in vertical direction units, sum ≤0.8.
  - Project the local [east, south] point onto the `water.axis` unit vector.
    `ripple`: [start, end, sheltered scale, open scale], scales 0.1–1.
    `blend`: [start, end]. Both intervals span 10–12,000 m. `sheltered`,
    `open` and additive `shallows`: linear RGB triples, channels 0–0.35.
    No support, terrain or access from surface colours.
- [Precinct 1](../src/city/streets/precinct.ts) (dev.116, `art.precinct`).
  Private elevated Zürich walk. Frame, walk and ODbL credit. Closed
  exteriors only. Omit groups with empty arrays, not missing fields.
  - Up to two terraces and two squares. Across them: 72 surveyed lots,
    1,400 ordered corners, 120 m of retaining wall, 96 shop bays and
    940 upper lane windows. Supply [east, south, angle in radians] for
    fitted buildings. Dimensions in metres. Integer RGB finishes.
  - A terrace has a basilica, optional island gallery and chapel,
    parapets, optional public steps and quay shops. Match the tower cap
    to its distant profile; both narrow towards the finial. Each aisle
    has a pitch and lower-window pattern. The portal fan uses [count,
    outer radius, going, rise, sill]. Its solid does not grant support.
  - A square has 1–3 cross-plan or hipped churches. A roof seat uses
    [x, z, angle, width, depth, eave, rise, hip]. Local clock hands stay
    animated by the client. Choose wings, stepped halls or cloisters
    and up to 48 houses with one or two directed [first, last, bays]
    fronts. A gable title and awning are mutually exclusive.
  - The worker verifies full parcels and source heights. A shared corner
    and vertex count do not imply the same lot. A second assembly cannot
    claim the same surveyed building. Preserve public approaches when
    placing fountains, monuments, benches and café tables.
- [Fabric 1](../src/city/streets/fabric.ts) (dev.115, `art.fabric`).
  General street treatment for the private elevated Zürich walk. Frame,
  walk, ODbL credit. All dimensions in metres; colours are integer RGB.
  - Up to 24 convex open districts, 3–16 clockwise corners in east/south
    coordinates. First matching district and exclusive height limit at
    the lot's first corner select historic, modern or ordinary. Explicit
    survey materials, roof profiles and fitted buildings take precedence.
  - Four [bay pitch, storey height] pairs, two shop widths and fallback
    roof pitches. Up to 32 [title, sign style, wood, stock] shops.
    Stock is paper, bottles or boxes. Signs do not open buildings.
  - Setts and slabs use [pitch, width, paint]. Choose the shopping and
    rose-granite streets by name. Each furniture pattern repeats 1–16
    lamps, post groups, hydrants or gaps at 18–120 m intervals. Named
    exceptions skip only automatic placements. The worker enforces
    road, track, tree, stop and public-passage clearances.
- [Boulevard 1](../src/city/streets/boulevard.ts) (dev.115, `art.boulevard`).
  Same survey. Optional terminus and monument; up to six frontage groups,
  24 houses and 1,000 opening units. Keep full directed lots and heights.
  The worker matches every corner to geography, not just the lookup key.
  - The entrance faces local +z. Edge ranges are half-open. Join both
    wings outward from the arch. Each store slot selects a closed bay;
    an optional lantern or ribbed canopy must fit its range. Vault bays,
    roof ribs and lower arcade are independent. No boarding or interior.
  - Choose 1–4 non-overlapping fronts per house. Edges may span shallow
    bends but not a corner. Change upper windows, ground bays, shop
    displays, dormers and corner features on the same lot. Tables and
    the fountain basin have contacts. Keep their public approaches clear.
- [Harbour 1–2](../src/city/streets/harbour.ts) (dev.114/120, `art.harbour`):
  an independent lake area on the private Zürich walk. Use local metres,
  grid, walk, ODbL credit, outer and shore bounds. Water stays at zero.
  - Up to twelve closed piers. `bank` is a complete directed shoreline
    edge [x,z,u,w]; `run` has 2–4 [x,z,width] stations. Only the first
    gets a gate. Check its fit to the bank and the direction out to water.
    Three-dimensional landings and floating decks grant no access.
  - Fit up to eight sheds and an optional comb-shaped bathhouse to whole
    parcels, retaining the contacts. `grade` selects pavement rather
    than water level. Match all projecting wings to mapped hut ends.
  - Schema 2 requires `ensign`: one folded motif (as for Boulevard),
    `null` for bare staffs, or `{seams,paints}`. Start at 0, then specify
    1–6 increasing integer divisions up to 256. The last sets the scale
    on both axes. Supply one RGB per cell, fold first then top to hem.
    The club and optional stern mount share this drawing. Insert at most
    one [along,height,across,size] in `ship.rig` in drawing order. Remove
    any baked flag from the rig. Schema 1 keeps its string-only rig
    and original shore cloth. Pair city and worker on rollback.
  - Optional ship: `berth` [along,out,radians] relative to the selected
    pier start. Order sections [along,half beam,height] stern to bow.
    Paint the hull, trim, deck and waterline in that order. Detail
    and distant silhouette share the hull and rig.
  - `drawings`: up to 20 named components, 12,000 expanded face units,
    used once across detail, horizon and rig. Reuse Civic bays, mounts
    and near/far trim with **no solids**. Only boxes, panels, rods,
    quads, signs and capped `["drum",x,z,base,top,r1,r2,colour,sides?]`
    (even, 4–32). A fifth mount value `"mirror"` reflects local z,
    keeping signs readable. These additions apply only to vessel sheets.
  - Up to 12 sails, 112 moored craft including repeated rack slots,
    32 swans and 32 buoys. Place shore fixtures on terrain, not the
    water plane. Limit the quay to 128 seats, 1,200 m of railing and
    192 planting slots including gaps. A zero scale skips a tree.
- [Old Town 1](../src/city/streets/old-town.ts) (dev.113, `art.oldTown`):
  one Area 1 component for the private Zürich walk. Supply `frame`, `walk`,
  ODbL credit and bounds in metres. Leave 64 m clear around the inventory.
  - Use full ordered parcel rings and source heights. Up to 48 `houses`
    select `edge` [first,last] along the public side (last 0 closes the
    ring), storeys, roof, windows, an optional oriel [column,colour] and
    one or two `shops`. Keep bends within 60 cm. These are displays:
    no wall removal or door access. At most 640 upper windows.
  - Up to 12 `porticoes` use the first edge, from left to right. Bind
    each to a complete `survey` footway by ID. A covered path (grade −1,
    tunnel) must pass behind the piers and in front of the closed rear.
    A ground-level approach runs outside, not through the building.
    The worker checks the actual way and parcel before drawing.
  - `bays`, shaft, spring and rise set the arches and pier contacts.
    Use sash, stepped or timber elevations. The 3–6 m public strip
    follows terrain and stays pedestrian-only regardless of trim.
  - `hall` uses a pavement datum on the portal side. The council house,
    water arches, up to 12 terrace rows and optional lobed fountain
    grant no floor, road, river crossing or interior.
- [Civic 1](../src/city/streets/civic.ts) (dev.112, `art.civic`):
  a relief-fitted group of buildings and a public square on the same
  private walk. Bind `frame`, `walk`, source credit, origin [east, south]
  and angle in radians. Local +x follows [cos(angle), sin(angle)].
  `focus` is [x,z,radius]. Put this field in its own Area 1 part.
  - `drawings` maps up to 20 names to district components. A sheet
    contains named `bays` and ordered `mounts` [bay,x,z,turn]. Bays
    contain `parts` and `solids`, never other sheets. Select sheets
    once, in draw order, in `buildings[].sheets`. Total ≤32,000 face
    units after repetition and trim; ≤48 contacts per sheet.
  - [Course tuples](../src/city/streets/civic.ts) use metres and integer
    RGB. Use boxes with closed soffits, wall panels, rods, quads, signs,
    turned profiles, arch rings, coursed masonry, glazing and stroked
    inscriptions. `{near,far}` swaps visual trim only. Surveyed walls,
    lamps and contact share one site; no new entrance or floor.
  - For a blocked flight, use `["steps",x,z,width,depth,going,top,rise,
    count,even,odd,trim]`. Descend toward +z from the first tread centre.
    Optional trim is [nosing RGB, joint RGB, pitch, stagger] or null.
    Cover the whole flight with a [x,z,width,depth,height] solid.
    Permanent plinths or treads must back each solid at both distances.
  - Supply the complete ordered parcel ring and source height. Bind
    once against the selected context before drawing. Simplified entrance
    screens must follow the original curved perimeter within 20 cm.
    `square` selects paving courses, drains, seating, tables, lamps and
    spray on existing terrain. It cannot move the shoreline or the roads.
- [River 1](../src/city/streets/river.ts) (dev.110, `art.river`):
  elevated plain streets, currently the pinned Zürich walk. Local metres
  east and south. Bind the common deck level to decimetres and list up to
  12 crossings in draw order. Select segmental vaults, haunched girders,
  pierced galleries, lattice footways or splayed approaches. `half` is
  dry half-width, not permission to walk beyond the visible section.
  - Supply each complete directed SGR1 way in `survey`, including highway
    class, half-width, grade, flags and centimetre-exact `line`. A deck
    needs longitudinal public footways and measured ends. Only matching
    ribbons are replaced; the street network stays intact.
  - At most one market platform. Select the platform ring, two vertex
    pairs on opposite shoreline polygons, rail edges, dry strips, joints,
    optional canopy and explicit temporary detours. The client checks
    both land joins and the full road surveys before drawing.
  - `bank` runs face downstream or upstream with water on the right.
    Select coping, steps, paths, floats, canopies, launch and landings.
    Floats and boats do not create walkable land or a service.
- [Townscape surveys](../src/city/streets/townscape.ts) (dev.111,
  same private walk). Use one local component per declared slot:
  - `art.tram` (Tramway 1) can reference separate `tracks` and `spans`.
    In local centimetres: up to 500 lines, 6,000 segments and 60 km.
    A span lists its two anchor bits, endpoints and increasing hanger
    distances. Up to 24 static cars: 21.4 or 28 m on the selected rails,
    with post, name, destination, route and blind paint. A removed car
    removes its solid. No passenger route or change to street routing.
  - `art.roofProfiles.profiles` (Roof Profiles 1): first vertex key
    `"x,z"` in centimetres → 0 or [degrees, rise in dm, grade × 10].
    Negative grade selects a hip. No change to the wall footprint.
  - `art.ridges.bands` (Ridges 1): one to three equal-length skyline
    bands, far to near. From `bearing` in `step` degrees clockwise,
    sample [slope × 10000, altitude in tens of metres]. Keep credit
    and frame with each selection.
- [Parade 1](../src/city/streets/parade.ts) (dev.109, estuary
  `art.parade`): dress a street independently of opening any shop.
  Bind `frame`, `walk`, source `credit` and an `anchor` of joined surveyed
  parcels, outer ring and original height. Local metres as for Shopfront;
  poses [X, Z, angle] use radians. Keep the mapped shells and street graph.
  - `road`: kerb, opposite kerb and cycle track use ordered
    [X, Z, slope] segments. The first extends left. Split paving and
    road markings at junctions. `clear` bounds ordinary planting.
  - `furniture`: median gaps, drains, planting, lamps, rack, freestanding
    sign and utility cabinet. Check the walking, riding and vehicle lanes.
  - From `start`, each of up to 16 `fronts` ends at the next party wall.
    Choose an elevation, eave, paint pair, optional sign, seating and
    awning. Use `roof` over an independently authored shopfront.
  - Up to eight `elevations`: repeat closed [Detail](../packages/sdk/src/detail.ts)
    boxes, rods and quads with literal paints at [X, Z] mounts. At most
    4,096 budget units including all repetitions. Keep solids against
    permanent panels, not near trim. Stair displays have contact but
    cannot grant a second floor. Test changes as physical revisions.
- [Overpass 1](../src/city/streets/overpass.ts) (dev.108, estuary
  `art.overpass`): bind the frame and walk, complete connected stair
  and elevated footway traces, grade, flags and widths. Select one or
  two approaches in `arms`, one entrance side, gallery and folded return.
  Each arm runs outward from 1.08 m at full height to step zero. Profile
  pairs are [end station, remaining steps]; repeat a step for a landing.
  Treads 0.24–0.4 m, risers 0.14–0.19 m. The drawing, camera constraints,
  contact and safe sharing entrance use the same plan. Changing a stair
  is a physical revision, not a paint edit.
- [Shopfront 1–3](../src/city/streets/shopfront.ts) (optional estuary
  `layout.shopfronts`): use 1–32 entries keyed by their exact `id`.
  Each entry can reference one file and belong to its own area. Never
  combine with the original single `layout.shopfront` (schema 1). Pair
  the reader with its matching client and a new walk.
  Schemas 1 and 2 replace one mapped block: exact directed `ring` of four corners starting
  at the front left as viewed from the street, plus original `height`.
  In local metres +X runs right, +Y up and −Z along the left party wall.
  `entry` is [centre X, Z, width, height]. Keep the double-door swing
  and through aisle clear of `solids` [min X, min Z, max X, max Z, height].
  The ceiling and lintel also limit the camera. Drawing grants no access.
  Each group repeats `pieces` [finish, colour, X, Y, Z, width, height,
  depth, optional yaw, pitch, roll] at `at` [X, Y, Z, yaw] mounts. Angles
  in degrees; at most 4,096 parts after expansion. Place signs and lights
  in the same local frame. Omit the entry to keep the block closed.
  Schema 2 adds brick, tile, cane and spun brass finishes. Preserve
  `height:0` when the pack has no height. Only then provide `rise` for
  overhead clearance, above `ceiling`. A shade lies flat unless pitched;
  use pitch 0 for a wall contact.
  Schema 3 (dev.108): supply 2–4 adjacent directed `parcels` with one
  measured pack height and their outer ring. Each shared party wall must
  coincide. Add cement and terrazzo, up to 192 authored groups and one
  `fittings` array (inline or one local file). The compiler prepends it
  as a fixed group; 6,144 expanded parts total. Optional `opposite`
  fronts the far side of the street; `company` places up to six people
  in the room in local X/Z with heading in radians. Neither grants access.
- [Market Hall 1](../src/city/peninsula/market-hall.ts): pair `layout.marketHall`
  (`art/ferry-building.json`) with San Francisco walk-v3 and the surveyed
  `clock` on way 558731934. Omit it on walk-v2. Banks run in increasing
  local X; −1 faces the street, +1 faces the bay. ±2 marks the street
  (+) or waterfront (−) exterior instead. Do not overlap banks on one
  side or span a cross-passage. Each `[unit,name,trade]` occupies one
  equal-width bay; unit labels may repeat.
  - Dev.162: optional `flags: {motifs, slots}` inline or in one district
    file. Use the [motif book](../src/city/streets/heraldry.ts) above,
    exactly two folds per drawing. Each band is
    `[first,end,topLeft,topRight,hemLeft,hemRight,lift,rgb]`: folds
    [first,end), vertical fractions from top to hem, lift 0–0.02 m toward
    local +Z and integer RGB. Eight slots in local X order
    `[-17.45,-36,-64,-95,17.45,36,64,95]` m. Use a motif ID or `null`
    for a bare pole. No change to the clock, poles or walking space.
  - Omit the field for the original solid colours or older clients.
    Earlier compilers reject it; earlier renderers still draw the solids.
    Pair a flagged study with its supporting private Solo worker.
- [Airport 1](../src/city/airport/layout.ts): give each hall’s complete directed
  SGC2 outlines and source heights, including overlaps. Keep both jambs
  outside the opening. The first cut supplies the walking floor; remaining
  cuts retain walls only. `aisle` measures setbacks and furniture spacing.
  The gallery backs onto a closed apron. After projection the north route
  increases in z and the south route in x; stop on opposite sides of the pool.
  Each roof course is [half width, half depth, offset, height]. The first
  meets the falling water and the last defines the ground ellipse.
- [Airport 9](../src/city/airport/fitout.ts) pairs an ordered `atrium.rooms`
  inventory with `fitout` 1. Match the four hall IDs in order. Use
  [bays](../packages/sdk/src/bays.ts) in each hall’s threshold frame;
  keep the centre 10 m open to the guide stop. Match the first door to
  the gallery approach. Bridges follow stand order and do not grant
  access. Retain `aisle.rows` and `columns` **only** for Airport 1–8,
  until those sources and their selections retire.
- **Airport 10 · dev.66 and matching client.** Use `fitout.schema: 2`.
  Give each surveyed hall one interior under `fitout.terminals[hall.place]`,
  without a second `id`. Keep the gallery first for the covered approach;
  side halls may follow in any order. The one to four distinct hall IDs
  select concourse sign tiles 1–4, not array positions. Place IDs must
  be unique and distinct from the atrium. Missing and unused interiors
  fail. Entrance, aisle, wall and apron checks still apply. Retain the
  positional reader until Airport 9 leaves source and rollback support.
- A footprint matches the first vertex and vertex count, not a nearby
  building. Edge and cut indices start at zero. Model angles are radians;
  bus dwell and interval are seconds, cruise is metres per second.
- [Downtown 1](../src/city/downtown/layout.ts) binds the three ways, Customs
  arcade and MRT stations to directed outlines and source heights. List
  the eight market spoke indices in ring order. The first temple edge
  gives the hall axis. ION’s upper volume is separate from the podium.
  Project each exit node onto its side or use the midpoint. Both jambs
  must fit. Only the arcade shortens a wall, never the station stairs.
- [Coast 2–6](../src/city/coast/layout.ts): give `shore.first` and a contiguous
  `shore.line`, the complete `park` ring and the trimmed `walk`. Supply
  ordered [x,z] pairs on the centimetre grid without repeating the first
  point. The worker compares every position before rendering.
- [Coast 3](../src/city/coast/park.ts) adds `furniture`. Its zero-based `landing`
  must join the first pier point at an interior walk vertex. The worker
  also checks the mapped node ID. Keep signs, fixed shelters and the
  picnic shade clear of every walk segment and both arms of the pier.
- Size the shelter posts, table aisle, lantern and camera box against
  `drawings.parkDetails`. The same section drives mapped and repeated
  shelters. Station cycles use the original way distance, never a clipped
  window. Site changes require a matching worker and physical review.
  Omit `furniture` only for Coast 2. Retire that adapter when no supported
  source or selection uses Coast 2.
- Beach and anchorage indices use the full
  mainland ring, increasing east to west. Each reach is [start, end]
  or [start, end, rock tip]. Leave gaps for piers and inlets. Verify
  both axis marks and the jetty channel against the selected pack.
  Offshore stations must decrease in x. Rows run west for `run` metres;
  `depth` and `spread` measure seaward distance, not water depth.
- [Pier 1](../packages/sdk/src/pier.ts): give the entire second trail
  as `jetty.line` and its internal way breaks as vertex indices in
  `joins`. Check every way in order. The middle of `jetty.cross` shares
  the last node, its first node meets the short survey stub. Match the
  stub end and width without extending pedestrian access.
- Provide full `outline` rings for shelters and arcades. Only shelter
  roofs are replaced; columns, tables and the playground stay solid.
  Signs use [edge, metres along].
- [Coast 4](../src/city/coast/arcades.ts) adds `arcades` alongside `furniture`.
  Supply `fronts` for each terrace and market. Each triple selects
  an edge, signed bay count and zero-based starting position in the
  repeating designs. Positive counts serve customers. Negative counts
  add screened windows on terraces only. Omitted edges are walls.
  Keep the whole recess inside the measured ring, including concave
  returns. Check clear width after both jambs, not just the edge length.
  Retire `open` and inferred bays with the last Coast 2–3 source; retire
  the corresponding rendering defaults with the last such selection.
- Pair `arcades` with `drawings.hawker` for shop depth, pendant hardware,
  canopy span and roof pitch. Frontage edits require physical review.
  Terrace roofs use [first vertex, last vertex, high edge in metres].
  Market hips span vertices a to b with optional fractional cuts (0 to 1).
  The first sets building height; a four-sided annex can use its own depth.
- [Coast 5](../src/city/coast/park.ts) adds `playground.structure` and
  `planting.landscape` together. Keep `furniture` and `arcades`.
  Replace the old shared reach, swing and slide heights with two
  independent runs. Check the tower, slide mouths, landing contacts
  and rubber mat against `drawings.parkDetails`.
- Reserve the full play area, dog lawn and 3 m planting beds inside
  the park, off the walk. Check the two clearings against the mapped
  cycleway at bind time. Planting changes require physical review.
  Retire shared-run input and the original grounds adapter with the
  last supported Coast 2–4 source and selection.
- [Coast 6](../src/city/coast/strand.ts) adds `marine` to a complete Coast 5.
  Pair sand, granite, formation and vessel profiles with `drawings.strand`.
  Keep the tide bands ordered through both wave extremes. Groynes need
  at least two edges. Neither the mat of sand nor the rocks create land.
- The channel excludes vessel centres. Generated rows skip those stations;
  fixed placements inside are errors. Project along the surveyed beach
  axis and place each centre beyond the last shore crossing. Reserve
  9 m for a sailboat or 43 m for a ship against the shore and both pier
  arms, independently of the channel. Changing the design or stationing
  requires a new selection. Retire the centre-only placement path and
  original profiles with the last supported Coast 2–5 source and selection.
- [Inland 1](../src/city/inland/layout.ts) pairs all park, water and building
  outlines with their layout keys. Supply each ring once, in pack order.
  Give each surveyed way its line and half-width. The pavilion spur and
  bridge must share the selected node. Trail coordinates precede offsets;
  omit the repeated first point of the circuit.
- [Garden Pavilion 1](../src/city/inland/pavilion.ts) pairs
  `botanic.bandstand.pavilion` with `inland.garden.seed`. Omit both for
  older selections. Keep the full directed approach, forecourt, design,
  planting and symphony drawing in the same area. This is not the
  reservoir spur.
- The east stair faces the first footway node. Keep the upper grille
  supported, the lower rail open on that face and the hedge and flower
  rings broken at the steps. The spire sets the camera collision ceiling;
  the mapped outline stays solid. Use a matching worker for contact edits.
- [Concert 1](../src/city/inland/concert.ts) adds `botanic.stage.concert`. Omit for
  older gardens. Bind the full stage and lake outlines (`lake` indexes
  `botanic.lakes` from zero), unshifted shore footway, service ways in
  `groups.palmValley` order and `art.drawings.symphony` together. Preserve
  direction, class, width, grade, flags and public foot access.
- `deck.height` sets the stage contact height for the camera. The deck
  adds no support and the avenues grant no new driving access. Apply
  the palm cycle after reserving beds. Use a matching worker for edits.
- [Garden Walk 1](../src/city/inland/garden-walk.ts) adds `botanic.walk`. Omit for
  older gardens. Pair the design with the orchid and symphony drawings,
  Inland 1 hall, garden and water rings, and the complete orchid way.
  Supply the other nine directed ways in `paths`. Omit the repeated last
  node of the sundial circuit; the compiler restores it for the atlas.
- Select waterfall, white swans and black swans by distinct zero-based
  lake indexes. Use the shared bank design outside the concert lake.
  The service, bridge and barrier rules still come from the selected
  packs. Use a matching worker and a new selection for physical edits.
- [Journey 1](../src/city/inland/journey.ts): optional `estuary.activity.journey`
  selects cues, framing, and up to 12 ordered trail spines, each at
  most eight directed legs. Only surveyed public paths can participate.
  Check strict progress along the chosen axis, bounds and adjacent
  endpoints. No additional access. Earlier selections omit the field.
- [Hill Assembly 1](../src/city/inland/hill-assembly.ts): optional `fort.assembly`.
  Directed way traces in approach order (entry, exit, bend), upper and
  lower stair landings, six greens, garden approach and aisle. Pair with
  the Inland 1 stair, tunnel and six-point wall and Relief 1 bench. Keep
  both faces of each arch clear. A covered anchor is not a new route.
- [Lake Assembly 1](../src/city/inland/lake-assembly.ts): optional `lakeside.assembly`.
  Check the entire centreline against both banks, the pavilion against
  the roof drawing and oriented fork, and register tower, lodge and
  shelter against Inland 1. Use the same design for deck support and
  footings. Only the mapped spur leads onto the floor. No access from
  drawn jetties, moorings, boats or planting. Omit absent assemblies on
  earlier sources, never mix surveys between selections.
- Inland and the long Coast 2 traces store successive centimetre steps.
  Keep earlier layouts with their matching tool and shell. Coast 1
  offsets from the first point are not steps.
- [Relief 1](../packages/sdk/src/relief.ts): `hill.terraces` runs north to south with
  rows running west to east. Use pitch-aligned origins, zero outer edges
  and a level cell enclosing the well. Its four corners set the stair rise.
  Use an even number of well sides, tread rise ≤25 cm and run ≥16 cm
  on the walking line. Keep the summit separate from the gate footprint.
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
- Use [moving fleets](#moving-fleets) for scenic laps and
  [waterscapes](#waterscapes) for visibility and reflection planes.
- Helix spiral stations use metres along the deck. Its ramps and the
  Bayfront crossings use map z coordinates. Parkway bearings follow the
  channel on z, the basin and river on x. Grade endpoints use the same axes.
- The bridge path runs east from the roof to the gardens. Supply one
  street way per leg, except the indoor crossing (`null`). Set `groundFrom`
  to the x where ground-level walkers can join the garden steps, between
  path points 5 and 8 (zero-based, end excluded). Group concentric
  Supertree rings by tree. Terrace stations use metres along the promenade.
  Stage facings are unit vectors. Sculpture parts use local centres and
  radii ordered along the jet, across the face, then up.
- [`shoppes.gallery`](#connected-galleries) uses stations along the
  frontage and offsets inland. Keep floor labels and lift clearance
  aligned with the supported level profile.
- Planting grids sample one candidate per step, starting at the northwest
  corner plus inset, with jitter inside the cell. Keep each grid within
  40,000 candidates. Changing its extent changes the planting sequence.
- [Peninsula](../src/city/peninsula/layout.ts) binds the east walk and
  its approaches. Keep ground and shore in the [survey](#streets-on-a-survey)
  and the skyline in [surveyed models](#surveyed-skyline-models).
  Keep distant block sizes and ranges in `art.horizon.mass`, not the foot grid.
  Legacy frontage corridors use an open interval on `axis` and a half-width
  across it. For Z, x = origin.x + slope × (z − origin.z); for X swap
  axes. First match selects murals and solid versus striped awnings.
- [Plaza 1](../src/city/peninsula/layout.ts) (dev.92) is an authoring
  choice for `span.toll`, not a new City 1 reader. Supply `schema:1`,
  `center`, `range:[replacementMargin,canopyRange]`, `apron`, `booths`,
  full SGC2 `walls` with source heights and 2–12 `lanes` in lateral order.
  Each lane pairs complete inbound and outbound SGR1 surveys. Use an even
  count of forward, at-grade motorway or motorway-link lanes. Keep each
  junction in the apron’s central band and aligned with its booth.
  The compiler derives split, merge, lane IDs, pair count, replacement
  footprints and centimetre taper distances. Do not repeat them. Supply
  no `walls` in `peninsula.survey`; omit `pairs` and `plaza` in the
  signed connection. Keep the inline pre-dev.92 form below until all
  supported source selections have migrated. No runtime format change.
- With dev.93 and a matching reader, set `apron.guides`:
  `lanes` (1–6 approach lanes), `fan` and `solid` (increasing half-widths
  in metres, from the narrow end to below the full apron). The inner
  dividers switch to the booth count at the fan and become continuous
  beyond the second width. Spacing scales with the pavement. Omit
  `step` to use booth pitch at full width, or specify a fraction of
  half-width that still meets every interior island within 0.55 m.
  Keep both edges clear of paint.
- `span.finish.walk.sign`: positive setback beyond each end (≤24 m) and
  lateral offset toward the outside of the walk (≤12 m). Leave 1.3 m
  beyond the walk for the face. Set the viaduct joint inside and paving
  up to 14 cm outside the rail axis, 1 cm beyond the deck half-width.
  Admission checks both signs and the return rails against the actual
  pedestrian route. Keep pre-dev.93 defaults until those clients and
  selections leave offline and rollback support.
- With dev.94 and its shell, set `span.toll:null` to **keep mapped roads
  and walls** instead of building a plaza. Never infer this from missing
  data. Use signed approaches and separate street layers. No
  replacement lanes, walls, `signs.plaza`,
  `connection.pairs` or `connection.plaza`. Set `connection.clear` to
  `[rowDepth,radius]` in metres (0 < radius ≤ depth ≤ 48).
  Keep road guards and landing rails. Retain `wall shadow coping` in
  `palettes.toll`; omit `line inset sign setback bottom top column kerb`
  from `drawings.toll` and unmount unused booth Details. Check the
  mapped roads’ own access and guard selection separately.
- With dev.95 and a matching shell, supply `peninsula.survey.roads`:
  1–128 whole SGR1 traces, separate from the walk and plaza lanes.
  Use signed approaches and separate street layers. No duplicate IDs,
  clipped fragments sharing IDs, border or scenic replacements on these ways.
  - Surface motorways and links (flags 1 or 9) retain the road and add
    a guard and travel barrier, even outside the deck window.
  - Grade 1 motorways (9 or 41) and cycleways (24 or 56) inside
    `connection.extent` yield their drawing to the span, not their
    support. Only the surveyed east walk carries visitors.
  - Omit `groups.highway` and `groups.gateDeck` together. Keep both
    ID lists on older sources until those selections leave stock,
    offline and rollback support.
- Legacy `peninsula.survey`: one entire SGC2 outline with source height per
  crossing replacement. Keep [ordinary heights](#local-wall-heights)
  separate. Legacy inventories can include local heights, café and skyline.
  Record whole SGR1 ways in east walk, plaza approach, vista and toll lane
  order before reversing, bridging a gap or cutting a trail. Keep ordinary
  [street borders](#mapped-street-borders) outside this inventory.
  Pair the split half of the lane list with the merge half by booth.
  Check class, width, flags, grade, every centimetre step and junction.
  A compressed trace is an identity check, not a source of travel rights.
- `span.connection` 1: signed SGR1 ways in portal-out order,
  final north segment count, split/merge pairs, window half-extents,
  label radii, plaza margins and planting setbacks. Lower to a single
  survey inventory before checking direction, joins and stops. Omit
  `approach`, `vista`, `vistaStop` and `groups.tollLanes` when present.
  Retain these unsigned fields on older sources only.
  With dev.88 use `plaza:[replacementMargin,canopyRange]` and select
  overlooks separately. Keep the third range (or unsigned defaults),
  `span.overlook`, old toll paint and viewer profile together without
  `art.overlooks` until pre-dev.88 selections leave stock, offline and
  rollback support.
- Keep the east walk separate from the other deck ways. Check portal
  nodes, rails and heights at both ends. The bay anchor is a distance
  from the start along the span. Boat rows advance by `step` per vessel;
  colors repeat in order. Angles and turns use radians.
- dev.82: set `peninsula.span.wallRange` (metres, 0 < range ≤ 5,000)
  for sector coverage around crossing walls. Do not mix with the old
  skyline inventory, `peninsula.districts` or its drawing and paint tables.
  Retain the older district range and exhibit requirements together until
  pre-dev.82 selections leave stock, offline and rollback support.
- Compare the resulting snapshot before selection. Check referenced packs,
  locators, ground, visuals and rights separately. Successful compilation
  does not grant a runtime capability, a Live room, or publication.
