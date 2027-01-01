# Activities 1 · author a local gathering

Use [the source tool](../tools/activities.ts) from this World checkout with Bun 1.4.5.
No app, credentials, server or contributor code. It reads **one UTF-8 JSON
component** from stdin and writes to stdout, never back to the input. Keep
originals; redirect each proposal to a fresh file. This is not a command in
an older packaged CLI or a grant to change a running walk.

## Try a private, fictional inlet

Original example, inspired by Gwen’s Palawan volleyball study. No survey,
real roster, venue association or public destination. Keep the trial local.
The frame and walk below are fictional; no regional checkout is needed.

```sh
activity() { bun --no-env-file --no-install tools/activities.ts "$@"; }
mkdir -p .cache
draft=$(mktemp -d .cache/inlet.XXXXXX)
frame=inlet-local-v1 walk=inlet/walk-v1
activity discover
activity compose "$frame" "$walk" 10 20 1.5707963267948966 > "$draft/original.json"
activity inspect "$frame" "$walk" < "$draft/original.json"
```

- Dune at `(10,20)`, Reef 21 m along Dune’s net, turned another 0.1 radian.
  Different spans, heights, seeds and casts. Almost 4 m between the reserved
  footprints along that axis. Uma and Bo meet opposite Dune on weekend
  evenings. Uma also stretches alone on Tuesday and Thursday mornings in April–June.
- `inspect` shows the plan, rotated anchors, spot capacity and formation,
  remaining slots and bytes. Dune’s approach is `(8,13)` and exit `(13,13)`.
  `validate` returns just the exact source SHA-256 and budget. Both run the
  [SDK reader](../packages/sdk/src/activities.ts) with the supplied frame and walk.
- Expect 14 distinct people: 8 playing, 4 waiting, 2 friends. The routines
  have 8 and 6 cues after repeats, 40 and 30 seconds respectively. These are
  authored budgets, not simultaneous attendance, route or performance tests.

## Use the visual editor

Build a portable copy from this checkout:

```sh
bun --no-env-file --no-install tools/workbench.ts "$draft/build.html"
```

Open the HTML locally. Choose **Add activity / group → Add group** for a
blank fictional inlet. Name a pair of friends in **Roster**, choose their
hours in **Schedule**, and give a **Steps** cue a line. Or use **Import JSON**
to open the original. Try changing a player in **Roster**, or duplicate a
routine and change its steps. A copy shares its people. Use the nearby
view for clearance, overview for distant sites. **Compare → Validate →
Export JSON** saves `activities-draft.json`; Undo and Redo operate on the
draft.

