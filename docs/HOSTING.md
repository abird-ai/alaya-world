# Hosting, portability and cost

Status: design. The source seed does not deploy a runtime, publisher, managed
browser or build service.

## Two complete deployment targets

The service should support Cloudflare-only and self-hosted-only deployment.
Both implement the same application/content/preview contracts. Neither should
require a permanently running service in the other environment.

Keep deployment choice separate from visitor mode: a Solo visit and a
presence-enabled visit can each run on either deployment. One deployment is
the active publication authority; this design does not require two writable
copies of the world.

The public SDK/MCP surface is the same. Contributor repositories contain stable
world identities, source and content references rather than provider endpoints,
credentials or filesystem paths.

## The inexpensive default

Ordinary visitors render the world on their own devices. A contributor uses
their own AI, local public tools and browser to experience uncommitted content.
That flow allocates no managed world-build worker or remote browser.

A shared preview is stored compiled content plus access metadata. Reviewers
normally open it in their own browsers. A preview link must not allocate a paid
browser simply because someone visits it. A browser can close while its draft
artifact remains available for review.

Managed browsers and managed builds are explicit optional services. Keep their
compute accounting separate from the contributor's model-token account.

## Responsibility mapping

| Responsibility | Cloudflare target | Self-hosted target |
| --- | --- | --- |
| Application and bundled content | Static Assets with asset-first routing | Same release under HTTPS/static serving |
| Independently published world objects | R2 behind admitted same-origin routes | Durable immutable object directory |
| Publication heads | Protected atomic conditional updates | Durable locked publication or SQL transaction |
| Optional presence | Worker plus SQLite Durable Objects | Native relay plus SQLite |
| Draft/account/quota records | Reuse a transactional owner; add SQL storage only when needed | SQLite initially |
| Hosted MCP API | Thin Worker-compatible adapter | Thin native adapter |
| Optional managed browser | Qualified Browser Run Chromium session | Qualified isolated browser job |
| Trusted source builds | GitHub-hosted CI initially; owned CI workers later | Same independent CI contract |

The initial service does not need a database merely to serve world files or
remember a visitor's local position. Add accounts, draft permissions and
transactional quota records when the corresponding product feature exists.

R2 supports atomic conditional object writes, which can protect publication
heads without adding another service. Self-hosted object delivery can begin
with files; an S3-compatible storage service is optional when a concrete need
justifies it.

## Serving world data efficiently

- Use immutable content addresses and reusable model/material objects.
- Keep small mutable heads separately revalidated.
- Stream only the relevant atlas, region and nearby cells.
- Group data into bounded useful objects, preserving progressive loading.
- Retain complete playable content and reuse the existing browser cache.
- Refresh relevant publication state through activity-aware discovery.
- Keep local movement and rendering independent of server database activity.
- Expire unused drafts/captures while preserving shared official/retained objects.

Static Assets can serve application files without dynamic Worker invocations.
An R2-backed same-origin route still has request and storage-operation costs.
Do not interpret edge caching or free egress as unlimited free dynamic execution.

The first delivery path preserves the application's same-origin verification.
A provider change occurs behind that path. A separate object origin requires
its own explicit browser policy and reader qualification.

A global atlas can use a lightweight overview with progressive regional detail.
Range-indexed map archives need a qualified range-capable serving path; current
Static Assets responses are not a transparent HTTP Range origin.

## Builds and the meaning of Cloudflare-only

Runtime hosting and source compilation are separate choices. GitHub-hosted CI
is the initial build executor; owned CI workers follow later. Both use the same
pinned build entrypoint and compiled artifact contract. A CI migration does not
change world identities or require a runtime hosting migration.

Neither runtime deployment needs a Cloudflare-hosted compiler. If a managed
native build entirely inside Cloudflare is later useful, qualify a Linux
container execution path separately. Ordinary Workers are not the native Blender
runtime. Isolate builds and keep publisher credentials with their own owner.

The trusted publisher still qualifies the exact merged revision. Do not promote
an arbitrary contributor binary merely to save a trusted build.

Hosting an agent harness is another execution choice. The world MCP endpoint
does not require a hosted agent loop: contributors may bring their own AI.
A managed harness must fit its selected execution platform and keep credentials
with their existing owner.

## Managed browser limits

Reserve a bounded owned session before allocation; enforce entitlement, duration,
idle expiry, concurrency and capture limits. End the provider session when done.
Disconnecting the controlling client is not necessarily session termination.

Use the same app preview controls on both targets. Provide takeover and stop.
Keep a stored draft independent of browser lifetime. Never silently fall back
to paid execution or to the other provider.

Qualify actual WebGL rendering, captures, input, memory and human interaction.
Cloudflare's Kitesurf engine does not support WebGL, and DOM session recording
does not capture the world canvas. The appropriate Chromium path still needs
application qualification.

## Changing deployment target

Pre-copy immutable content, fence old writers and drain or cancel admitted
jobs. Then take the final consistent retained-root/state snapshot, synchronize
any newly referenced objects and verify its complete closure before activating
the transferred heads and new writer. The first copy alone is insufficient:
a publication during it can add dependencies.

Preserve world IDs, content roots, publication sequences and browser-origin
identity when switching the canonical serving route. Keep the old deployment
read-only for a bounded transition period.

Moving DNS alone does not stop old publishers or queued jobs. After new writes,
rollback needs current state; do not revive an earlier database snapshot as a
second authority.

Each target should be qualified with the other provider unavailable. Self-hosted
deployment needs independent ingress/authentication and does not require a
Cloudflare proxy, Tunnel, bucket or managed browser.

See [architecture](ARCHITECTURE.md), [preview](PREVIEW.md) and
[SDK/MCP](SDK_MCP.md) for the shared contracts.

## Provider references

- [Static Assets billing and range behavior](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)
- [R2 conditional-write guarantees](https://developers.cloudflare.com/r2/reference/consistency/)
- [Linux execution on Cloudflare](https://developers.cloudflare.com/sandbox/)
- [Browser Run pricing](https://developers.cloudflare.com/browser-run/pricing/)
- [Browser session lifecycle](https://developers.cloudflare.com/browser-run/limits/)
- [Kitesurf](https://developers.cloudflare.com/browser-run/kitesurf/)
- [Session recording](https://developers.cloudflare.com/browser-run/features/session-recording/)
