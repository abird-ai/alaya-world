# Local outdoor courts

Development SDK `@alaya/world` 0.1.0-dev.1 · Bun 1.4.5 · reader 1. Not a
registry release. No hosted service, sign-in, upload or geographic authority.

## Use one regional workspace

From the trusted tools checkout run `bun install --frozen-lockfile --ignore-scripts`,
then `bun run build`. Keep the resulting **single** `dist/alaya-world.js` in
a trusted location. The contributor needs that file and Bun, not the tools
checkout or application source. Run outside untrusted source directories.

```sh
tool=/absolute/path/to/alaya-world.js
region=/absolute/path/to/alaya-world-sg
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
- SDK: import `workspace`, `compileCourt` or `courtLayout` from the package.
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

- Exact fields; schema in [court.ts](../src/court.ts). Use stable lower-case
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

The host owns execution grants. A client listing the tools is not proof
of an agent-driven preview or a screenshot reaching a model.
