# Ālaya World

The public authoring home for a collaboratively built world of real places.
Start with Singapore, then Indian temple sites and towns; United Kingdom and
United States repositories are seeded for later community development.

**Status: planning and source-metadata scaffold.** There is no published SDK,
world compiler, playable preview, geographic import, live catalog or automatic
publication service yet.

## What belongs here

- The source registry connecting independent regional repositories.
- Shared authoring contracts, tools and reusable assets as they are qualified.
- Contribution guidance, provenance policy and the public implementation plan.

The Ālaya application retains its built-in fictional sanctuary. It builds and
runs independently. It will consume published compiled world packs; it never
needs to clone this repository or a country repository to start.

## Repositories

| Source | Region | Status |
| --- | --- | --- |
| [alaya-world-sg](https://github.com/abird-ai/alaya-world-sg) | Singapore | Planned; first implementation |
| [alaya-world-in](https://github.com/abird-ai/alaya-world-in) | India | Planned; temple sites follow Singapore |
| [alaya-world-uk](https://github.com/abird-ai/alaya-world-uk) | United Kingdom | Seed only; first pilot unselected |
| [alaya-world-us](https://github.com/abird-ai/alaya-world-us) | United States | Seed only; first pilot unselected |

The registry is an authoring index. It grants no runtime trust, published
coverage, or automatic-arrival eligibility. Repository URLs identify intended
remotes; check the repository service for their actual provisioning state.

## Start here

- [Architecture](docs/ARCHITECTURE.md)
- [Roadmap](ROADMAP.md)
- [Source metadata](docs/SOURCE_FORMAT.md)
- [Asset authoring](docs/ASSETS.md)
- [License boundaries](docs/LICENSING.md)
- [Contributing](CONTRIBUTING.md)

## Available validation

With Bun 1.4.5 or later:

```sh
bun run check
bun test
# Optional: check one or more local regional source directories.
bun tools/check.ts ../alaya-world-sg ../alaya-world-in ../alaya-world-uk ../alaya-world-us
```

These commands validate the seed registry, regional metadata and candidate
source records. They do not compile models, download datasets or activate
worlds. The central checkout works without any regional checkout. Regional
authors can edit source metadata independently; the distributed SDK and
single-region compiler/preview workflow are subsequent milestones.

## Design direction

World source → isolated compilation and review → trusted publication →
immutable packs → optional streaming into Ālaya.

Place IDs and geographic frames survive repository moves. Source revisions,
physical roots, publication sequences and visit generations have distinct
roles. Contributor AI runs on the contributor's own tools and account.

New code and documentation are MIT licensed. Models, photographs and imported
geography require explicit per-source licenses; none are included in this seed.
