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

## Preview before a PR

The planned workflow lets you build uncommitted local source and open the result
in the official hosted application using only this public tooling and your
regional checkout. You do not need private application source, an account, a
commit or a push to experience a local build.

The SDK/CLI/MCP surface will let your AI use the same build and preview controls,
preferably through Histate/aw or another supported MCP host. Use your own browser
for the local path; a managed browser is an optional paid capability. Account
creation becomes useful for hosted drafts, sharing and contribution identity.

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
