# Ālaya World architecture

Status: [local previews](COURTS.md) support original courts and two
Singapore walks. The [city compiler](CITIES.md) produces Singapore and San
Francisco selections. Hosted contributor previews, trusted publication
and automatic arrival remain design targets.

## 1. One application, independently authored places

The private `alaya` application includes its fictional sanctuary, characters,
interaction systems and production runtime. A developer can build and visit that
sanctuary using one repository. No regional checkout, Blender installation or
remote Earth catalog is required for ordinary sanctuary development.

Public world repositories describe real places and the tools used to author them.
The application consumes compiled official content and explicitly selected draft
previews through a versioned contract.
It does not clone GitHub repositories or run contributor source code.

The fictional sanctuary retains its own coordinate space and physical identity
when its physical facts are unchanged. It appears beside Earth destinations in
the atlas without claiming a location on Earth. Its assets are not made public
by creating these repositories.

The first foundation may make a clean break with previous application clients:
one canonical sanctuary package, one current destination/scope-aware save schema
and no legacy path/save adapters. Exact content verification, coherent workers,
new-baseline offline recovery and publication ordering remain required.

## 2. Repository responsibilities

| Repository | Responsibility |
| --- | --- |
| `alaya-world` | Earth registry, shared recipes, geographic authoring tools, common assets and contribution guidance. Also hosts the SDK today. |
| `alaya-world-sg` | Singapore source, regional architecture and local corrections |
| `alaya-world-in` | Indian places, starting with selected Tamil Nadu temple sites |
| `alaya-world-uk` | United Kingdom authoring seed; first pilot remains to be selected |
| `alaya-world-us` | San Francisco street and terrain source, local corrections |

Repository boundaries follow practical ownership and source size. They need not
match countries, cities, districts or runtime streaming cells. A large region can
later split its source without changing the identities of its places.

Use standard country metadata separately from repository names: the United
Kingdom country code is `GB`, even though its repository suffix is `uk`.

Regional repositories use explicitly selected tool versions. They must not
silently fetch the latest central branch during builds. No SDK package release is
implied by this seed; establish a real release before adding a dependency on it.

### Authoring packages and composition

