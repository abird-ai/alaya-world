# Local outdoor previews

Development tools `@alaya/world` · Bun 1.4.5 · readers 1–3. Not a registry
release. The dev.122 guest build pairs with a separate hosted renderer.
No sign-in, draft upload or geographic authority.

## Use one regional workspace

Use the **single** `alaya-world.js` supplied for your regional revision.
Check its SHA-256 against the maintainer's independently supplied digest
**before** running it from a trusted directory outside the region. Check
`--help` for the expected version and any pinned preview destination.
No tools or application checkout, Git operation or regional install needed.
Keep LICENSE and THIRD-PARTY-NOTICES.txt with the command.

```sh
tool=/absolute/path/to/alaya-world.js
region=/absolute/path/to/alaya-world-sg
bun --no-install --no-env-file "$tool" --help
bun --no-install --no-env-file "$tool" --workspace "$region" inspect rain-court
bun --no-install --no-env-file "$tool" --workspace "$region" validate rain-court
bun --no-install --no-env-file "$tool" --workspace "$region" build rain-court
```

- Omit `--workspace` to use the current directory. Only the launcher selects
  the root. Operations read `region.json` and `districts/<slug>/court.json`
  (local UTF-8 JSON, ≤64 KiB each). Use a trusted, stationary workspace, not
  a concurrently changing mount. These tools are not an execution sandbox.
- All operations check the same layout. Inspect includes IDs, geometry bounds,
  attribution and expanded part counts. Validate returns the compact identity.
  Build adds a workspace-relative `exports/<root>.court` path. Existing bytes
  must match. No Git state, model scripts, source URLs or network required.
- SDK: import `workspace`, `compileCourt` or `courtLayout` from the package
  or directly from the packed `alaya-world.js` (dev.122+). Importing it
  does not run a command, read a region or start a listener.
  `workspace(regionPath)('build', 'rain-court')` is the same operation.
  `compileCourt(regionJSON, layoutJSON)` returns summary, inspection and bundle
  bytes without writing. The physical root identifies **only** the emitted
  payload. Preserve original source and credits separately; don't use a local
  preview digest as publication provenance.

## Layout v1

```json
{
  "schema": 1, "kind": "court-layout", "region": "earth/sg",
  "destination": "sg-sample",
  "frame": {"id": "sample-local", "kind": "local", "axes": "east-up-south", "units": "metres"},
  "provenance": {"origin": "original", "representation": "fictional", "license": "MIT", "credit": "Sample author"},
  "bounds": [-8,8,-4,4], "seam": 0, "level": 1, "paving": ["#bbaa99","#eeddcc"],
  "arrival": {"x":-5,"z":0}, "seat": {"id":"rest","point":{"x":5,"z":0}},
  "screens": [{"id":"pier","rect":[-4,-3.5,-3,-2.5],"height":2,"color":"#805544",
               "repeat":{"count":5,"step":{"x":2,"z":0}}}]
}
```

- Exact fields; schema in [court compiler](../src/court/compile.ts). Use stable lower-case
  slugs, ≤48 characters. Prefix destinations with lower-case country code
  and hyphen. The registered authoring region is **not** a world anchor.
  Only original fictional MIT layouts, no imported data or rights inference.
- Coordinates are multiples of 1/16 m within ±32 m. Rectangles are
  `[west, east, north, south]`. One flat floor, split at the seam X.
  Keep the rectangle between arrival and seat plus 0.375 m clear. This
  deliberately narrower subset guarantees a direct walk across the seam.
- Screen heights 1–8 m. Optional repetition includes the first part (2–24).
  A screen crossing the seam contributes one part on each side; limit 24
  per tile. Each part is both solid and visible. The app rechecks the
  geometry, camera and navigation independently.
- File: `alaya-court/1 application/json`, lower-case SHA-256 of the payload,
  then the compact UTF-8 JSON payload (≤32 KiB), separated by LF. No final LF.

## Singapore waterfront · reader 2

Use `inspect`, `validate` or `build promontory` with the same regional
workspace. [Layout](https://github.com/abird-ai/alaya-world-sg/tree/main/districts/promontory)
and [schema](../src/court/waterfront.ts):

- `waterfront-layout` reads a sibling `osm.geojson` (≤64 KiB). Check the
  pinned map digest, identity, credits, feature references, shared nodes,
  paving and closure before changing the layout. No network acquisition.
- WGS84 longitude/latitude → EPSG:3414 east/north. Subtract the declared
  metre origin before rounding to 0.1 mm; local +Z is south. Y=0 is a
  design plane, not surveyed height. No rescaling to court bounds.
- Order 2–8 pedestrian ways into one 4–24 vertex loop, ≤800 m. The first
  node is arrival. Name a subsequent node for the viewpoint. Width (2–4 m),
  paving colour and the land side closing the shoreline are design inputs.
  Inspection returns projected points, ordered nodes, distances and credit.
- Same envelope as reader 1. Application admission independently checks the
  paving edges, bank, lawn, furniture and whole swept route. Compilation is
  not a guarantee of admission. The optional controller reports the active
  reader; geographic updates also require an unchanged projected origin.
- `compileWaterfront(regionJSON, district, layoutJSON, mapBytes)` and
  `workspace` use the same compiler. Keep the derived data and attribution
  together: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright),
  [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), not MIT.

