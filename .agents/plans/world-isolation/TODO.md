# world-isolation

Owner: Ālaya maintainers · [Design](README.md) · [Index](../TODO.md)

## Current state

Local SDK operations and Earth compilers support two reviewed city
selections. [Sector compilation](../../../docs/CITIES.md#compile-sparse-sectors)
and reassembly are offline tools, not independent runtime activation.
[Completed local checks](#completed-locally) cover supported buildings
and district changes, not arbitrary city independence.

[Portable dev.166](../../../docs/PREVIEW.md#open-a-regional-folder)
passed local sandboxed Chromium editing, undo and offline download.
A fictional folder patch passed `git apply --check`. Check the
[public page](https://alaya.town/build) footer for the deployed version.
[First-party Build dev.167](../../../docs/PREVIEW.md#build-a-first-party-workspace)
remains local. Both type checks, 13 registrations and 150 tests passed.
Chromium: Orchard repaint and replay, both cities and same-visit bench
repaint with a pinned GitHub fixture. Verified opaque viewer isolation,
draft cancellation and the existing private pair. No hosted activation.

World dev.126 · [local editor and Solo review](../../../docs/PREVIEW.md#walk-a-city-edit).
Sandboxed Chromium offline: Singapore and San Francisco colour edits,
failed-edit retention, source and city downloads, original rebuild and
clear. Walked both downloaded drafts and undid at the same entry and
camera. Source comparison is manual; no PR or hosted city activation.

World dev.124 · SDK dev.28: [browser workbench](../../../docs/PREVIEW.md#open-a-regional-folder).
Choose a country or city, find its source or propose a change. Both type
checks, 74 World and 45 SDK tests passed. Offline Chromium (file and
loopback HTTP): 13 regions, UK study, starter, loose Promontory inputs,
SG/US repository builds and single-file repaints matched prior bytes.
Wrong region and invalid replacement refused. No reviewed bytes replaced.
Dev.125: sandboxed [Build](https://alaya.town/build) entry. Offline Chromium
blocked game storage; SG and US file and opaque-origin downloads matched.
Both type checks and 74 World tests passed. Hosted city play, remote
builds and publication remain separate.

[World dev.107](../../../docs/CITIES.md#street-gatherings) adds bounded
resident groups, surveyed ground cover, launch tours and streetcar data.
Local checks and 58 tests passed. The shared street kit replaces the
Connecticut study’s India dependency. Landmark recipes and full admission
remain separate; no new content selection or publication.

[World dev.108](../../../docs/CITIES.md#street-life-and-railway-surveys):
Street Life 1, Railway 1, Overpass 1 and Shopfront 3. Checked assembly
of four fitted rail studies, nine local presentation selections and a
joined café with two bridge designs. World checks and 62 tests passed.
No SDK changes, independent activation or publication.

World dev.109: [Parade 1](../../../src/city/streets/parade.ts) binds
the street and fitted elevations separately from open shops. Repeated
isolated assembly matched both Singapore editions. Uses SDK Detail 4,
without a new SDK revision.

World dev.110–111: [River 1](../../../src/city/streets/river.ts) and
[Tramway, Roof Profiles and Ridges 1](../../../src/city/streets/townscape.ts).
The Zürich study assembles with four packs and explicit City 1 components.
Two isolated variants; checks and 64 tests passed. Landmark assemblies
and shared-visit admission remain separate. No SDK or publication change.

World dev.112: [Civic 1](../../../src/city/streets/civic.ts) binds
surveyed shells, repeated bays, closed stairs and plaza furniture.
Two isolated designs for the Zürich Opera precinct. Checks and 65 tests
passed. Other districts still need regional assemblies.

World dev.113: [Old Town 1](../../../src/city/streets/old-town.ts)
checks 38 Swiss parcels, covered and street-side footways, grades,
porticoes, lane fronts and furniture. Both isolated designs assembled.
Checks and 66 tests passed. No SDK or admission changes.

World dev.114: [Harbour 1](../../../src/city/streets/harbour.ts)
binds gates and huts, planted quays, fleets and non-walkable vessel
drawings. Both isolated Swiss designs assembled; check and 67 tests
passed. No SDK or admission changes.

World dev.115: [Fabric 1](../../../src/city/streets/fabric.ts) and
[Boulevard 1](../../../src/city/streets/boulevard.ts) select streets,
ordinary architecture, station, monument and commercial blocks. Both
Swiss designs assembled in isolation. World check and 68 tests passed.
SDK and admission unchanged.

World dev.116: [Precinct 1](../../../src/city/streets/precinct.ts) covers
the two church quarters. Whole lots, directed façades, graded approaches,
tower sections and furnishings. Both Swiss designs assembled twice in
isolation with matching outputs per design. World check and 69 tests
passed. No change to the SDK or publication.

World dev.117: [Townscape 1](../../../src/city/streets/townscape.ts)
orders optional quarters and selects stone, glazing and water finishes.
Assembled five- and four-quarter Swiss editions in isolation. The latter
omits Civic without reviving the historical drawing. World check and 70
tests passed. Same SDK and admission.

World dev.118: directed wall and vertex count disambiguate adjacent
surveyed lots across the five fitted families. Original city bytes
unchanged. A second Weggengasse lot assembled independently. The
worker still rejects outline drift. World check and 70 tests passed.

World dev.119: [seven fitted drawings and Leisure 1](../../../docs/CITIES.md),
plus bounded Boulevard 2 and Old Town 2 motifs. Original and revised
halls, US/Swiss, India and Singapore selections each retained their
client executables. World check, 71 tests and 44 SDK tests passed.
The packed companion recovered from refused and invalid changes.
No public distribution or new selections.

World dev.120: Harbour 2 shares an editable cloth drawing across ship
and shore. The selected and bare-staff Swiss studies assembled offline.
The companion checks the pending root before acknowledging preparation.
World check and 71 packed-CLI tests passed. No publication.

World dev.121: [waterfront shelter profiles and glasshouse gables](../../../docs/CITIES.md).
Packed CLI assembled original and revised districts with identical
retained geography. Mixed profiles and a narrow rack passage refused.
World check and 71 tests passed. No SDK change or public distribution.

World dev.127: [Railway 2](../../../docs/CITIES.md#street-life-and-railway-surveys)
fits regional furniture to covered coastal bays. Both New London
editions assembled offline with unchanged survey packs. Shared display
budget and contact bounds checked. World checks and 75 tests passed.
No SDK change or publication.

World dev.128: [Find drawing](../../../docs/PREVIEW.md#walk-a-city-edit)
and edit parts on approved mounts. Offline Chromium saved the Marina
Barrage lamp and Golden Gate canopy edits. Walk and undo preserved
entry, camera and access. World checks and 75 tests passed. No hosting.

World dev.129: [combined city edits](../../../docs/PREVIEW.md#walk-a-city-edit).
Opt in to carry edits into the next file. Offline Chromium: both edit
orders, a changed disk file, unused-input refusal and undo. The public
dev.122 CLI rebuilt each package from the two saved inputs and its own
region. The same Solo reviewer accepted both. Public Build stays dev.125.

World dev.130: [compare and undo one file](../../../docs/PREVIEW.md#walk-a-city-edit).
Offline Chromium: both city totals matched the reader. Keyboard undo
kept the other edit. Removing a referenced stop failed without losing
the three saved inputs. Same Solo reviewer and combined packages.
World checks and 75 tests passed. No SDK, hosting or selection change.

World dev.131: [named paints](../../../docs/PREVIEW.md#walk-a-city-edit).
Offline Chromium: matched 914 Singapore and 33 San Francisco choices
to the original literals. Three edits per city, including one indexed
colour, matched the Solo comparison and independent dev.122 rebuilds.
Both type checks, registry and 76 tests passed. Public Build stays dev.125.

World dev.132: [folder edits as a Git patch](../../../docs/PREVIEW.md#save-a-source-patch).
Offline Chromium: keyboard download, replacement failure, partial undo,
cancellation, source switch and clear. Six patches against original
Singapore and US copies applied and reversed exactly. The public dev.122
CLI matched all six packages offline. Promontory matched the proposed
source and pinned compiler independently. Both type checks, registry
and 78 tests passed. No submission, new SDK or public activation.

World dev.133: [private playable workspace](../../../docs/PREVIEW.md#open-a-private-workspace).
Chromium: pinned public Singapore and US revisions, local Zürich, same-visit
paint comparison, rejection and bounded undo. Repeated saves and reopen
used real storage handles with a simulated chooser. Dirty cancellation and
failed project switch preserved the working draft. Portable and paired
fallbacks, both type checks, registry and 88 tests passed. Reviewed AI
text and PR description only. No service, grant or public Build change.

World dev.134: [private paint companion](../../../docs/SDK_MCP.md#private-paint-companion).
Both type checks, 13 registrations, 92 tests and packaged stdio passed.
Chromium: real local MCP client, single-use sharing, stop, manual takeover,
rejection, refinement and explicit same-visit apply on a Singapore bench.
Anonymous GitHub checks matched Singapore and US main; simulated fork
divergence, rate limit, retry and stale response after undo passed.
No model, provider, Git mutation, PR submission or public activation tested.

World dev.135: [check a pushed branch](../../../docs/PREVIEW.md#check-a-pushed-branch).
Chromium reproduced the exact Singapore paving edit from public main and
matched its 454-byte patch against the existing one-commit review branch.
Changing the branch retired the link. Simulated public fork, cancellation
and same-size replacement refusal passed. Both type checks, 13 registrations
and 98 tests passed. Comparison link inspected, not followed; no PR,
independent decision or publication.

World dev.136: [mounted drawing controls](../../../docs/PREVIEW.md#change-a-shape-in-the-same-visit).
Both type checks, 13 registrations and 101 tests passed. Private Chromium:
lamp and canopy changes, exact two-file patches with paint, comparison,
undo/redo, synthetic upload refusal and retry after a refused undo.
Retry preserved redo and reused the same package and patch. Manual spacing
survived reselection. Portable and paired scripts excluded the controls.
No regional write or public change.

World dev.137: [Orchard Court](../../../docs/PREVIEW.md#create-a-world).
Both type checks, 13 registrations and 102 tests passed. Private Chromium:
keyboard and 375 px touch entry, both paving selections, screen repaint,
undo/redo and explicit replay. Declined, cancelled and wrong-root switches
retained a Singapore folder save. A fresh profile reopened the exact saved
layout with Internet blocked and the local pair running. No public change.

World dev.138: [folder recovery](../../../docs/PREVIEW.md#recover-a-folder-edit).
Both type checks, 13 registrations and 104 tests passed. Linux Chromium:
native folder selection, separate write denial and grant, one exact file,
external change, wrong folder refusal and same-folder reopen on a copy.
Browser storage: unbuilt backup and declined reopen retained the Solo visit;
lost close acknowledgment blocked only that path through rebuild and Undo.
No automatic merge, regional write or public rollout.

World dev.139: [local scene review](../../../docs/PREVIEW.md#prepare-a-brief-and-review).
Both type checks, 13 registrations and 104 tests passed. Chromium: exact
SF JPEG download without page overlays; delayed replies after cancel or
intent change ignored. Camera and hidden-frame changes revoked the image
without losing the prompt. SG touch review and the text-only MCP client
passed. No model, upload or public activation.

World dev.140: [rebuild from clean sources](../../../docs/PREVIEW.md#check-the-base-and-prepare-a-pr).
Both type checks, 13 registrations and 106 tests passed. Chromium: the
pinned Singapore court, map and manifest reproduced the 454-byte paving
patch and package. The existing public branch matched. Simulated fork:
refused same-size source drift and a changed output byte; Cancel and Undo
ignored late replies. Preserved the active walk, PR text and downloads.
Opaque portable and separate-tab editors compiled Zürich offline. No PR,
independent review, publication or hosted editor change.

World dev.141: [public PR projects](../../../docs/PREVIEW.md#open-a-public-pull-request).
Both type checks, 13 registrations and 111 tests passed. Simulated PRs
in Chromium: Singapore fork → walk → compare and undo → clean follow-up
rebuild. Changed head or base left the visit intact. Cancelling replacement
kept an unbuilt project. Keyboard and 375 px touch: source-only court,
status, patch and same-revision switch to ordinary review. No actual PR,
submission, independent approval or public activation.

World dev.142: [named branch links](../../../docs/PREVIEW.md#open-a-public-branch).
Both type checks, 13 registrations, 114 tests and six Chromium scenarios
passed. Opened the public Singapore paving branch at `df7235b` in Solo.
Checked its tip and built the standalone Promontory court. Reversing the
paving in memory reproduced the original root from fresh pinned reads.
A moving simulated fork was refused without losing the draft. No PR,
approval, submission or public editor change.

World dev.143: [compare a proposed layout](../../../docs/PREVIEW.md#compare-a-proposed-layout).
Both type checks, 13 registrations, 117 tests, four editor profiles and
nine Chromium scenarios passed. The public Singapore branch changed the
standalone Promontory court, not the city. Both packages matched the
original and proposed bytes without leaving Solo. Simulated PRs: stale
after compilation, cancellation, independent local edits, keyboard focus
and narrow controls. No submission, approval or public activation.

World dev.144: [first edit from Play](../../../docs/PREVIEW.md#start-a-change-from-the-walk).
Both type checks, 13 registrations, 117 tests and four profiles passed.
Chromium, offline GitHub responses and real Solo: bench slats, Barrage
lamp and toll canopy opened in the same walk. Held Enter, cancellation,
reselection, refusal and retry checked. Zürich: local handle or read-only
folder, Jade tint, no public requests. Touch emulation, not physical devices.

World dev.145: [shared paint effects](../../../docs/PREVIEW.md#prepare-a-brief-and-review).
Both type checks, 13 registrations, 119 tests and four profiles passed.
Chromium: a Singapore bench request used only the four reviewed MCP fields.
Opting out cancelled the request. A manual reply after disconnect still
worked in the same walk. At 375 px, the San Francisco manual editor kept
overlong text intact, cleared a scene image on withdrawal and refused a
stale reply. No provider, image transfer or public Build change.

World dev.146: [reviewer notes](../../../docs/PREVIEW.md#share-with-a-reviewer).
Both type checks, 13 registrations, 119 tests and four profiles passed.
Two Chromium profiles, simulated GitHub and clipboard: a verified Singapore
city edit reopened at the same root and compared against the same original.
Moving refs, silent field changes and expiry retired the note. At 375 px,
a simulated PR excluded private edits and prompts. Manual copy after denial
and late permission replies passed. No submission or independent approval.

World dev.147: [optional client setup](../../../docs/SDK_MCP.md#private-paint-companion).
Both type checks, 13 registrations, 119 tests and four profiles passed.
375 px Chromium: copied the editor-specific launch template with a mock
clipboard. A local stdio client used the checked arguments and trusted
CLI path. No requests before pairing, no sharing until asked. Withdrawal,
manual takeover, Apply and Undo passed. No provider or public activation.

World dev.148: [starter paint review](../../../docs/PREVIEW.md#create-a-world).
Both type checks, 13 registrations, 120 tests and four profiles passed.
No-files Orchard Court: 375 px offline manual review and a local stdio
client both changed the arrival paving. Held the old walk until replay.
Stopped and superseded replies were refused. Screen staging, undo, cold
reopen, cancelled replacement and the existing city requests passed.
No model or extra viewer permissions.

World dev.149: [check a whole reviewer note](../../../docs/PREVIEW.md#share-with-a-reviewer).
Both type checks, 13 registrations, 126 tests and four profiles passed.
Offline Chromium with simulated GitHub: dev.146 note, both real Singapore
commits and both standalone court roots matched. No unrelated city opened.
A same-tree amendment failed before source reads. At 375 px, wrong PR
roots, changed base, cancellation and Back kept the private draft and walk.
No remote decision or publication.

World dev.150: [compare paint in place](../../../docs/PREVIEW.md#compare-paint-in-your-walk).
Both type checks, 13 registrations and 128 tests passed. Real Solo with
simulated GitHub: Singapore branch by keyboard and San Francisco PR by
touch at 375 px. Both kept the visit, proposal and history. Refusal in
either direction, retry and close during a switch passed. A local MCP
reply survived a rejected note. No actual PR or publication.

World dev.151: [review a height](../../../docs/PREVIEW.md#prepare-a-brief-and-review).
Both type checks, 13 registrations and 130 tests passed. Manual proposals:
real Solo retained the walk through the Singapore three-coordinate lamp
edit, patch and Undo, and a 375 px emulated San Francisco round trip.
Stale replies, wrong units and edited replies could not stage a change.
No provider or filesystem writes.

World dev.152: [optional height proposals](../../../docs/SDK_MCP.md#private-paint-companion).
Both type checks, 13 registrations and 130 tests passed. Local stdio and
Solo: explicit five-field share, Stop, stale refusal, review, stage and
Apply for the Barrage lamps. The dev.151 editor still shared paint with
the new companion. Absent and unknown headers (simulated) kept manual
height review and same-session paint. No model or provider.

World dev.153: [prepare for review](../../../docs/PREVIEW.md#check-the-base-and-prepare-a-pr).
Both type checks, 13 registrations and 131 tests passed. Offline Chromium:
combined SG bench paint and lamp height, partial summary for mixed edits,
explicit copies, denial and retired replies with a stub clipboard.
375 px simulated SF PR: the follow-up started at the pinned paint;
private description stayed out of the public note.

World dev.154: [rebuild from original folder](../../../docs/PREVIEW.md#check-the-base-and-prepare-a-pr).
Both type checks, 13 registrations and 132 tests passed. Offline Chromium:
SG Solo kept the walk and review through a fresh match, same-size drift
and cancellation during selection or manifest read. Rain Court in browser
storage: refused saved bytes, matched clean originals, ignored a late
picker after Undo and saved again only to the working folder. Simulated
pickers, not a native OS check.

World dev.155: [read-only project entry](../../../docs/PREVIEW.md#open-a-private-workspace).
Both type checks, 13 registrations and 132 tests passed. L5 Chromium:
Singapore, a 126-file US copy and the Swiss manifest → read-only folder
at 375 px opened the matching Solo city without manual compilation.
Stale chooser results were ignored. Browse layouts stayed source-only.
No new public workbench or native picker claim.

World dev.156: [Upper Bay 1](../../../docs/CITIES.md#ground-cover-and-passenger-routes).
Both type checks, 13 registrations and 133 tests passed. Isolated NYC
assembly kept the short guide independent. The expanded guide selected
78 s, 96 s and suspended service without changing the four retained
packs or either area. No new channel geometry or public selection.

World dev.157: [review mounted heights](../../../docs/PREVIEW.md#compare-a-height-in-your-walk).
Both type checks, 13 registrations and 137 tests passed. L5 Chromium,
simulated GitHub: Singapore branch and 375 px San Francisco PR switched
heights and returned in the same walk. Both lamp directions, explicit
travel, rechecking during launch and a second reviewer profile passed.
Mixed drawing edits, a shared or misplaced canopy and a substituted
note path refused. No live PR or independent decision.

World dev.158: [paired review](../../../docs/PREVIEW.md#compare-paint-and-height-together).
Both type checks, 13 registrations and 141 tests passed. L5 Chromium,
simulated GitHub: verified the contributor note, checked both files in
a second profile, switched both edits at each Singapore stop and compared
the canopy and fascia together at 375 px. Extra edits or a shared canopy
withheld the comparison. Failed same-link checks retired stale handoffs;
typing stopped only the comparison launch. A mock companion reply survived
a refused Solo replacement; successful retry retired the old request.
No model, PR or submission.

World dev.159: [check a returned PR](../../../docs/PREVIEW.md#check-a-pull-request-against-my-patch).
Both type checks, 13 registrations, 146 tests and four profiles passed.
L5 Chromium, simulated GitHub: matched a two-file Singapore patch and
refused a same-size amendment in the same Solo walk. A late main check
did not overwrite the result. At 375 px, cancellation, retry and declining
an amended PR preserved the draft without leaving a stale link. No real PR,
submission or approval.

World dev.160: [find a place or detail](../../../docs/PREVIEW.md#find-a-place-or-detail).
Both type checks, 13 registrations, 146 tests and four profiles passed.
L5 Chromium: read-only bench colour and Undo, 375 px Barrage lamp via
simulated GitHub, SF crown, local lake retry and Orchard passed. Kept
the previous walk on cancelled replacement. No source reads on search,
no implicit sharing, no hosted change.

World dev.161: [suggest a change without a project](../../../docs/PREVIEW.md#suggest-a-change-without-a-project).
Both type checks, 13 registrations, 147 tests and four profiles passed.
L5 Chromium: keyboard bench note, denied clipboard, delayed denial after
Play and fresh lamp selection in the same walk. At 375 px, touch copied
distinct fascia and crown notes. Cancelled replacement kept the note;
successful attachment removed it. Mock clipboard, no project reads for
suggestions, no submission or public change.

World dev.162: [Market Hall 1 flags](../../../docs/CITIES.md#site-layouts).
Both strict checks, 13 registrations and 147 tests passed. Offline kit:
original SF package unchanged, explicit solids matched the original mesh.
Changing one motif and leaving one pole bare updated only downtown.
Installed private Solo edit and rollback reopened offline. No new
geography, access or publication.

World dev.163: [combined draft history](../../../docs/PREVIEW.md#compare-or-retry-a-change).
Undo through the original no longer clears the choice to keep other
edits. Chromium: a reviewed repaint after Redo kept the 107 cm crown,
both patch files and the same walk. Opt-out, selective undo, reset,
failed edits and project switches passed. Both strict checks, 13
registrations, 147 tests, four editor profiles and 375 px touch passed.

World dev.164: [saved-file review](../../../docs/PREVIEW.md#other-edits-and-saves).
Reproduced lost bench paint on a second save after switching layouts.
Chromium disposable storage: reused the bench paint, changed only paving
on disk, retained both changes in the patch. Verified original restore,
clean replay, conflicts, uncertain close, Apex court and family edits,
and Tideglass → Cypress shared drawing recovery through history. Both
strict checks, 13 registrations, 147 tests and four profiles passed.
No automatic merge or repeat write.

World dev.165: [multiple paints in one file](../../../docs/PREVIEW.md#check-the-base-and-prepare-a-pr).
Chromium: two paints in each city, combined Singapore lamp height,
Undo/Redo and partial coverage at an unchanged root. A saved bench
reversal appeared only in the folder comparison. Reuse kept both colours
in the original-relative patch and PR text. Incoming two-paint and
height comparison refused. Both strict checks, 13 registrations, 148
tests and four editor profiles passed.

World dev.166: [private draft protection](../../../docs/PREVIEW.md#open-a-private-workspace).
Reproduced silent Orchard reload after Close view. In Chromium, cancelling
reload or navigation kept the edit, downloads and history. After Save →
Undo, cancelling kept the Singapore walk, exact folder diff and disk bytes.
Clearing the project or restoring the opening file allowed a clean exit.
Both strict checks, 13 registrations, 148 tests, four profiles and six
browser scenarios passed. No guard in portable or paired builds.

## Completed locally

- [x] **OW10.0 — Audit.** Traced Singapore and San Francisco from source
  through compilation and admission. Distinguished local inventories
  and survey choices from shared validation.
- [x] **OW10.1 — Reuse.** Bounded roof sections, mirrored details and
  [Hall 1](../../../packages/sdk/src/hall.ts) served both the Earth kit
  and a fictional pavilion in local metres.
- [x] **OW10.2 — Jewel.** [Airport 8](../../../src/city/airport/halls.ts)
  compiled the public room and Terminal 1 approach. Invalid joins failed;
  a structural variant ran on the same client but required new selection.
- [x] **OW10.3–5 — Supported assemblies.** Singapore and US districts
  shared hall and street operations. Added, revised and removed Rainfold
  and Tideglass on supported surveys without a client or SDK change.
- [x] **OW10.6–7 — Local artifacts.** Packed tools reproduced six district
  selections. Verified unchanged object reuse, missing dependencies,
  offline reconstruction, removal and rollback in Solo.

## Remaining work

- [ ] **OW10.4–5, OW10.8 — Remove remaining specialization.** Move local
  recipes, site checks and choreography to the owning regions. Qualify
  an unfamiliar city without named provider dispatch, regional source
  imports or a client or SDK change.

## Validation

Run existing SDK and Earth checks for changed contracts. Compare actual
standalone and library output, source diagnostics and bounds. Use an
unchanged consumer to verify support, camera and traversal; a compiler pass
alone cannot establish those. These local milestones do not establish
full OW10 independence, hosted preview or publication.
