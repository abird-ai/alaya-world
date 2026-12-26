# Ālaya World

The public authoring home for a collaboratively built world of real places.
**Status: local authoring.** The SDK and CLI compile [city selections](docs/CITIES.md)
for Singapore and San Francisco, including an offline
[sparse sector candidate](docs/CITIES.md#compile-sparse-sectors).
The [court tools](docs/COURTS.md) support
original layouts and two Singapore walks. A matching local Solo app supports
[paired browser control](docs/COURTS.md#connect-your-own-browser) and
[watching one district](docs/COURTS.md#watch-one-district).
No SDK release, hosted contributor preview or automatic arrival.

## What belongs here

- The source registry connecting independent regional repositories.
- Shared authoring contracts, tools and reusable assets as they are qualified.
- Contribution guidance, provenance policy and the public implementation plan.

The Ālaya application retains its built-in fictional sanctuary. It builds and
runs independently. It will consume published compiled world packs; it never
needs to clone this repository or a country repository to start.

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
(`earth/gb`). No compatibility aliases.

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

URLs identify intended remotes. Registration does not provision repositories,
import data, publish coverage, activate cities or authorize arrivals.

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

World source → isolated compilation and review → trusted publication →
immutable packs → optional streaming into Ālaya.

The plan calls for GitHub-hosted CI first. Owned CI workers can
follow through the same pinned build entrypoint and artifact contract, independently
of whether the runtime is deployed on Cloudflare or self-hosted.

A contributor will need only a regional checkout and the pinned public tools.
They will be able to try uncommitted builds in the hosted application before
commit/push/PR, without private app source or required sign-in. The SDK, CLI and
MCP adapter share authoring/build/preview operations. Their own AI can drive the
website in their own browser. A paid managed browser is a proposed option.
Histate/aw is the preferred harness integration; no separate agent loop is needed.
Cloudflare-only and self-hosted deployments should implement the same contracts.
Ordinary visits and shared drafts render on the visitor's device; managed
browsers and native builds are explicitly selected optional compute.

Place IDs and geographic frames survive repository moves. Source revisions,
physical roots, publication sequences and visit generations have distinct
roles. Contributor AI runs on the contributor's own tools and account.

New code and documentation are MIT licensed. Models, photographs and imported
geography require explicit per-source licenses; none are included in this seed.