## Singapore residential exteriors · reader 3

Run `inspect toa-payoh-apex`, then `validate` or `build` with the same district.
[Layout and family schemas](../src/court/residential.ts) ·
[projection](../src/earth/svy21.ts) and [layer checks](../src/court/singapore.ts).

- `residential-layout` uses the same digest-pinned ODbL map, credits, metric
  frame and envelope rules as reader 2. The regional `family` slug selects
  `library/<family>/family.json`; no scripts or external model references.
  API: `compileResidential(regionJSON, district, layoutJSON, mapBytes, familyJSON)`.
- Name 1–6 residential ways with unique block numbers. Each closed outline
  has 3–64 vertices, clockwise in XZ, and 2–48 mapped storeys. Select the
  sign by ordered source node IDs on an exposed edge ≥5 m. Declare every
  shared wall in `joins` by node pair; it must be reversed in the neighbour
  with the same height. A changed map, missing join or changed address needs
  review, not a positional guess.
- The family supplies a ground storey, repeating floor pitch, target bay
  width, window/shade/screen rhythm, ribbons, parapet and palette. A block
  selects an accent. Inspection separates observed levels from design height
  and reports area, shared lengths and garden walk length. Limit total
  perimeter × storeys to 36,000 m summed over all blocks.
- Author a rectangular outdoor court [west, east, north, south], 2–12 walk
  points (segments ≥4 m, total ≤800 m) and at most 48 planting beds, all
  within ±120 m. No interior, elevated floor or real-world access claim.
  Solo rechecks geometry, overlap, workload and continuous clearance before
  activation. The ODbL derived layer and original MIT family remain distinct.

## MCP

Use the same command with `mcp` instead of `build rain-court`. Official
TypeScript stdio SDK 2.5.0; tested 2026-07-28 and 2025-11-25. Tools:
`world_inspect`, `world_validate`, `world_build`. One argument object:
`{"district":"rain-court"}`. Results have structured and JSON text forms.
Operations are immediate and bounded; there are no background jobs, browser
permissions, client-selected filesystem paths or publication tools.

Discovery with aw (no grants, no execution):

```sh
aw mcp --mcp-stdio "world=$(command -v bun)" \
  --mcp-arg world=--no-env-file --mcp-arg world=--no-install \
  --mcp-arg "world=$tool" --mcp-arg world=--workspace \
  --mcp-arg "world=$region" --mcp-arg world=mcp --output-json
```

The host owns execution grants. Discovery alone does not run tools.

## Pack a contributor kit

Maintainers only. In the trusted World checkout at the selected revision,
use Bun 1.4.5 with frozen dependencies. The output directory must be new.

```sh
bun install --frozen-lockfile --ignore-scripts
bun --no-env-file --no-install tools/contributor.ts /absolute/new-kit
```

