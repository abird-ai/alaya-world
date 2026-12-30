# Experience your world in Ālaya

[Public Build](https://alaya.town/build) is a portable compiler, not a
3D viewer. Walk Singapore or
San Francisco in a [private workspace](#open-a-private-workspace) or a
[separate Solo tab](#walk-a-city-edit). Only the private workspace offers
an optional Zürich visit. The [Promontory guest preview](#promontory-guest-preview)
opens one walk, not a city. Hosted drafts and sharing remain planned.

## Open a regional folder

[Open the workbench](https://alaya.town/build) in Chromium. Pick a city or
country or open your own files. No install or sign-in. After loading, the
page can compile offline. It does not fetch your repository or upload drafts.

Check the version in the footer. **Dev.166** lets you edit and download
source in the page. On **dev.125**, use **Open repository** and **Try a
single file change** to supply a replacement instead. Save edits before
reloading or leaving; there is no autosave. To keep your own **portable**
copy, use a trusted World dev.166 checkout with frozen dependencies and
Bun 1.4.5. Choose a new output file outside your regional source:

```sh
bun --no-env-file --no-install tools/workbench.ts /absolute/new-workbench.html
```

Open the **built** file locally, not the [template](../workbench/index.html).
It contains the compiler, World and Zod licences and a fictional starter,
not a regional checkout. Use trusted copies: folder access can expose
private files. At `alaya.town/build` the portable page requires a sandboxed opaque
origin. It cannot read game storage. When the worker lacks Web Crypto, the
owning page computes its checksums over a private message port.

1. Choose **Country** or **City or district**. The chooser links to the owning
   repository or district and starts a public World proposal with that place
   in the title. No private files attached. A listing doesn't grant access,
   fetch a checkout or imply that a browser layout exists. Use the proposal
   for studies without a supported layout. To work independently, leave both
   filters open or **Try a fictional courtyard** for the selected country
   (US by default). The starter makes no claim on a site.
2. Choose local source and **Build draft**:
   - **Open local folder** at the root with `region.json`. A place filters
     `districts/<name>/city.json` and `court.json` entries.
     Use **All countries** to clear the filter.
     Keep the registered upstream in a fork's manifest.
   - **Open files** with a standalone layout, or a registered `region.json`
     followed by the layout. With no manifest, a layout's declared region
     selects the registry reference. For a flat district select `city.json`
     or `court.json` and all sibling inputs together (e.g. Promontory's
     `court.json` and `osm.geojson`). Use a folder for nested or library
     references. **Get the starter files** supplies editable examples.
3. On dev.166, open **Edit a source file** after a good build, choose a file and
   select **Edit here** → **Build edit** or **Use a replacement file**.
   You can [combine city edits](#walk-a-city-edit), undo an edit or
   download changed files under **Submit for review**. Folder edits can
   also produce a [Git patch](#save-a-source-patch). Nothing is submitted.
   **Build draft** restores the selected files. Reselect after editing on disk.
   Compare consecutive builds of the same city. For example, change a colour
   in `art.palettes.promontoryWalk` (Singapore) or `art.palettes.gatePlaza`
   (San Francisco) in `city.json`. Only `sg/marina-bay` or `sf/golden-gate`
   should change. Keep place IDs, surveys, contacts and neighbours fixed.
   A failed edit leaves the last good download intact.
4. Choose **Save .court file** or **Save city package**. Only
   [Promontory](#promontory-guest-preview) has a hosted walk here; using it
   requires explicitly selecting the saved file in that tab. A city is
   [compact City 1 data](#preview-a-compiled-city-in-solo), not a playable
   distribution. The workbench does not fetch surveys, assemble streets,
   run Blender or connect to Live. The city and its standalone walks are
   different targets. A city build does not rebuild the Promontory walk.
5. **Clear draft** or reload to drop the snapshot, result and comparison.
   This does not erase downloads. Submit source, licence, credits and a short
   description for review, not the generated file.

The browser enumerates folder names and checks the manifest or loose entry.
The worker reads only declared JSON and GeoJSON inputs, never Git history,
scripts, URLs or credentials. One folder (≤20,000 files, ≤128 district entries)
or ≤128 individual files; ≤64 KiB per input, ≤4 MiB of worker reads, 30 s timeout. No upload, storage grant, background watch
or Git fetch. Use the CLI for larger trees, unsupported browsers, watch or
repeatable builds. The trusted release compiler remains separate.

## Build a first-party workspace

World dev.167 can generate an editor for a trusted host with a matching
Solo viewer. This command doesn't build the viewer or publish either page:

```sh
bun --no-env-file --no-install tools/workbench.ts NEW.html \
  --build https://alaya.town "/build/preview/$digest/index.html"
```

Use a canonical HTTPS origin (or `http://127.0.0.1:<port>` locally) and
64 lowercase hex digits for `digest`. Serve the editor directly at `/build`
or `/build/index.html`, without a query, fragment, opener or enclosing frame.
Unlike the portable editor it needs the host's real origin. Only the game's
`/sw.js` may control it. Keep both pages trusted and serve the viewer without
redirects.

**Play** and **Create a world** use the [workspace controls](#open-a-private-workspace),
not separate viewer links. No Zürich or loopback assistant. Each scripts-only
sandbox opens the pinned viewer with `?solo=1#<uuid>`. The viewer sends
`alaya:open-city:1:<uuid>` and one `MessagePort` to the exact parent origin.
The editor accepts that handshake once from the pending opaque frame.

## Open a private workspace

**Local only, not public Build.** Use a trusted World dev.167 checkout,
frozen dependencies and Bun 1.4.5. Supply the editor origin
first, then the viewer. Both must be `http://127.0.0.1` with distinct
non-default ports:

```sh
bun --no-env-file --no-install tools/workbench.ts /absolute/new-workspace.html \
  --workspace http://127.0.0.1:4290 http://127.0.0.1:4291
```

This creates the editor HTML, not a server or viewer. The private Solo
host checks both origins and the city profile. The command above pairs
with `sg,sf`. For `sg,sf,zurich`, append `--zurich` **after the viewer
origin** on the World command only. The viewer must already include the
approved Zürich edition. The flag doesn't supply city data.

For the optional dev.134 [agent handoff](#prepare-a-brief-and-review),
append `--assist http://127.0.0.1:4292` last, after `--zurich` if used.
Reserve this third loopback port for the companion. Choose **Set up my
AI assistant (MCP)** under the city buttons for your [local client's
launch template](SDK_MCP.md#private-paint-companion). This neither starts
the client nor grants access to a model. Manual copy and paste works
with or without `--assist`.

Open the editor URL directly in a fresh Chromium tab without a service
worker, not as a file or iframe. Without the private host, use the
[portable editor](#open-a-regional-folder).

- Know what you want to change? [Find a place or detail](#find-a-place-or-detail)
  before opening a project. Try “bench” or “lamp”.
- Choose **Play Singapore**, **Play San Francisco** or, when enabled,
  **Play Zürich** to visit the installed original without source files.
  Choose **Edit** to [start a change from the walk](#start-a-change-from-the-walk).
- Under **Open a project**, choose **Open folder** or **Open read-only
  folder**. Select the folder containing `region.json`, not the file.
  The browser may say “upload”. No files leave your device. Read-only
  projects use downloads instead of writing to disk.
- Both folder choices and [public GitHub revisions](#public-github-source)
  automatically build the matching city and open it in Solo if accepted.
  Solo receives the city ID, compiled package and digest, not source files
  or folder handles. If you opened just `region.json`, choose the folder
  next. You don't need to select the manifest first.
- **Back to play** hides the editor and resumes the current view. In
  **Edit**, **Close view** ends the visit but keeps the project and draft.
  **Clear draft** discards them without changing files on disk.

Save or download your work before leaving the tab. The private editor
asks the browser to warn on reload or exit if you have unbuilt changes,
an edited draft, a folder conflict or a verified save that differs from
the opening file. Cancelling keeps the walk and draft. The browser may
skip the warning, especially without prior interaction. There is no
autosave: reloading loses the draft, history and folder comparisons.
Help links open in another tab.

### Find a place or detail

On the private start screen, type a city, site or detail. Tab or press
Enter to focus a result, then activate it. Searching is local. Choosing a
city detail opens **Edit** in the installed walk, without reading a project.

- **Bench** → Promontory seat slats. **Paving** → walkway, not the
  standalone court proposal.
- **Lamp** → Marina Barrage. The height control changes the light band
  on all 20 lamps. If the viewer can’t start there, use **Play Singapore**
  and visit the Barrage from Places.
- **Canopy** → Golden Gate fascia colour or crown height.
- **Lake** → Zürich water tint, only with the optional Swiss edition.
- **Orchard** → [create a world](#create-a-world) without files.

For a city, choose the offered public project or a matching local folder
(Zürich: local only). The selected control opens after the project and
the walk agree. **Close view** before choosing a project to search again.
Once you have a project, save or download any work you need before
**Clear draft**. The country and district list includes non-playable
proposals; it isn’t a list of installed walks.

### Suggest a change without a project

1. Find a Singapore or San Francisco detail, or choose its ring in
   **Edit** before opening a project. Choose **Suggest a change**.
2. Describe what should change and why. If only one bench or lamp needs
   attention, say where it is. Paint and drawings can be shared across
   many objects. Leave out personal or private information.
3. **Preview suggestion** shows the city, detail and your words. Edit
   your description and preview again to revise the note.
4. **Copy suggestion** and send it to a contributor yourself. If the
   browser blocks copying, select and copy the note manually.

No sign-in, files or project download needed. The note is not a patch
or a submission. Copy it before choosing another detail, returning to
Play, closing the view or opening a project. Nothing is posted or saved.

### Start a change from the walk

1. Try **Play Singapore → Edit**. Select the ring on a Promontory bench
   to edit the slats. The numbered arrow cycles visible targets without
   selecting one. Neither action contacts GitHub.
2. Choose **Open Singapore from GitHub** to read the displayed public
   repository anonymously, or **Open folder** to use a matching local
   copy. Choose the folder containing `region.json`, not the file.
   The read-only picker also works; keep changes as downloads.
3. Once Solo accepts the project, the bench colour opens in the same
   view. Try **Apply colour** and **Undo**. Without a selection, start
   with Promontory paving or Golden Gate canopy paint. Zürich uses a
   local Swiss folder and opens the lake tint.

On a short screen the toolbar may hide the canopy rings. Drag up on
the scene, let the view settle, then tap a ring. Or open the San
Francisco project without selecting one to edit the same paint.

**Cancel** stops a public read or build. Selecting another ring or
returning to Play also cancels that request. During the final check,
**Close view** ends the visit. A mismatched folder or refused change
doesn't replace the walk. Retry from the editor. To open a fork, branch
or PR separately, choose **Open a different GitHub project**.

### Create a world

In the private workspace, choose **Create a world**. Walk straight into
Orchard Court, a fictional MIT example in local metres. No repository,
sign-in, file picker or download needed.

1. Walk across to the seat or choose **Walk to meditate**. **Edit paving**
   selects the tile underfoot in the matching draft. Or open **Edit** and
   choose **Paving → Arrival** or **Meditation**. Under **Screens**, try
   `lacquer` for the gate. Repeated screens share a colour.
   To try a [paint suggestion](#prepare-a-brief-and-review), describe the
   change and preview the prompt. Review the reply before staging it.
2. Choose **Build edit**. **Back to play** resumes the old walk;
   **Play this draft** starts a fresh one with the changed layout.
   Undo and Redo also wait for Play. The view shows the code of the
   layout actually on screen. A rejected build keeps the last good one.
3. **Save court.json** downloads the last successful editable source, not
   unbuilt text. To continue, choose **Open files** and select just that
   JSON. The separate `.court` download is a compiled preview, not source.

Only a standalone `earth/us` layout for `us-orchard` in `orchard-v1` gets
this walk. Other layouts and repository examples remain source-only.
The starter has no folder save target, Git patch or submission.

### Compare colours in the same visit

Choose **Edit** with the matching project open. In Singapore or San
Francisco, select a marker when visible or use **Palette** → **Paint**.
Check what the marker changes. One edit can affect several objects.

- **Promontory bench slats** selects `promontoryWalk.teak`: alternating
  seat slats on every Promontory bench.
- **Golden Gate toll canopy** selects `gatePlaza.red`: also used on plaza
  columns and guardrails, not the suspension cables.
- In Zürich, use **Lake Zürich** → **Open water** in
  `districts/zurich/townscape.json`. Try **Jade green**. Only `water.open`
  can change, not the river or shallows. Lighting and reflections still apply.

Pick a swatch colour or water tint, stand still and choose **Apply colour**.
These three finishes update in place. The eight-character code in the view
should match the start of the digest under **Last successful build**.

### Change a shape in the same visit

Open a matching regional project, choose **Edit**, then try one of these:

- **Singapore → Barrage lamps → Visit Marina Barrage**. You can also
  select a **Barrage lamp** on the walk. Choose a 23 cm or 73 cm light
  band. This moves one seam on all 20 lamps, not the top or base.
  **Promontory paint → Visit the Promontory** takes you back.
- **San Francisco → Canopy crown**. Choose 27 cm or 107 cm. Look to
  either side of the Golden Gate Bridge sign. Only the crown moves;
  the sign, posts and traffic lanes stay put.

For a second opinion, [prepare a prompt](#prepare-a-brief-and-review)
before changing the height. Only the other listed height can be staged.

Choose **Apply shape** while standing still. Selecting a control never
moves you. **Visit** is a separate trip within Singapore. Before changing
a second file, check **Keep edits to other files in the next build** to
combine paint and shape. Otherwise the next edit replaces the first.
The inspector changes only supported numbers in an existing drawing;
manual JSON remains available for custom drawings.

### Compare or retry a change

- Use **Show original** and **Show draft** to compare the project's initial
  build with your draft without changing the edits. Branch and PR links
  call that first build **Show pinned commit** or **Show PR head**.
- **Undo** and **Redo** rebuild prior or later drafts (up to 12 steps),
  not individual keystrokes. They keep your current **Keep edits to other
  files in the next build** choice, even when you pass through the original.
  Returning to the original with **Undo edit** or **Undo all edits**
  clears that choice, as does switching projects. A new successful edit
  clears redo history.
- If you see **Change not shown**, the walk kept its previous appearance.
  Close any dialog, stand still and choose **Retry preview**. This reuses
  the last successful build without changing your patch or undo history.
  For other palettes and drawing edits, choose **Play this draft** to
  start a new visit. Solo still checks the edition and permitted changes.
  A refused draft remains downloadable.

### Other edits and saves

Under **Edit project**, use **Edit JSON** for the current file. Expand
**Other files and replacement options** to choose **File for the next build**
→ **Edit here** or **Use a replacement file**. To keep changes to other
files, check **Keep edits to other files in the next build** first. For a
[drawing](#walk-a-city-edit), edit `model.parts` and choose **Build edit**.
With several files edited, select one to **Undo this file only**.
Folder layouts without a playable preview also have Undo and Redo.
Applying without a new edit keeps the other files in the draft.

Edits stay in memory. Only a project opened with **Open folder** offers
**Save to folder** followed by a path. Choose it separately for each edited
file from the last successful build. The browser may grant write access
to the **whole folder**. Build writes only the named file, checks against
the original or last verified save and reads it back. Avoid other writers:
this isn't an atomic transaction. Undo and clear never reverse disk writes.

After Undo or a layout switch, the draft can contain the original file
even though the folder still has your edit. Open **Draft differs from
last save** to compare the last verified save (−) with this build (+).
For supported paints, this also shows any colours you’d undo on disk.
For example, after saving a new bench colour, a paving-only draft based on
the original will show the bench changing back. The review and Git patch
still compare with the files you opened.

- **Use last save in draft** brings that whole file back into the build
  without writing. Other draft files stay in place. To keep a saved bench
  colour while changing the paving, bring it back **before** repainting.
- **Replace saved file** writes the whole draft file. **Restore original
  in folder** writes the original when that’s what the draft contains.
  Neither merges edits. Check the changes first. Build checks the file on
  disk again before writing.

To choose a specific district without starting a walk, use **Other ways
to open** → **Browse layouts**, select a folder, then **What to build**
→ **Build draft**. This is also read-only. **Open files** accepts a single
layout and its companions.
Use [downloads](#save-a-source-patch) for read-only projects or if you
decline write access.

### Recover a folder edit

- **File changed outside Build**: the file changed, moved or disappeared.
  Build stopped before replacing it. **Check the file on disk** means the
  write may have finished but couldn't be verified. Don't assume it failed.
- Saving that path stops. Other edits and the current preview stay available.
  Download the original, last verified save (if different) and last build.
  If you keep editing, back up **unbuilt changes** separately.
- **Reopen folder** → choose the same root → confirm replacement. Build
  checks the selected project and file again, and waits for Solo on playable
  cities. Cancelling or failing keeps your draft. Compare the backups with
  the reopened source and reapply changes manually. No force write or merge.

### Public GitHub source

Under **Open from public GitHub**, paste a [branch](#open-a-public-branch)
or [PR link](#open-a-public-pull-request), or enter `owner/repo`,
`github.com/owner/repo` or `https://github.com/owner/repo` (`.git` and a
trailing slash are optional). To pin a revision, append `@SHA`, `/tree/SHA`
or `/commit/SHA` with the full 40-digit hexadecimal commit ID. No
subfolders, queries or credentials.

**Open from GitHub** (or Enter on a single line) contacts GitHub
anonymously. For a [reviewer note](#share-with-a-reviewer), paste the
whole message and choose **Check and open note**. Use **Cancel** to stop.
For private, unavailable or rate-limited repositories, open an authorized
local copy instead.

For a plain repository the editor resolves its default branch once. It
shows the repository and commit and reads the tree, manifest and declared
JSON/GeoJSON inputs at that revision (≤20,000 entries, ≤4 MiB source, 60 s).
For a fork, keep the registered upstream in `region.json`. Reads stay pinned
to the fork, with no fallback to upstream. The editor never runs repository
code or writes to GitHub.

### Open a public branch

Paste the full branch URL, for example
`https://github.com/owner/repo/tree/review/paint.v1`. Build treats
the entire suffix as a branch name, not a folder. Use a simple name
(up to 100 ASCII letters, digits, hyphens or underscores, with dots or
slashes between segments). A full 40-digit hexadecimal ID opens a commit
instead. If the branch moves during opening, try again.

**Check source branch** compares the branch tip with the pinned commit.
It doesn't fetch files or replace your work. If it changed, save your
edits before reopening. **Review your branch edits** shows only your
follow-up changes. Apply them to the displayed commit. For a new PR
using [pushed-branch verification](#check-a-pushed-branch), start from
the upstream repository or its exact main commit instead.

### Open a public pull request

In dev.141, paste `https://github.com/owner/repo/pull/123` and choose
**Open from GitHub**. Use an open PR targeting a registered regional
repository's `main`, from that repository or a direct public fork. Use
a [simple branch name](#open-a-public-branch) for the proposed change.
Build opens the author's proposed commit (the **head**), not a merge
preview. A supported city can open in Solo. A regional PR may affect
another layout: check the project and select the right district.

**Check PR status** compares both the proposed head and the target
branch (the **base**) with the revisions shown under **Open a project**.
It reads public metadata, not source files. If either moved, save your
work and explicitly reopen the link to inspect the new revision. Build
never silently switches versions or rebases your edits.

**Review your edits** covers only changes you made **after** opening
that head. Apply a follow-up patch to the exact head shown, not to
upstream `main`. You can rebuild it locally and copy notes for the author.
Neither this check nor playing the head reviews the complete PR,
approves it, changes a branch or posts anything.

### Compare a proposed layout

Open a [branch](#open-a-public-branch) or [PR](#open-a-public-pull-request).
If a city starts, choose **Review branch** or **Review PR** in the preview
bar. Otherwise go to the project panel. **Compare proposed layout** asks
GitHub which files changed and builds both versions locally. It doesn't
replace the walk, include your own edits or submit a review.

- Supports one commit directly on the registered upstream's current
  `main`, changing one existing district's `court.json` or `city.json`,
  or [one supported height](#compare-a-height-in-your-walk) in its
  `art/details.json`. You can also [review a paint and height together](#compare-paint-and-height-together).
  Inspect other changes on GitHub.
- Check the named layout, **View source change** and **Commits and build
  roots**. The city you entered can be different from the changed layout.
  For the Singapore paving proposal, save the original and proposed
  `.court` files and open each in the [guest preview](#promontory-guest-preview).
  The Singapore city already uses the proposed colour.
- Build checks both branches again after compiling. If either moved,
  review the latest changes before trying again. A matching comparison
  doesn't establish authorship, approval or release eligibility.

#### Compare paint in your walk

For a single Promontory or Golden Gate plaza paint change, the comparison
shows both swatches, their values and what shares the paint.

1. If you opened a note without a walk, choose **Play proposal**, then
   **Review**. Otherwise use the walk already showing the proposed commit.
2. Choose **Show upstream paint**. Wait for **Upstream** and its short
   build root in the toolbar. Walk and edit controls pause for comparison.
3. Choose **Return to proposal** to resume editing. If the preview refuses
   to switch, retry or **Close view**. An unresponsive preview closes;
   **Play proposal** starts a new walk.

Both directions reuse the checked builds. No new GitHub reads, edits
or undo steps. Your follow-up patch still starts at the proposed head.
Save and undo any local changes before comparing. This works only for
one colour literal in `promontoryWalk` or `gatePlaza`. A standalone
court needs its own preview.

#### Compare a height in your walk

World dev.157 also compares one **Barrage lamp light band** (23 ↔ 73 cm,
all 20 lamps) or **Golden Gate toll canopy crown** (27 ↔ 107 cm).
Both builds must use the drawing in that role alone. Extra edits in
the same drawing file need manual review.

1. From a public link, choose **Review → Compare proposed layout**.
   From a checked note without a walk, use **Play proposal → Review**.
2. Look for the lamps or the canopy. If you're at the Promontory, choose
   **Visit Marina Barrage** and wait for the crossing to load.
3. Choose **Show upstream height**, check the view, then **Return to
   proposal**. As with paint, the camera stays put. Return or close
   the view before editing. The patch still starts at the proposed head.

#### Compare paint and height together

In dev.158, one commit can change both a supported paint in `city.json`
and a mounted height in the same city's `art/details.json`. Check **View
source change** for both files. A second paint, a different drawing edit
or an extra file rules out the whole comparison.

- **Show upstream changes** switches both edits together, never just
  the one in view. Choose **Return to proposal** before moving or editing.
- In Singapore, use **Visit Promontory** for the paint and **Visit Marina
  Barrage** for the lamps. Wait for arrival before comparing at each stop.
  At the Golden Gate toll plaza you can inspect both from one position.

### Share with a reviewer

After comparing a layout, open **Share with a reviewer**. Check the
note, then choose **Copy for reviewer**. If the browser refuses, copy
the selected text manually. Send it yourself. The note contains the
public GitHub link, changed paths, commit IDs and both build roots, not
your patch, PR description, private workspace address or local edits.

**Received a note?** In a private workspace (dev.149 or later), paste the **whole
note** into **Open from public GitHub**. Check the public address on
the first line. Choose **Check and open note** to read GitHub and build
both versions. Pasting alone does nothing. Notes for drawings require
dev.157 or later. For a height alone, **Layout** names the drawing file.
For [paired changes](#compare-paint-and-height-together), **Layout** names
the city file and **Drawing** names the second file. Use dev.158 or later;
an older editor cannot check both.

- The editor checks the registered upstream, both commits, every changed
  path and every supplied root. An amended commit fails even if its
  contents are identical. If the check fails, keep your draft and ask
  the sender for a fresh note. Don't bypass a mismatch with just the URL.
  A failed check clears the earlier comparison or verified handoff for
  that same link, not your draft.
- On a match, inspect **View source change** and **Commits and build roots**.
  The editor selects the proposed layout, not another city in its region.
  Use **Play this draft** for a supported city. A standalone Promontory
  proposal still needs the [guest preview](#promontory-guest-preview).
  To check again without replacing your edits, choose **Compare proposed
  layout**. A match describes that check, not authorship or approval.
- Dev.149 also accepts unedited dev.146–148 notes. Older editors only
  understand the first-line link. In those editors [compare the proposed
  layout](#compare-a-proposed-layout) and check every value manually.
  A link follows a branch or PR; it doesn't freeze the revision.

### Prepare a brief and review

After a successful build, choose **Edit → Palette → Paint**. Check what
shares this paint: repainting a bench changes two alternating slats on
*every* Promontory bench, not just the one in view. The description refers
to the draft, even when you're looking at the original.

For a height suggestion (dev.151), choose **Barrage lamps** or **Canopy
crown** instead. The request shows the current height and the only
alternative in centimetres. If your assistant recommends keeping the
current height, leave the drawing alone.

Open **Use my agent or copy a prompt** with `--assist`, or **Prepare a
prompt for your own AI** without it. Describe the change. Leave out
secrets, local paths and private source.

- For paint, **Include these effects in the request** is off by default. Turn it on
  to add the displayed description to your text. Both together must fit
  in 500 characters. Shorten the request or uncheck the box if needed.
- Choose **Preview prompt**. Check the path, selection and build digest.
  Nothing leaves the editor yet. Changing the checkbox cancels a pending
  request and clears the preview and reply. Preview again for a fresh ID.
  Cancellation can't recall text an agent has already read.

**Optional scene image for paint (dev.139).** When the matching Singapore or San
Francisco draft is on screen in Edit, stand still and close menus. Choose
**Capture scene** beside **Copy prompt**. Check the image: it shows the
camera view, not necessarily the selected object. Lettering, scenery and
avatars may be private. **Retake**, **Discard image**, or **Save image**
to download `scene.jpg` (up to 960 × 640, 384 KiB). Moving the camera,
switching tabs, changing the brief or leaving Edit clears the image.
You can capture again without changing a valid prompt or pasted reply.
Copies you downloaded stay on disk.

The image stays local. Neither route below includes it. If capture isn't
available, continue with text alone:

- **Manual (the only route in dev.133).** No pairing needed. **Copy prompt**
  and share it yourself. Paste only the JSON reply (up to 1,024 characters).
  Keep every field except `after` unchanged, including the new `requestId`
  in dev.134. Supply a different `#rrggbb` colour or the exact height shown
  in the example. No coordinates, model parts or extra fields. Each preview
  needs its own reply; a pasted reply stops any outstanding local request.
- **Your own agent (dev.134 with `--assist`).** [Start the dedicated
  companion](SDK_MCP.md#private-paint-companion). Enter the **One-time local
  pairing code** and choose **Pair agent**. Pairing alone shares no request.
  Check the payload: `{requestId, intent, selection, before}` for paint.
  Height adds only `alternative` (dev.152). Choose **Share this request**.
  In your client, ask the agent to read `build_brief({})`, then offer:
  - **Paint:** `build_propose_colour({requestId, after})` with one different
    `#rrggbb` colour.
  - **Height:** `build_propose_shape({requestId, after})` with the exact
    alternative if it fits. If paired for paint only, copy the height
    prompt instead. The paint session stays available.

**Stop request** cancels the wait, not data already shared. **Disconnect
agent** ends the session. You can still paste a reply for the current
prompt. Preview again to pair with a new agent; the effects checkbox resets.

Choose **Review change**. Check the path, selection, old and new values
and what else changes, even if you didn't share that description.
**Accept and stage** changes the editor only, not Git or disk.
Choose **Apply colour** or **Apply shape** in a city. In **Orchard Court** (dev.148), choose
**Build edit**, then **Play this draft** to enter the changed courtyard.
`districts/orchard/court.json` identifies the starter layout in memory,
not a folder on disk. There’s no scene capture or repository submission.
**Reject and refine** takes you back to your request without changing the
draft. For other drawings or lake water, review suggestions and make the
edit yourself.

### Check the base and prepare a PR

After a folder or repository edit builds, choose **Prepare for review**.
For a branch or PR, review your edits to the pinned head, not changes
already on that branch.

**Last successful build** and the suggested PR description list each
Promontory or Golden Gate plaza paint you changed (dev.165). You can
also see a lamp or canopy height change in the same review. If a file
includes other edits, even formatting, Build skips the automatic summary
for that file. A partial summary means other files still need review.
Open **View exact source patch** or **View follow-up patch** for the
full [downloadable diff](#save-a-source-patch). Check nearby source lines
for private material. [Switching to upstream paint](#compare-paint-in-your-walk)
in a reviewer’s walk still requires a single paint change.

Check the **last successful build**, not pending edits:

- Local project: **Rebuild from original folder** (dev.154). Choose a
  clean copy of the regional folder containing `region.json`, as it was
  **before** your edits. If you saved changes there, use another copy.
  The picker is read-only. Even if the browser says “upload”, the files
  stay on this device. This checks file contents, not a Git revision.
- [Public GitHub project](#public-github-source): **Rebuild from clean
  sources** (dev.140). Build reads the pinned commit and tree again.
  For a fork it reads the fork, not upstream.

Build compares the manifest and every input used by the edited build,
including the originals of files you changed. It ignores unused neighbours.
**Reproduced** means those bytes matched and a fresh compiler worker
produced the same edited files, patch, destination, package and root.
It doesn't mean the branch is current or anyone approved the change.

The check supports 1–32 changed files and 4 MiB of original and changed
file pairs. It sends no edits and writes nothing. Cancel or retry without
losing your walk, save destination or PR text. If a file differs, keep
your draft and [inspect the patch in a clean checkout](#save-a-source-patch).

For a repository opened directly rather than via a branch or PR link,
**Check for updates** (dev.134) lets you compare
the pinned commit with the registered upstream's `main` and, for a distinct
fork, its default branch. This metadata check doesn't refetch files, change
the draft or write to GitHub. Retry `unknown`. For `different`, compare the
changes before sharing; a different commit alone doesn't mean a conflict.

**Prepare a pull request description** or **Prepare follow-up notes**
starts with those changes, the build root, paths and any known GitHub
revision. Edit the title and description. Explain why, fill in missing
changes, credit sources and record the licence and checks. **Copy title**
and **Copy description** copy only their respective fields. If denied,
select and copy manually. Copy before rebuilding, undoing, replacing
or clearing the draft. **Compare your branch on GitHub** opens the upstream
compare page. Build doesn't send the patch, post the text or open a PR.

### Check a pull request against my patch

Did someone send you a PR link after you shared your patch? Keep your
current walk and draft open. In a private dev.159 workspace:

1. Start from a public GitHub project at the registered upstream’s exact
   `main` revision. Build your edits and inspect the patch.
2. Choose **Prepare for review → Check a pull request against my patch**.
   Paste the public `https://github.com/owner/repo/pull/123` link for
   that upstream. Pasting alone reads nothing.
3. Choose **Check pull request**. Build reads public metadata and changed
   files anonymously. It compares the PR with the **last successful patch**,
   not unbuilt text. It never sends your patch, title or description.

The PR must be open, target `main` and contain one commit directly on
your starting revision. The head can come from upstream or a direct
public fork. Build checks both trees, all changed paths, modes and exact
file bytes, including whitespace. It rechecks the PR and both branch
tips. Cancel or retry without replacing your project.

A match shows both commit IDs and a GitHub link for 60 seconds.
Starting another PR, branch or update check clears the old result.
Check again if the PR changes. This checks source, not a fresh build,
approval or publication. No reviewer note is made from this check.
To [review the PR itself](#open-a-public-pull-request), save your work
first, then open the PR as a project instead.

### Check a pushed branch

In a dev.135 or later private workspace, start at the exact public upstream `main`
commit. Edit, build and review the patch. If you want to share it, use
your own Git tools to apply it to a clean copy, test it, then commit and
push **one** topic commit to the public repository or a direct public
fork with the same repository name. Never push directly to `main`.

1. Choose **Prepare for review → Verify a pushed branch**. Enter the
   public `owner/repo` and topic branch. **Verify branch** reads public
   metadata and the changed files, not your credentials or private files.
2. Build checks both branch tips, parentage, the complete trees and exact
   source bytes. A moved base, extra change or unavailable comparison
   leaves the patch available. Recheck on a fresh base if needed.
3. **Open comparison on GitHub** opens a short-lived link, not a PR.
   Branches can still move. Match both commit IDs and inspect the diff on
   GitHub. Check for an existing PR before starting one. Copy the reviewed
   title and description yourself; neither is in the link. Only submit
   from GitHub if you intend to publish the contribution for review.

For a named topic, [copy a reviewer note](#share-with-a-reviewer) within
60 seconds. This requires just the built district's `city.json`, `court.json`,
[one supported height](#compare-a-height-in-your-walk) or a
[paint and height pair](#compare-paint-and-height-together).
The proposed root comes from your local build. Branch verification checks
the source, not a fresh build of the public head. Ask the reviewer to
compare both versions. If the controls expire, verify again.

Local projects and other branch arrangements still use manual comparison.
A matching patch is not a review of rights, quality or release eligibility.

## Walk a city edit

Public Build can save a city package for a matching Solo viewer.
To add direct links to a **separate** Solo tab, generate a paired dev.166 editor.
For example, if the matching file reviewer is running locally on 4291:

```sh
bun --no-env-file --no-install tools/workbench.ts /absolute/new-editor.html \
  --city-preview http://127.0.0.1:4291
```

The portable editor has no city viewer. `--city-preview` adds links only:
**Play Singapore** and **Play San Francisco** open the originals. Transfer
a draft by hand. Both editors can download patches. Neither embeds Solo,
fetches GitHub source, writes back to a folder or includes the workspace's
AI handoff, diff viewer or PR description.

1. Open your authorized Singapore or US repository and build **Singapore**
   or **San Francisco**. Under **Edit a source file**, choose a file →
   **Edit here**. Try one change, then **Build edit**:
   - `city.json`: choose **Palette** → **Paint**, then use the colour
     swatch. Start with **Promontory paving** or **Golden Gate toll plaza**.
     You can change several paints before building. An index such as
     `petals[3]` means the fourth colour. Each choice edits only its own
     six-digit hex value, even when two colours match.
   - `art/details.json`: choose **Drawing by place** → **Find drawing**.
     Edit only `model.parts`. For Singapore's `crest-lamp`, change all four
     `sides` counts from 8 to 10. For San Francisco's `toll-canopy`, remove
     the final box and its preceding comma. The finder highlights the name
     without changing the source. You can also navigate the JSON directly.

   To try both, build one edit, check **Include other edits from the last
   build**, then edit and build the second file. The picker marks edited
   files and opens their last successful version. `./` means the selected
   district. Without the check, only the file being built changes. The
   workbench refuses a combined build that drops a previously edited input.

   **Changed from original** covers the whole draft, not just the latest
   edit. Bytes count the new or updated, uncompressed city parts, not
   the package download or network traffic. A formatting change can leave
   every part unchanged. To keep the repaint but drop the drawing, select
   the edited `art/details.json` → **Undo this file only**. If another
   edit needs that file, the failed undo leaves all downloads intact.
2. **Save city package** → **Open Solo city preview**. Choose that `.bin`
   there. Check the city, changed parts and SHA-256 against the result.
   **Compare colours with the original** shows each changed palette entry
   and its old and new values. Choose a start near the edit; a shared
   colour can appear at several sites.
   The matching preview accepts palette colours and existing Detail drawings
   (whole city ≤1 MiB). Keep the version, bounds, budget, paint slots and
   placement unchanged. Older previews accept only colours. An incompatible
   file leaves your last good choice available.
3. Check **Start at** (Marina Barrage or Golden Gate · Toll plaza for the
   examples). **Walk draft**. Look for **Solo · Draft**. **More → Undo draft** reopens
   the original at the selected start, not at your last step. Reload or
   leave the city to drop the edit. **Open city draft** starts over.
4. Back in the editor, open **Submit for review**. Save a
   [Git patch](#save-a-source-patch) or each listed file. These are the
   edited inputs of the last successful build, not unchecked text or later
   changes on disk. Save before switching source or district, clearing the
   draft or using **Undo all edits** or **Build draft**.

Other JSON inputs can be edited too. The colour shortcut edits a single
literal and hides on manual typing. Passing the compiler does not grant
preview access or change what the game publishes.

## Save a source patch

After a successful folder or GitHub edit, choose **Prepare for review**
(**Submit for review** in older or portable builds) → **Save edits as a
Git patch**. One patch covers
all changed inputs used by this build, relative to the original snapshot,
even after a folder save. It excludes the manifest and compiled package.
Unchanged inputs, loose files and the fictional starter don't produce a patch.

Inspect the patch locally. It includes context and can include whole
lines or the section between edits. Don't post private source publicly.
In a clean copy of the same regional revision, substitute the saved path:

```sh
git apply --check /path/to/singapore.patch
# Only if the check passes:
git apply /path/to/singapore.patch
git diff
```

If the check fails, confirm the original revision and line endings.
Alternatively, copy each saved file to its listed path. Rebuild and
compare with the draft you reviewed. Open a regional PR from your branch
with credits, licence and checks. The editor neither runs Git nor submits
anything. A patch is not an approval.

## Promontory guest preview

For contributors with authorized Singapore source. The download contains
tools, not the region. Use **Bun 1.4.5** and a trusted directory outside
the regional checkout. No install or preview account.

1. [Download the dev.122 SDK, CLI and MCP ZIP](https://alaya-world.pvl.workers.dev/alaya-world-0.1.0-dev.122-promontory-2e268ce41088774f.zip).
   World source: `711c6b5baedb8558b34be5cabbeb608efcb2c17c`.
   Verify SHA-256 **before extracting or running**:
   - ZIP: `2e268ce41088774f584f20819bc5ab28db8d1ecc1d8137669634c6b6ad362b50`
   - `alaya-world.js`: `b19fe7c0f437b657287074076a32ee690a4c8cb448718d7aab1bff3a3cb87975`
2. Keep the notices with the command. Set `tool` to its absolute path
   and `region` to the regional root. Check the version and pinned origin:

   ```sh
   bun --no-env-file --no-install "$tool" --help
   bun --no-env-file --no-install "$tool" --workspace "$region" build promontory
   ```

3. Open [Preview Promontory](https://alaya-guest.pvl.workers.dev/sanctuary?solo=1&guest=1),
   choose the printed `exports/<root>.court` file and enter. Edit the paving
   colour in `districts/promontory/court.json`, rebuild and use **Open draft**.
   Compare the root and paving. The renderer reads the file in this tab;
   it does not save or upload it. Reload starts empty. Normal application
   assets may be cached.
4. For [paired control](COURTS.md#connect-your-own-browser) or
   [watch](COURTS.md#watch-one-district), set `app=https://alaya-guest.pvl.workers.dev`
   and start from the local connector instead. Enter the code only on
   loopback. Approve one tab. Your MCP host may receive captures.

The guide in the ZIP predates hosted qualification. Only this matching
guest origin is qualified. No other geography, publication or Live grant.

## Preview a compiled city in Solo

For a text, paint or [local model](CITIES.md#replaceable-local-models) edit,
use a portable Solo host built for the **same baseline** and the corresponding
World compiler. A public release may be older than the regional checkout.
Do not substitute it or relax its checks. Use the workbench's downloaded
city file, or compile from outside the source tree:

    alaya-world --workspace "$region" package singapore > "$work/city.bin"
    bun --no-env-file --no-install "$host/serve.js" --city "$work/city.bin"

Use `san-francisco` for the US checkout. Open the printed loopback URL in
a disposable browser profile. Edit, compile and restart for a new review.
The host checks the complete selection against its own baseline, including
unchanged mounts, addresses, activities and physical inputs. It only
serves this preview in memory; the browser can retain it for offline use.
Stopping the host does not clear browser data. No private source, Live
connection, publication or hosted draft is involved. Changes beyond the
approved slots need a new reviewed distribution. For [facade lettering](CITIES.md#facade-lettering)
keep the panel and line count; visit the affected site. For a model-only change,
open the linked place. A drawing may add or remove members within its
existing bounds and budget; it cannot move a support or grant access.

## The contributor contract

The following sections describe the target workflow. Public Build does not
host city or fork previews.

Use one regional world repository and its pinned public build tools to create
content. Experience the result in the official hosted Ālaya application, with
its actual characters, movement, camera and supported interactions. You do not
need access to the private application source or a checkout of the central
tooling repository when using the pinned kit.

The SDK owns authoring, compilation, validation and inspection. The official
application is the primary experiential preview. An optional public inspector
can supplement it without creating a second gameplay implementation.

The application's normal browser build is delivered as it is to other visitors.
Its private source repository and operational services remain separate from
the open authoring workflow.

## Build before you submit

1. Edit a model, layout, path or other supported source in your regional checkout.
2. Use your own modeling tools or AI agent and account.
3. Compile a bounded playable build and its required dependencies.
4. Open Contributor preview in the hosted application and choose your build.
5. Walk through it, try supported interactions and inspect the change in context.
6. Rebuild and repeat until ready to share or submit.

This local path requires no account, Git commit, push or PR. Uncommitted work
is a valid preview input. Its compiled content root identifies what you visited;
a Git branch name alone cannot identify an exact build.

Source files remain editable in the repository. The application reads compiled
world data; it does not run your Blender file, generator scripts or repository
code. A new kind of interaction requires a supported application capability.

## Three ways to open a preview

| Method | What opens | Requirements |
| --- | --- | --- |
| Open local world | A compiled bundle selected from your device | CLI or [browser folder build](#open-a-regional-folder); no account, push or upload |
| Connect local build | Successive builds from an explicitly paired local tool | [Local watch](COURTS.md#watch-one-district) or [Promontory guest pairing](#promontory-guest-preview) |
| Open draft or fork build | An immutable hosted preview artifact | Optional hosting/account; no PR required |

Local file selection reads the selected bytes in the browser. Uploading is a
separate explicit action. The first bundle contains a small complete playable
area; it must not require downloading an entire country.

The [GitHub importer](#public-github-source) compiles a public revision
locally. Hosted fork builds are planned. To review unpushed changes,
open your local folder.

Directory access and automatic local rebuilds are optional conveniences, with
manual bundle import as the fallback. The local tool must expose only compiled
outputs after pairing. No browser-security flags or certificate-trust changes
should be required.

## One application, separate draft state

A draft can model the same place as the official world without replacing it.

- Preview selections and saved positions belong to the draft.
- Official arrival preferences, journal and onboarding progress stay separate.
- Start in Solo. Shared draft visits later use their own access and room scope.
- Keep a visible Preview indicator, build state and Return to Ālaya action.
- Preserve the previous valid build if a replacement is invalid or unsupported.
- Apply physical changes only when support, navigation and interactions are
  coherent and the visitor can move safely.
- Retain ordinary resource limits; large changes may need a controlled restart.

The application validates schema, capabilities, formats, sizes, digests and
dependencies before selecting a build. World content cannot install application
scripts, change trusted publication heads or introduce arbitrary external URLs.

The same verified immutable objects may be reused across builds. Sharing bytes
does not grant a draft official-world authority.

## Let your AI drive the same preview

The public SDK, CLI and MCP adapter share the same authoring/build/preview
operations. Your existing AI harness can build, open the website, observe the
active scene, walk a route, use supported interactions and capture a view.
Histate/aw is the preferred integration; other compatible MCP hosts remain
possible. You can take over the preview yourself at any point.

Use an explicitly connected browser on your own computer for the local path,
or, in the proposed paid service, choose a managed browser. The browser choice is
separate from who supplies AI tokens and where the build runs. Local preview
must never silently start a paid session. See [SDK/MCP](SDK_MCP.md) for the
public contract, browser adapters and managed-session responsibilities.

## Optional sign-in when collaboration becomes useful

Local editing and preview remain available to guests. Offer an account when
someone wants to save a hosted draft, share a durable link, invite collaborators,
associate authorship, connect a selected repository or track their contribution.

Signing in does not upload a local build. The user chooses whether to share it.
Keep local-only, private hosted, unlisted and public visibility distinct:
an unlisted link is accessible to whoever receives it and is not private access
control. Another visitor needs hosted content; a localhost URL is not a
shareable world. Opening a shared draft normally renders its retained data in
that visitor's own browser, without allocating paid browser compute. The
[hosting design](HOSTING.md) supports both deployment targets.

Private-repository access should be narrowly scoped to the chosen operation.
Do not include GitHub credentials or AI keys in content, preview links or source
commits. Hosting limits and draft expiry must be clear before hosted builds
are offered.

## From preview to the shared world

A preview helps authors and reviewers experience a proposal before it becomes
official. The final merged source is independently compiled or proven equivalent
and qualified by the trusted publication process.

Only an eligible published build advances the official regional selection.
Clients acquire its complete required content and switch at a safe boundary.
A successful draft preview does not itself approve production performance,
rights, public multiplayer or automatic arrivals.

The [roadmap](../ROADMAP.md) begins with local bundle preview and the real
application boundary. Hosted drafts, PR previews and collaborative draft
visits follow. See
[architecture](ARCHITECTURE.md) for content and publication responsibilities.

## Browser references

- [Read user-selected files in a web application](https://developer.mozilla.org/en-US/docs/Web/API/File_API/Using_files_from_web_applications)
- [Directory picker support and user activation](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker)
- [Chrome Local Network Access](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access)
