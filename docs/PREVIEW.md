# Experience your world in Ālaya

Use the [Promontory guest preview](#promontory-guest-preview) or
[local Solo tools](COURTS.md). Hosted draft storage, sharing and managed
browsers remain planned.

## Open a regional folder

[Open the workbench](https://alaya.town/build) in Chromium. Pick a city or
country or open your own files. No install or sign-in. After loading, the
page can compile offline. It does not fetch your repository or upload drafts.

The public page runs dev.125. For a portable editor use a trusted World
dev.132 checkout with frozen dependencies and Bun 1.4.5. Build outside
your regional source:

```sh
bun --no-env-file --no-install tools/workbench.ts /absolute/new-workbench.html
```

Open the **built** file locally, not the [template](../workbench/index.html).
It contains the compiler, World and Zod licences and a fictional starter,
not a regional checkout. Use trusted copies: folder access can expose
private files. At `alaya.town/build` the page requires a sandboxed opaque
origin. It cannot read game storage. When the worker lacks Web Crypto, the
owning page computes its checksums over a private message port.

1. **Find a place** by city or country. The chooser links to the owning
   repository or district and starts a public World proposal with that place
   in the title. No private files attached. A listing doesn't grant access,
   fetch a checkout or imply that a browser layout exists. Use the proposal
   for studies without a supported layout. To work independently, leave both
   filters open or **Try a fictional courtyard** for the selected country
   (US by default). The starter makes no claim on a site.
2. **Choose local source** and **Build draft**:
   - **Open repository** at the root with `region.json`. A chosen place
     filters the available `districts/<name>/city.json` and `court.json`
     entries. Use **All countries** to clear the filter. Keep the registered
     upstream in a fork's manifest, even if the folder name differs.
   - **Open files** with a standalone layout, or a registered `region.json`
     followed by the layout. With no manifest, a layout's declared region
     selects the registry reference. For a flat district select `city.json`
     or `court.json` and all sibling inputs together (e.g. Promontory's
     `court.json` and `osm.geojson`). Use a folder for nested or library
     references. **Get the starter files** supplies editable examples.
3. **Try a single file change** after a good build. Pick the original input
   path, then its replacement. The [local editor](#walk-a-city-edit) can
   also make the change in the page. **Build draft**
   again restores the selected files. Reselect source after editing on disk.
   Compare consecutive builds of the same city. For example, change a colour
   in `art.palettes.promontoryWalk` (Singapore) or `art.palettes.gatePlaza`
   (San Francisco) in `city.json`. Only `sg/marina-bay` or `sf/golden-gate`
   should change. Keep place IDs, surveys, contacts and neighbours fixed.
   A failed edit leaves the last good download intact.
4. **Save** the output. A court is a file for a compatible reader. Only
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

## Walk a city edit

Use a trusted dev.132 workbench paired with a separate Solo city preview.
For example, if the matching preview is already running locally on 4291:

```sh
bun --no-env-file --no-install tools/workbench.ts /absolute/new-editor.html \
  --city-preview http://127.0.0.1:4291
```

The option only adds a link. It does not start a server, supply surveys
or transfer data. Without it, you can still edit, build and save source.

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

After **Open repository** and a successful edit, choose **Submit for
review** → **Save edits as a Git patch**. One patch includes all changed
source files used by this build, relative to the original regional folder.
It excludes the manifest and compiled package. Unchanged inputs, loose
files and the fictional starter don't produce a patch.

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

A future Connect fork action resolves a repository and revision to a compiled
preview build. It cannot see changes you have not pushed. Use local preview or
explicitly upload a compiled draft to review those changes before a push.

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