- Distribute the complete kit. Provide its exact World commit and the
  printed checksums independently. Schema paths in this guide refer to
  that revision of [World](https://github.com/abird-ai/alaya-world).
  The separate renderer is not inside the command.
- Normal packs pair only with loopback. For a separately approved guest
  rehearsal, append one dedicated HTTPS origin at **pack time**. Use the
  same origin for the matching Solo renderer. No paths, ports or wildcards.
  Never use the public game. This does not publish the tool or configure a host.
- On that origin only, open `/sanctuary?solo=1&guest=1` and choose the
  built Promontory file. The preview is local to the tab. An invalid
  replacement leaves the previous walk available. For paired control,
  use the exact pinned origin as `app` below **instead** of opening the page.
  Only the local connector talks to the local tools. Confirm both ends;
  code running on the selected renderer origin can see your draft.
  Only the Promontory kit pins `https://alaya-guest.pvl.workers.dev`.
  Use the published ZIP and verify its checksum independently.

## Connect your own browser

For the dedicated Promontory kit, set `app=https://alaya-guest.pvl.workers.dev`
and skip to step 1. Never use the public game.

For loopback, use a matching portable Solo application on the same machine.
From beside its `serve.js` and `public/`, run:

```sh
bun --no-env-file --no-install serve.js --host 127.0.0.1 --port 0
```

Leave it running. In the tools terminal set `app` to the printed origin
(e.g. `app=http://127.0.0.1:4173`, **no trailing slash**). For manual use,
append `/sanctuary?solo=1&dev=court:1` to that origin in your browser and
select the `.court` file from `build`. For control, use the connector below
**instead** (dev.5 or later).
It opens a fresh preview tab, not the default city. No browser debugging
or paid session.

1. Select the **trusted application origin** (HTTP on `127.0.0.1`,
   `localhost` or `[::1]` with an explicit port, or the exact guest origin
   of a [dedicated kit](#pack-a-contributor-kit); no paths). Use a fresh
   random 24–64 digit lower-case hex pairing code from a password manager.
   Supply it privately to the process, not in a tool argument, prompt,
   URL, repository or transcript. Example for a local Bash session:

   ```sh
   read -rs -p 'Pairing code: ' ALAYA_WORLD_PAIR
   ALAYA_WORLD_PAIR="$ALAYA_WORLD_PAIR" bun --no-env-file --no-install \
     "$tool" --workspace "$region" preview "$app"
   unset ALAYA_WORLD_PAIR
   ```

2. For an MCP client use `mcp --preview "$app"` instead of `preview "$app"`.
   The CLI prints the initial status; MCP uses `preview_status` with `{}`.
   Within three minutes open the returned connector on 127.0.0.1, check
   the application origin, enter your code and select **Open preview**.
   Confirm the connector port in the new tab before **Allow for this tab**.
   Leave the connector open and the Solo preview visible.
3. Call status again for the active `session`. A session ID selects an
   existing grant, not permission to acquire one. Use `world_build` in MCP
   or run the `build` command above in another terminal. Preview recompiles
   the district in memory and refuses changed bytes. It never sends source
   or arbitrary files to the browser.

The CLI accepts one line per operation: omit the `preview_` prefix and
append a space and the JSON arguments. SDK: `createPreview(workspace(region),
app, code)`, then `await preview.call('status', {})`. Close in `finally`.

| MCP operation | Arguments |
| --- | --- |
| `preview_status` | `{}` |
| `preview_open` | `session`, `district`, `nextRoot` from a build |
| `preview_observe` | `session` |
| `preview_act` | Selection + `action`: `{"kind":"walk","x":1,"z":0}`, `{"kind":"focus","site":"alcove"}`, `{"kind":"meditate","site":"alcove"}` or `{"kind":"center"}` |
| `preview_capture` | Selection |
| `preview_update` | Selection + `district`, `nextRoot` |
| `preview_stop` | Selection; before initial entry use `root:null`, `generation:0` |
| `preview_close` | `session` |

Selection = `session` plus the observed **active** `root` and `generation`.
Use `active.site.id` for site actions. Poll observation for completion;
`pending` is not active. Stop cancels preparation or walking, or ends
meditation. Wait until standing still to update. A refused position, floor
height, frame or destination change leaves the old revision active. Stop and
observe after uncertainty rather than replaying a command.

Capture returns the actual visit, camera and a URI for **one** in-memory
scene JPEG (≤960 × 640), not a desktop screenshot. Read it with MCP
`resources/read`, CLI `read <uri>` or SDK `preview.read(uri)`. It expires
on replacement by another capture or disconnect. Share images with an AI
provider only through an approved media path. Text handles are not images.

**Take over & disconnect**, manual input, hiding or leaving the preview,
closing the connector, or losing its heartbeat revokes control. A fresh
session needs a new code and approval. Drafts opened this way are temporary;
manual file selection still works without any connector.

### Edit and retry in the same tab

1. Build `rain-court`. Send `preview_open` with `session`, `district` and
   that build's `root` as `nextRoot`. Use `preview_observe` until `pending`
   is null. Check `active.root` matches. If entry was refused, correct the
   source, rebuild and retry `preview_open`. Keep the Solo tab visible.
2. Change a paving colour in `districts/rain-court/court.json` and rebuild.
   If compilation fails, fix the source and build again. If the file changed
   after building, the tool refuses the stale `nextRoot` before sending it.
   Neither failure requires another pairing. Do not retry the old digest.
3. Observe again. Use `preview_update` with the **active** `root` and
   `generation`, plus `session`, `district` and the **new** `nextRoot`.
   For both open and update, the companion requires `preparing` and the
   exact requested pending root. Open must have no active selection;
   an update still describes the previous visit. Observe until
   `ready` with the requested root and a new matching generation and worker.
   On `refused`, check the retained selection, correct the edit and rebuild.

### Watch one district

With dev.6 or later, replace `preview "$app"` in the [pairing command](#connect-your-own-browser)
with `preview "$app" --watch promontory`. Check the printed district and
initial root before approving the tab. A changed initial root requires a restart.

After approval, saving `court.json` or `osm.geojson` in that district
recompiles in memory. Restart for region, library or directory moves.
Saves coalesce during preparation. An unchanged root does nothing. Invalid
source or a refused change leaves the last selection in place; correct and
save again. Check the reported **active** root and worker generation.
No exports, MCP watch command, automatic repair or background reconnect.
Take over in the tab or end the command to stop.

### aw

Use the stdio arguments above, append `--mcp-arg world=--preview`,
`--mcp-arg "world=$app"`, and forward only the pairing variable with
`--mcp-pass-env world=ALAYA_WORLD_PAIR`. Grant individual operations with
`--mcp-allow world:preview_status` etc. on the chosen harness. Do not
grant shell or filesystem access just to drive the preview.

Local qualification used aw 0.15.0 with a scripted loopback provider,
two turns and explicit grants for `world_build` and the eight preview
tools. A test edit between builds changed the active court. The harness
received the capture URI; image delivery to a model is not qualified.
