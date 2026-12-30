# The Alaya Project - the live open world

**[Explore Ālaya](https://alaya.town/explore) · [Build a place](https://alaya.town/build) · [Propose a change](https://github.com/abird-ai/alaya-world/issues/new) · [Contribute](CONTRIBUTING.md)**

Ālaya is a shared 3D world of real places. We want everyone who knows a
place to be able to help build it, in the open. You might know where a
staircase lands, how the light falls through a station roof, or which
path cyclists take along the shore. All three are useful contributions.

**Ālaya World** is where we develop the tools and agree on how to describe
that world. The [live world](https://alaya.town/explore) is a reviewed
selection. A proposed change, a merged source file and a place you can
visit are three different things.

## Build a place together

- **Know the neighbourhood?** [Open an issue](https://github.com/abird-ai/alaya-world/issues/new)
  with a link to the spot, what you see today and what should change.
  Separate observations from estimates. You don't need a 3D model or code.
- **Want to try building without a repository?** In the private workspace,
  [create a world](docs/PREVIEW.md#create-a-world), walk to the Orchard
  Court seat, repaint the paving and save your editable `court.json`.
- **Have regional source?** [Build it locally](docs/PREVIEW.md#open-a-regional-folder).
  In the [private workspace](docs/PREVIEW.md#open-a-private-workspace),
  repaint Singapore's Promontory benches, change the light band on
  Marina Barrage lamps or raise the Golden Gate toll canopy's crown.
  The optional three-city edition also lets you tint Lake Zürich. Compare
  edits in the same Solo visit, then review the diff and save a
  [Git patch](docs/PREVIEW.md#save-a-source-patch). You can also ask
  [your own local agent](docs/SDK_MCP.md#private-paint-companion) to suggest
  a colour. You decide whether to apply it.
- **Make 3D art?** Start with one editable element: a shopfront, a
  staircase or a tree. Include the source, relative textures, dimensions,
  credits and a licence that lets others share and improve it. See the
  [asset guide](docs/ASSETS.md) before adding binaries.
- **Write code?** Try [a ramp](packages/sdk/tests/deck.test.ts) or
  [a canopy](packages/sdk/src/canopy.ts). Change the shape, then check
  how it meets the ground. Send reusable geometry, tools and documentation
  here. Local designs belong with the [region](#repositories).

[Describe your change](CONTRIBUTING.md#an-authoring-contribution) and what
you checked. If a regional repository isn't public, start with an issue
here. Don't post private interiors, personal information or references
you don't have permission to share.

## Open 3D, from source to street

Our goal is for **every 3D element we contribute to the world** to have
editable source, clear authorship and open terms for reuse and adaptation.
A bridge, for example, should come with the shapes of its spans and steps,
the materials and the landings, so the next person can fix the approach
or build another bridge.

- **Open today:** the [geometry SDK](packages/sdk/README.md), compilers,
  formats, tests and guides in this repository. The [MIT licence](LICENSE)
  covers the original software, documentation and metadata here.
- **Not all public yet:** regional sources and the full collection of
  models and textures. Each asset and dataset needs its own
  [licence and provenance](docs/LICENSING.md). The MIT licence doesn't
  cover third-party geography, the application, Sanctuary art or branding.

## What you can run today

Build the [local tools](#available-validation) without a regional checkout.
With regional source, compile [city selections and sectors](docs/CITIES.md)
or inspect [court layouts](docs/COURTS.md). A matching local Solo app
supports [paired browser control](docs/COURTS.md#connect-your-own-browser)
and [watching one district](docs/COURTS.md#watch-one-district).

[Public Build](https://alaya.town/build) compiles local files offline after
loading. Check the version in the footer. The [portable dev.166 editor](docs/PREVIEW.md#open-a-regional-folder)
also lets you edit in the page, undo changes and download edited source
or a [Git patch](docs/PREVIEW.md#save-a-source-patch).
Use a [separate Solo viewer](docs/PREVIEW.md#walk-a-city-edit) to walk a
supported city draft. The private loopback workspace and the
[first-party editor build](docs/PREVIEW.md#build-a-first-party-workspace)
embed Solo, open public GitHub forks, [branches](docs/PREVIEW.md#open-a-public-branch)
and [pull requests](docs/PREVIEW.md#open-a-public-pull-request) at a pinned
commit and offer explicit per-file saves to a local folder.
[Select a detail on the walk](docs/PREVIEW.md#start-a-change-from-the-walk)
and open its project without restarting. You can also
[compare a proposed layout](docs/PREVIEW.md#compare-a-proposed-layout)
without recreating the edit, or
[review a pasted AI reply and draft a PR description](docs/PREVIEW.md#prepare-a-brief-and-review).
It doesn't contact an AI or submit a PR.

For the Singapore Promontory study, [download the dev.122 kit](docs/PREVIEW.md#promontory-guest-preview)
and open an uncommitted walk in your browser. You need access to the
regional source, not the private app. The [guest renderer](https://alaya-guest.pvl.workers.dev/sanctuary?solo=1&guest=1)
does not upload your walk. Other hosted workflows remain on the [roadmap](ROADMAP.md).

## Source map

- [Package API](src/index.ts) and [CLI](src/cli.ts) are the entry points.
  [Workspace](src/workspace.ts) resolves bounded local inputs; the
  [compiler](src/compiler.ts) checks registration for both authoring paths.
- [City](src/city/compile.ts) binds [layout](src/city/layout.ts), places,
  art and journeys. Follow a feature into its folder, e.g.
  [airport](src/city/airport/) or [marina](src/city/marina/).
  [Court](src/court/) compiles independent walks.
- [Earth](src/earth/) owns coordinates, [sectors](src/sectors/) pack and
  query objects, and [preview](src/preview/) hosts the browser and MCP
  adapters. Keep portable geometry in the [SDK](packages/sdk/README.md)
  and individual designs in the region.

## Repositories

The [registry](atlas/sources.json) uses one repository per country, rooted
at `.` on `main`. Use the lowercase country code for `earth/<cc>` and
`alaya-world-<cc>`. The United Kingdom keeps `alaya-world-uk` for `GB`
(`earth/gb`). These are source locations, not a list of live destinations.
Some repositories require access; proposed names may not exist yet.

| Source | Region | Status |
| --- | --- | --- |
| [alaya-world-sg](https://github.com/abird-ai/alaya-world-sg) | Singapore | Local city selection and two walks |
| [alaya-world-in](https://github.com/abird-ai/alaya-world-in) | India | Local city studies, including Chandigarh |
| [alaya-world-uk](https://github.com/abird-ai/alaya-world-uk) | United Kingdom | London, Oxford and Edinburgh studies |
| [alaya-world-us](https://github.com/abird-ai/alaya-world-us) | United States | Local San Francisco selection |
| [alaya-world-ch](https://github.com/abird-ai/alaya-world-ch) | Switzerland | Local Zürich study |
| [alaya-world-kr](https://github.com/abird-ai/alaya-world-kr) | South Korea | Seoul and Jeju studies |
| [alaya-world-cn](https://github.com/abird-ai/alaya-world-cn) | China | Guangzhou study |
| [alaya-world-au](https://github.com/abird-ai/alaya-world-au) | Australia | Private seed |
| [alaya-world-jp](https://github.com/abird-ai/alaya-world-jp) | Japan | Tokyo and Osaka studies |
| [alaya-world-ie](https://github.com/abird-ai/alaya-world-ie) | Ireland | Dublin study |
| [alaya-world-de](https://github.com/abird-ai/alaya-world-de) | Germany | Berlin study |
| [alaya-world-nl](https://github.com/abird-ai/alaya-world-nl) | Netherlands | Private seed |
| [alaya-world-es](https://github.com/abird-ai/alaya-world-es) | Spain | Barcelona study, local source only |

## Start here

- [Architecture](docs/ARCHITECTURE.md)
- [Roadmap](ROADMAP.md)
- [Source metadata](docs/SOURCE_FORMAT.md)
- [Asset authoring](docs/ASSETS.md)
- [City selections](docs/CITIES.md) and [local previews](docs/COURTS.md)
- [District studies](docs/STUDIO.md) and [offline extraction](docs/EXTRACTION.md)
- [Contributor preview](docs/PREVIEW.md)
- [Public SDK and MCP](docs/SDK_MCP.md)
- [Hosting and cost](docs/HOSTING.md)
- [License boundaries](docs/LICENSING.md)
- [Contributing](CONTRIBUTING.md)

## Available validation

With Bun 1.4.5:

```sh
bun install --frozen-lockfile --ignore-scripts
bun run check
bun test
bun run build
# Optional: check one or more local regional source directories.
bun tools/check.ts ../alaya-world-sg ../alaya-world-in ../alaya-world-uk ../alaya-world-us ../alaya-world-ch
```

The central checkout works without a regional checkout. Build produces
`dist/alaya-world.js`, a self-contained Bun command for one regional
workspace. Metadata checks do not import datasets or activate worlds.

## Design direction

World source → isolated build → visual and walkability review → publication
of versioned packs. Stable place IDs and coordinate frames let a place
survive a repository move. See [review and publication](CONTRIBUTING.md#review-and-publication)
and the [architecture](docs/ARCHITECTURE.md) for the boundaries.
