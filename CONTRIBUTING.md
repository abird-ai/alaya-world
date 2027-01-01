# Contributing

Start with the [roadmap](ROADMAP.md) and [architecture](docs/ARCHITECTURE.md).
Use the [city compiler](docs/CITIES.md) for regional selections and
[local court previews](docs/COURTS.md) to try a supported layout in Solo.
The city command does not load a draft into the application.

## Where to contribute

Use this repository for shared contracts, tooling, reusable primitives and
new regional registrations. Use the regional repository for local geography,
district layouts, landmark models and source research. A district is normally
a directory, not another repository.

Before changing a model, coordinate with any open proposal touching the same
binary file. Prefer small independent assets and text scene composition.

## An authoring contribution

1. Describe the location and intended change, with a stable place identity.
2. Distinguish measured or observed geography from artistic reconstruction.
3. Record original inputs, authorship, license and permission to redistribute.
4. Keep model sources and relative texture dependencies editable.
5. Run available metadata validation; state what remains unverified.
6. Submit source and a concise explanation. Add before/after views when art
   tooling exists. Never include credentials, local absolute paths, resident
   information, private interiors or unlicensed reference material.

Use your own AI agent, local model or modeling tools. API keys and subscription
credentials stay with you. Public references are evidence, not automatic
permission to copy photographs, scans or models.

## Four ways to contribute an activity