For a [multi-part city](CITIES.md#activity-sites), choose **Open local
folder** at the regional root. Select the city, **Build draft**, then
**Add activity / group → Copy from … build**. This reads the files from
that successful build, not later changes on disk. Export gives you **one
combined draft** for rehearsal. Never replace one contributing file with
the combined export. To propose a change, edit the owning component alone
or use [revise](#revise-one-id-at-a-time) against its exact bytes. Rebuild
from the folder and compare the combined result before sharing.

In a compatible private Solo walk, open **Activity lab → Source JSON**.
Download the installed component first. Preview a revised file in that same
walk, then **Restore original**. Preview replaces only the local session;
it does not write the district, move installed map destinations or save
progress. Check live cues as well as **Browse story**. Use month, weekday,
hour and weather to test the schedule. Expand a routine for **Use start
time**. In a fictional field, **Walk here** also reaches a new draft site on
nearby open ground. For a court, inspect the contact, current ball height and
predicted path to the next decision. **Restart activities** replays the
current draft without resetting the lab controls. Pausing and stepping
affect local simulation, not the city clock. A different frame, walk, net
mount or sand outline requires a newly staged walk, not a file preview.

## Revise one ID at a time

```sh
# Read the digest from validate (or copy its sha256 value by hand).
base() {
  activity validate "$frame" "$walk" < "$1" |
    bun --no-env-file --no-install -e 'console.log((await Bun.stdin.json()).sha256)'
}
first=$(base "$draft/original.json")
activity revise "$frame" "$walk" "$first" dune-lin '{"partner":"dune-jo"}' \
  < "$draft/original.json" > "$draft/cast.json"
activity revise "$frame" "$walk" "$(base "$draft/cast.json")" promenade \
  '{"days":[3],"hours":[18,21],"months":[9],"steps":[
    {"do":"meet","at":"gate","seconds":5},
    {"do":"watch","at":"flag","seconds":4,"repeat":3},
    {"do":"leave","at":"gate","seconds":5}]}' \
  < "$draft/cast.json" > "$draft/wednesday.json"
activity remove "$frame" "$walk" "$(base "$draft/wednesday.json")" reef \
  < "$draft/wednesday.json" > "$draft/one-net.json"
activity validate "$frame" "$walk" < "$draft/one-net.json"

# Alternative proposal against the original: patch instead of replacement JSON.
activity revise "$frame" "$walk" "$first" reef '{"height":2.4,"angle":1.61}' \
  --patch districts/inlet/art/activities.json < "$draft/original.json" > "$draft/reef.patch"
```

- Hold the digest of the version **you reviewed**. Re-read the current file
  with that digest when proposing a change. Even whitespace drift refuses
  the edit. On conflict, compare, inspect again and decide whether to retry.
  The digest binds the file bytes, not a path, Git revision or compiled city.
- `revise` targets a site, player or person. IDs stay fixed. Supply full
  replacements for arrays and `program`. Use `null` to clear `partner`,
  `description`, `months` or `program` (equipment stays). Edit a person once for all their
  routines. For changes spanning several IDs, edit a copy and validate it.
- `remove` drops one site, its players or newly unused people, and partner
  links to those people. Shared people stay. For the last site, remove
  `art.activities` and related area ownership from the city instead.
- Both edits can emit a [Git patch](PREVIEW.md#save-a-source-patch) for an
  **existing** district component. The path labels the patch; it isn't read.
  Compact files stay compact, multiline files use two spaces. Inspect the
  entire diff. Verify the original bytes again before saving or applying;
  a patch alone doesn’t enforce the digest. Undo by choosing the previous
  file. Nothing is submitted.

## Compose a routine without a court

Use the same component. Try moving the lookout or changing the action when
someone is nearby. A spot is a local target, not a new seat or walking right.

```json
{"schema":1,"frame":"inlet-local-v1","walk":"inlet/walk-v1","nets":[],
 "people":[{"id":"ori","name":"Ori","look":3,"pace":1.2}],
 "routines":[{"id":"outlook","name":"Morning pause","x":0,"z":0,"angle":0.4,
   "description":"Ori walks to the rail before the morning rush.",
   "cast":["ori"],"days":[1,3],"hours":[7,9],
   "spots":[{"id":"path","u":0,"v":-3,"capacity":1},{"id":"rail","u":1,"v":3,"capacity":1}],
   "steps":[{"do":"meet","at":"path","seconds":4},{"do":"walk","at":"rail","seconds":8},
            {"do":"wave","when":"visitor","otherwise":"rest","seconds":3,"line":"Good morning!"},
            {"do":"leave","at":"path","seconds":8}]}]}
```

- In a [City 1](CITIES.md) source use the exact `grid.frame` and `walkFrame`.
  Put the component in `districts/<district>/art/activities.json` and set
  `art.activities` to `"art/activities.json"`, inline the object or [list
  components in source order](CITIES.md#activity-sites). Use
  `joinActivities([beach, pier])` from the SDK to validate them together.
  Only a single resolved object goes to this tool. Maximum 64 KiB per file.
- `x` east, `z` south, centre in metres. `angle` rotates local `+u` from east
  toward south in radians; `+v` is to its right. Reserve the entire footprint,
  not just the sand. Shared edges are not proof of pedestrian clearance.
- Optional top-level `sand` adds a visual finish on existing dry ground.
  Supply 1–4 disjoint simple outlines of 3–48 absolute `[x,z]` vertices
  each, at most 180 m across either axis. Don't repeat the first point.
  It creates no land, paths, contacts or permissions. Keep supporting map
  rights and attribution with the district. Review water and routes in situ.
- With 1–8 routines, supply 1–32 fictional `people`, each referenced by a
  cast of 1–6. A person can appear in several casts but only one at a time.
  `pace` is m/s. `partner` refers to another person in the pool. Doubles
  players are separate and name partners only in their own six. IDs are
  unique across sites, people and players; spot IDs are local to a routine.
- Reserve a rotated 16 × 16 m rectangle per routine. Allow room for the
  group at 1.05 m centres along `u`. `meet` and `leave` must fit everyone.
  For movement, `alternate` names another spot to try if blocked or full.
  `watch` may name a gaze target, not a destination or event subscription.
- Start with `meet`, finish with `leave`. Compose interior cues in any order.
  Use `who` on stationary cues to let one person act while the others wait.
  `when` is checked once per cue; `otherwise` requires a condition. `visitor`
  means within 6 m of the site. Without an applicable rain branch, expect
  departure rather than continued play. Hours are city-local with an
  exclusive end; Sunday is 0. Omit `months` for all months.
- Optional `description` introduces the routine. A cue’s optional `line`
  captions `do` only, not `otherwise`. Both are trimmed, single-line plain
  text, 1–160 Unicode characters each. No links, markup or control characters.
  To clear a line, omit it when replacing `steps`.
- See `discover` for ranges and actions. Each routine allows 2–24 cues,
  at most 48 after repeats and 300 seconds total. The budget reserves
  extra time if a named actor’s fallback departure needs a longer exit
  than the skipped cue. Give walks enough time
  for the slowest member. No loops, scripts or additional navigation authority.
- For shared casts, rain branches and alternate routes across several sites,
  see the [SDK courtyard](../packages/sdk/examples/living-courtyard.json).

## Local API and optional MCP registration

Import `activityShapes`, `composeActivities(frame, walk, x, z, angle)`,
`inspectActivities(text, frame, walk)` and `reviseActivities(text, frame, walk,
{base, id, fields}, path?)` (or `{base, remove: id}`) from the source tool.
Revisions return `source`, `sha256`, advisory `review` and optional `patch`.
`activityCommand(args, text)` returns CLI output without file access.

For an author-owned local MCP client, opt in with `mcp --activities` on
this trusted checkout. Example client launch arguments (use absolute paths):

```sh
bun --no-env-file --no-install /path/to/alaya-world/src/cli.ts --workspace /path/to/region mcp --activities
```

This adds `world_activity_source` to the [ordinary court tools](COURTS.md#mcp)
for that stdio process only. Grant just the activity tool for source-only
work. No listener, preview pairing or credentials. Do not combine with
`--preview` or `--assist`. Plain `mcp` keeps its original tool list.
For an existing MCP host, use [the adapter](../src/preview/mcp.ts) directly:
`server.registerTool(...activitySourceTool(activityCommand))`.

- `world_activity_source` takes `{"request":{"action":"discover"}}`. Other
  actions require `frame` and `walk`. `compose` optionally takes `at:{x,z,angle}`.
  `inspect`, `validate`, `revise` and `remove` take exact `source` text.
  Edits also take `base` and `id`; `revise` takes `fields` as JSON **text**.
  Compose and edits return `{source}` for review; inspect it before reuse.
- No paths, saves or patch output via MCP. The existing stdio limit is
  64 KiB for the **whole request**; use the CLI for larger envelopes.
  Share only authorized source with a client you trust.

## Before sharing

1. **Place** a supported site or **compose** a programme as regional data.
   Record the stable place, authorship, permissions, [licences and credits](LICENSING.md).
   Separate observation, estimates and invention. No visitor records or private
   locations. Even text and programme changes need content review.
2. **Extend** unsupported behaviour via a separate capability proposal:
   specify inputs, limits, rights, seeded examples, costs, failure and cleanup.
   Review provider code independently. **Private trials** require separate
   approval for a specific implementation, revision, audience and lifetime.
   No scripts, remote assets or execution permissions in these files.
3. [Rebuild the complete district](CITIES.md#compose-a-selection) with matching
   `city` and `areas` tools. Check the exact packs and walk in a compatible
   private client. New, moved, resized or removed sites require physical
   review: dry ground, grade, existing fixtures, approach, access rights,
   camera, exit and return. A net is not a floor or a route.
4. Share only authorized source and [review notes](../CONTRIBUTING.md).
   A local simulated match isn't shared state. Validation, independent
   approval, selection, publication and Live admission are separate. Keep
   the previous complete city and its matching client for rollback.

## Stage a fictional rehearsal field

From the World root with Bun 1.4.5 and `python3` (standard library only):

```sh
field=$(bun --no-env-file --no-install tools/activity-field.ts fio-de-nevoa-local-v1 fio-de-nevoa/patio-v1 \
  < packages/sdk/examples/living-courtyard.json)
printf '%s\n' "$field/selection.json" "$field/assets/fio-de-nevoa/city.json"
```

`$field` is a fresh private `.cache/activity-field-*` directory containing
one City 1 distribution (`region:"local"`, `live:false`). Its grid and route
are fictional. No Earth inputs or installation. Use a `field-` key (e.g.
`field-demo-local-v1` and `field-demo/walk-v1`) or the `inlet` and `fio-de-nevoa`
examples. Supply one UTF-8 component ≤64 KiB. Keep footprints and sand inside
±75 m on the dry 160 m square. Check arrival in a matching Solo client: the
first net’s rotated `(-7,2)` sideline, or the first routine’s centre without nets.

For a fresh **Add group** export, run the same command with
`inlet-local-v1 inlet/walk-v1 < activities-draft.json`. Build a matching
private Solo client from that distribution; open
`/inlet?solo=1&debug=1&camera=first`. In another copy of Build, move the
group 24 m north (`z = -24`) and change its greeting. Preview the second
export, choose **Clear → Use start time → Walk here**, then press **E** when
the group is nearby. No map source, credentials or public selection needed.