The [local SDK core](../packages/sdk/README.md) owns shapes, facade tiers
and the Deck 1, Structure 1, Span 1, Sweep 1, Ribbon 1 and Canopy 1 operations.
The Earth kit lowers geographic bindings and [landmark recipes](CITIES.md#structure-models)
to those operations.
Other portable operations below remain targets. Keep `@alaya/world` and its CLI as
Earth-facing entry points. An independent SDK repository is a later
ownership and release decision, not a prerequisite for contributions.

| Owner | Responsibility |
| --- | --- |
| SDK core | Typed capability inputs, units and references, resource limits, deterministic compilation, dependency checks, diagnostics and preview contracts. No Earth registry, country names, network or host integration. |
| Earth kit | Coordinates and projections, geographic data import, shared architectural recipes, atlas assembly, source credit and checks against regional inputs. Depends on the core. |
| Regional source | Measurements, local profiles, named places, authored models, walks, paint and connections. Compose shared recipes or supply original assets. |
| Target application | Implements admitted capabilities. Resolves and validates a compatible selection independently. A package cannot install a new behavior or grant access. |

A **recipe** is an authoring convenience, not a runtime extension. For
example, a suspension bridge can expand to a graded deck, edge barriers,
walking paths, landing anchors and reviewed structural models. The
region chooses the alignment and materials. A [curved footbridge](CITIES.md#curved-crossings)
uses the same deck grade. Its rails, lookout mouths and overhead windings
share one path and joint order. [Elevated ribbons](CITIES.md#elevated-ribbons)
can instead close the low ends of a ramp without granting access above.
No country-specific executable or remote import travels with the data.

- Use static assets for unique ornament. Request a new capability only
  for behavior that cannot be expressed by composing existing ones.
- Require typed, bounded data with explicit dependencies. Validate
  surface joins and routes together. Unknown required behavior or a
  missing landing must not silently become a different walk.
- Test portability with a fictional local-frame example that needs
  neither atlas data nor a city name. Keep adapters for files, CLI,
  MCP and browser sessions outside the core.
- [City 1](CITIES.md) still has named, specialized profiles. Preserve
  applicable readers and commands while extracting shared operations;
  do not label arbitrary assemblies as City 1 or publish placeholder pins.

## 3. Source registry and published atlas

The source registry answers who authors a region and where that source lives.
Registration does not assert that a region is built, reviewed or playable.

The published atlas answers which destinations visitors can currently discover.
It references qualified region catalogs and public arrival points. Runtime
publication state belongs to the publisher, not to the authoring registry.

A regional source change does not require a matching central PR for each release.
Changes to registration, shared contracts and common tools follow their own review
process. The publisher resolves the accepted regional source independently.

All seeded Earth regions begin as planned. They have no published world root and
no enabled automatic arrival. Country-wide authoring scope is not playable
coverage. Availability must eventually describe the actual qualified area.

## 4. Identities and compatibility

Keep these identities distinct:

- Stable space/place ID: the continuing identity of a destination or site.
- Source revision: the exact accepted Git commit used as an input.
- Toolchain identity: compiler, exporter, dependencies and generation settings.
- Content digest: the identity of immutable published bytes.
- Physical root: the coherent terrain, support, collision and navigation facts.
- Publication sequence: monotonic selection history for a particular channel.

Moving a repository must preserve place IDs, bookmarks and visit meaning. A Git
commit hash is useful provenance but is not the identity of a runtime world.

Readers negotiate supported contracts and capabilities at their owning boundary.
Unsupported content remains unavailable or retains an earlier compatible version.
New executable behavior requires a supported runtime capability; a content pack
cannot introduce arbitrary JavaScript, Python or other executable plugins.

Keep compatibility changes local to their owners. A new temple texture should
not change physical authority or invalidate every other region.

## 5. Geographic model and source layers

Normalize source geography before constructing geometry. Preserve source feature
IDs, acquisition revision, license, attribution and the confidence of observations.

Separate imported facts, community corrections, architectural interpretation and
experience additions. An upstream data refresh must not erase an authored temple
or mistake an imagined garden for a verified geographic feature.

Use a global geographic reference for Earth atlas placement, regional metric
frames for compilation, and nearby local coordinates for rendering. State
axis order, units, horizontal reference and vertical datum in each contract.
Joining incompatible elevation references requires a defined conversion.

The [local SDK](../packages/sdk/README.md#local-frames-and-grids) needs no
planetary coordinates. Optional parent frames express relative placement at
one instant, not containment, authority or connectivity. Resolve nearby
points through their closest common frame, not a universal origin. Keep
geographic projection and datum conversion in the Earth kit.

A country may need several metric frames. Do not use one country bounding box as
a streaming unit or assume that all country geometry fits a single projection.
Islands, territories and antimeridian crossings require explicit geometry.

Use the [Earth grid](CITIES.md#grid-operations) for position-based
queries across all regions. Its six face trees have no country or city
level. Geometric adjacency needs no publisher catalog. A sparse selection
can resolve coarser or finer neighbors without implying publication.

Precincts and buildings can cross streaming-cell boundaries. Their semantic
identity remains independent of the grid used to distribute their assets.
Use [cells](CITIES.md#inspect-earth-cells) for declared anchors and
[sectors](CITIES.md#compile-sparse-sectors) for a separate, local candidate
from actual geometry. Keep shared geography and assemblies whole. Sector
members refer to stable slots in one exact selection; the directory binds
the slots to immutable objects. Never mix rows from different selections.

## 6. Compiler and public preview

The intended compiler combines imported geography, deterministic generators and
authored assets into bounded render, physical and semantic content.

Pin input revisions, random seeds and tool versions. Distinguish reproducible
geometry from byte-for-byte reproducibility; qualify both where required rather
than assuming every Blender export will emit identical bytes.

Derive compact support, collision, navigation and visual association from one
consistent authored description. Render detail must not decide whether a wall,
stair or interaction exists.

The public SDK builds, validates and inspects content. The goal is to use
the official hosted application for preview. A contributor will need only the
regional source and pinned public tools to experience an uncommitted build,
without private application source, required sign-in, push or PR. An optional
public inspector supplements that real application experience.

Expose the same operations through SDK, CLI and a thin MCP adapter. The user's
AI, preferably in Histate/aw, can drive scoped app-owned preview controls using
one qualified browser adapter. Own-browser use and an optional paid managed
browser share the contract. The harness owns model credentials and tool policy;
world tools do not introduce a new agent loop. See [preview](PREVIEW.md) and
[SDK/MCP](SDK_MCP.md). Passing a preview is not production release approval.

Begin with the physical capabilities actually implemented and qualified. Full
urban multilevel navigation, bridges, overpasses, lifts and interiors are later
capabilities; an imported building footprint does not provide them automatically.

## 7. Trusted builds and publication

Public PR content is untrusted input, including Blender files, textures and scripts.
Build it in an isolated worker with bounded CPU, memory, time and disk, without
production secrets, private source access or unrestricted host access.

Use an independently selected compiler and exporter. Disable Blender automatic
script execution and run only the intended exporter. This flag supplements
isolation; it is not a security sandbox.

Publication credentials belong to a separate trusted operation. Never run a
contributor-modified workflow or script with those credentials. Validate the exact
accepted source revision and resulting artifact set before selecting a release.

The intended publication transaction is:

1. Resolve the accepted source and pinned dependency/toolchain closure.
2. Compile and validate the affected cells and shared dependencies.
3. Upload immutable objects and verify the complete closure is available.
4. Publish an immutable region catalog referencing that closure.
5. Advance the relevant mutable head with a monotonic sequence and compare-and-set.
6. Compose atlas changes without losing concurrent releases from other regions.

A failed build leaves existing selection unchanged. Duplicate or out-of-order
jobs cannot replace a newer head accidentally. Neighboring changes that depend
on one another publish as one compatible group.

Rollback advances the sequence while selecting a retained older catalog; it does
not rewrite immutable content or lower the sequence. Retain objects required by
current releases, rollback windows, active visits and recoverable saved locations.
Retirement is separate from selecting a new release.

## 8. Delivery and streaming

GitHub stores authorship and source history. Published content is delivered by a
static origin or object store/CDN, with immutable addresses derived from digests.

Target a sparse spatial index with small pages of cell and object references.
Regional publishing boundaries do not dictate grid levels. Resolve coverage
by position, including unnamed places and seams between publishers. Do not
download a planet-sized manifest on entry. Today's Area 1 selections still
require all named parts of the selected city.

Stage compact playable content first and detail within explicit resource budgets.
Measure encoded size, decoded memory, GPU residency and temporary overlap during
replacement. Distance detail changes do not alter physical facts.

Start with app-controlled same-origin content paths so storage, worker routing and
trust remain straightforward. A later cross-origin delivery adapter needs explicit
URL admission, CORS/CSP, credential, caching and offline qualification.

Digests establish byte integrity, not publisher authenticity. Accept mutable heads
only through the configured trusted publication channel. Runtime manifests must
not grant permission to fetch arbitrary URLs or execute embedded content.

Built-in, local draft and published content should meet one consumer contract.
A user-selected bundle uses a distinct local acquisition source; it does not
weaken existing HTTP-origin checks. A [local companion](COURTS.md#watch-one-district)
can supply new court snapshots after explicit pairing and approval.

Preview scope remains separate even when a draft declares the same place as an
official world. Keep selection, saves, onboarding/journal, arrival preferences
and presence isolated. Reuse verified immutable bytes with separate ownership;
draft input never gains publication authority or production multiplayer access.

The [hosting design](HOSTING.md) defines complete Cloudflare-only and self-hosted
runtime targets behind these same contracts. Keep deployment choice separate
from visitor presence capability. R2 conditional updates or native durable/SQL
publication can protect heads without a new general state service. Provider
migration preserves immutable identity and fences the old writer.

## 9. Live physical changes and multiplayer

Publication and activation are different events. Each visitor acquires a complete
compatible closure before selecting it. A cosmetic swap can use a frame boundary;
a physical change also requires coherent terrain, collision, route, interaction
and worker state.

Keep the previous world when staging fails or safe activation is unavailable.
Do not replace occupied support, interrupt practice or reinterpret a saved
position. Stale asynchronous replies must not attach to a newer selection.

Begin with independent destinations and qualified entry points. Continuous travel
between adjacent regions requires matching boundary elevations, paths, portals
and coordinate transforms. Wait at a safe boundary until required content is ready.

Nearby multiplayer participants must agree on compatible physical authority.
Scope presence to local spaces; an unrelated region release must not disrupt
every visitor. Shared physical migration needs its own qualification.

## 10. Atlas, arrivals and visitor choice

The atlas can show all Earth while only a few destinations are enterable. Distinguish
mapped, generated, walkable, published and automatic-arrival eligibility.

Resume an existing visit first, then respect explicit destination preferences.
Use location-based arrival only for qualified catchments and public safe anchors;
fall back to the sanctuary when location or compatible content is unavailable.

Offer an opt-out. Prefer coarse location when adequate, request precise location
only for a justified optional feature, and do not broadcast physical location to
other visitors or use a home address as an automatic spawn point.

An arrival rollout changes future eligible visits. It never moves an active
visitor. Browsing a country on the atlas is not permission to use device location.

Offline play requires a retained complete playable closure. Bundled sanctuary
content supports independent operation; it does not imply a browser that has
never downloaded the application can visit it without a network.

## 11. Assets, rights and implementation order

See [asset authoring](ASSETS.md). New scaffold code and documentation use the
repository license. Imported geography, photographs and artwork retain explicit
source-specific terms; no blanket license grants rights to unreviewed material.

Implement in this order: preserve standalone sanctuary boundaries; introduce
optional destination/contract seams; qualify one Singapore slice; establish a
real authoring/export/preview pipeline; add controlled publication and arrival;
then expand Singapore and begin Indian temple sites. San Francisco is a
local selection, not a public release. A UK pilot remains to be selected.

Automatic publication, public physical updates and location-based arrival are
future implementation milestones. Repository creation enables collaboration;
it does not activate those capabilities.

## References
- [GitHub Actions security](https://docs.github.com/en/actions/reference/security/secure-use)
- [Blender scripting security](https://docs.blender.org/manual/en/3.0/advanced/scripting/security.html)
- [OpenStreetMap copyright and licensing](https://www.openstreetmap.org/copyright)
- [Reference project: an AI-authored hometown](https://quesma.com/blog/i-talked-my-hometown-into-a-3d-game-with-an-old-echo-dot/)