| Path | What to propose |
| --- | --- |
| **A · Place** | Put an empty net on a [city walk](docs/CITIES.md#activity-sites). Submit regional data, sources and clearances for content and physical review. |
| **B · Compose** | Give that net a doubles game, or have friends meet, watch and walk home. Combine [supported actions](docs/ACTIVITIES.md), casts and schedules. Like A, this is regional data only. |
| **C · Extend** | For behaviour the host lacks, propose a bounded contract here. Review the SDK and tools, the host implementation (provider) and the regional example separately. |
| **D · Experiment privately** | An isolated trial needs explicit operator approval for one host, provider version, world revision, audience, action, budget and lifetime. No automatic promotion. |

These are review paths, not a permissions API. A fork, signature, private
repository, Solo preview or merge grants no execution or service access.
Keep scripts, shaders, UI and remote URLs out of regional data. Test proposed
code in isolation without credentials. A worker alone is not a sandbox.

### Example capability proposal: watch local doubles

**Request for a host that can draw a net but not run a match:** let a
passer-by watch a rally and inspect the score without joining. Gwen’s Palawan
volleyball study inspired the brief. The [Courtyard of Two Shadows](packages/sdk/examples/living-courtyard.md)
is fictional. It implies no real site, roster or endorsement.

- **Data vs code.** The region supplies the net, exact frame and walk,
  `Activities 1` doubles seed and six fictional players. Document authorship,
  [rights and credits](docs/LICENSING.md) for every input. The SDK checks the
  data. The host selects separately reviewed code for movement, ball contacts,
  scoring, accessible inspection and dismissal. No regional code runs.
- **Reproduce.** From this checkout with Bun 1.4.5, run:

  ```sh
  bun --no-env-file --no-install tools/activities.ts validate \
    fio-de-nevoa-local-v1 fio-de-nevoa/patio-v1 < packages/sdk/examples/living-courtyard.json
  ```

  Expect two nets, four routines and ten distinct actors. Change the walk
  argument to `fio-de-nevoa/patio-v2`: expect rejection. For host review,
  replay `sol-alto` with seed `2719` and the same roster and clock. Compare
  the first rally and score, then leave and return without duplicating play.
- **Costs and fallback.** Budget four players on court, two waiting and one
  match ball per game. Report source bytes, frame time, peak memory and idle
  work against the same net without `program`. That explicit empty court
  keeps its contacts. Never silently drop an unsupported programme or obstacle.
- **Permission and recovery.** Check support, permission for the operation,
  rights, all dependencies, physical identity and budgets before use. Refuse
  a mismatch and keep the last still-authorized selection. On cancellation,
  expiry or revocation, discard late work, release actors and stop simulation.
  Reopening or rolling back cannot revive a grant.

The command checks source only, not walkability, simulation or device cost.
This proposal needs no service, account or shared state. It does not enable
Live play, approve a provider or publish a place.

## Preview before a PR

[Choose a place](https://alaya.town/build) to find its repository or start a
proposal. In a private walk, [suggest a change without a project](docs/PREVIEW.md#suggest-a-change-without-a-project)
to a Singapore or San Francisco detail. Copy the note to share yourself.
Discuss new areas and shared boundaries with the regional owner first.
To practise without a repository, [create a fictional courtyard](docs/PREVIEW.md#create-a-world)
in the private workspace. Save its source locally; it isn't a regional PR.

1. Use the [portable editor](docs/PREVIEW.md#open-a-regional-folder) or the
   [private workspace](docs/PREVIEW.md#open-a-private-workspace).
   For a public fork, keep the registered upstream in `region.json` and
   note the fork's displayed commit. For private source, use a local folder.
   In the private workspace, [search for a detail](docs/PREVIEW.md#find-a-place-or-detail)
   such as “bench” to visit it before choosing a project.
   **Open read-only folder** starts a matching city
   without write access. **Browse layouts** lets you pick a district first.
2. Try your edit in memory. In the workspace, choose **Edit** to compare
   [shared colours](docs/PREVIEW.md#compare-colours-in-the-same-visit)
   or [change a lamp or canopy](docs/PREVIEW.md#change-a-shape-in-the-same-visit).
   Check every use of a shared finish, not just the marked object.
   Other palettes and drawings need a new visit.
3. Optional: [review a reply from your own AI](docs/PREVIEW.md#prepare-a-brief-and-review)
   in the workspace. Paste the JSON or pair a local MCP agent for one
   named paint or the other lamp or canopy height. **Accept and stage**
   changes only the editor, not Git. Choose **Apply colour** or **Apply
   shape** to build it.
4. Under **Prepare for review** (**Submit for review** in portable builds),
   download the last successful edits as a
   [patch](docs/PREVIEW.md#save-a-source-patch) or individual files. With
   **Open folder**, you can instead choose **Save to folder** for each file.
   Undo doesn't reverse a save. [Compare with your last save](docs/PREVIEW.md#other-edits-and-saves)
   before replacing it or bringing it back into your draft. If a file changes on disk,
   [back up your draft](docs/PREVIEW.md#recover-a-folder-edit) before reopening.
5. Inspect the exact patch. [Rebuild](docs/PREVIEW.md#check-the-base-and-prepare-a-pr)
   from an unedited copy of the original folder or the pinned GitHub
   revision. This doesn't change your save destination or check branch
   freshness. **Check for updates** compares commit IDs, not
   mergeability. Check the suggested summary against the patch, add
   motivation, credits, licence and tests. **Copy title** and **Copy
   description** before another build. Nothing is posted. Check the
   diff on disk and rebuild.
   Commit source, not the compiled download. If you push a public topic
   branch, [check it against your patch](docs/PREVIEW.md#check-a-pushed-branch).
   Compare with regional `main` and open the PR yourself. If you lack access,
   [describe the change](https://github.com/abird-ai/alaya-world/issues/new)
   without attaching private source. If someone sends back a public PR link,
   [check it against your GitHub draft](docs/PREVIEW.md#check-a-pull-request-against-my-patch)
   without switching projects.

Already reviewing a [branch](docs/PREVIEW.md#open-a-public-branch) or
[PR](docs/PREVIEW.md#open-a-public-pull-request)? Paste its public link
instead. [Compare the proposed layout](docs/PREVIEW.md#compare-a-proposed-layout)
before making your own edits. Switch to upstream and back in the same walk
for one supported paint, a [lamp or canopy height](docs/PREVIEW.md#compare-a-height-in-your-walk)
or [both together](docs/PREVIEW.md#compare-paint-and-height-together).
If you received a [reviewer note](docs/PREVIEW.md#share-with-a-reviewer),
paste the entire note and choose **Check and open note**. A mismatch
stops the switch. Ask the sender for a new note.
**Check source branch** checks its tip;
**Check PR status** checks both head and base. Apply follow-up edits
to the displayed commit.
Nothing is added to the branch or PR.

If you have the Singapore source, try the [Promontory guest preview](docs/PREVIEW.md#promontory-guest-preview).
Build and open an uncommitted walk with the public contributor kit.
You need no application checkout, preview account, commit, push or PR.
Access to the regional repository is separate.

The CLI and MCP server use the same local compiler. Use your own browser
for control. Managed browsers, hosted drafts and sharing remain planned.

See [preview](docs/PREVIEW.md) and [SDK/MCP](docs/SDK_MCP.md).

The [local court tools](docs/COURTS.md) compile and inspect original layouts.
[Browser control](docs/COURTS.md#connect-your-own-browser) requires a separate
local pairing and explicit approval in the preview tab. No automatic upload.

## Review and publication

Source review, visual/physical qualification and live release are distinct.
A future automated publisher will observe eligible approved merges and build
their exact final revisions. Editing a source registry or an arrival field
cannot grant production access. Shared SDK/compiler changes receive their own
trusted tooling release before they are used for privileged publication.

The source review policy is documented here; remote branch protection and
required checks must be configured and verified before public contribution
automation is enabled.

See [assets](docs/ASSETS.md) and [licensing](docs/LICENSING.md).
