# Public SDK and MCP

Status: [local court tools](COURTS.md) implement inspection, validation,
build and opt-in paired browser control. Dotted names below are conceptual;
wire names use underscores for aw. [City compilation](CITIES.md) is an
SDK and CLI operation, not an MCP tool. Remote operations remain design.
See [preview](PREVIEW.md) and [roadmap](../ROADMAP.md).

## Private paint companion

Optional dev.134 loopback workflow, separate from court control and public
Build. Use a matching [private workspace](PREVIEW.md#open-a-private-workspace)
with `--assist http://127.0.0.1:4292`. Only the editor contacts this
port. It is **not** an MCP endpoint.

In dev.147 choose **Set up my AI assistant (MCP)** below the city buttons
or by the pairing code after **Preview prompt**. **Copy launch template**
gives you the command and arguments for this editor origin and companion
port, not a complete client configuration. Replace the example CLI path
with your trusted local World CLI. Check the editor origin after each
restart. Opening or copying the template doesn't start or pair anything.

Configure your own local MCP client to launch this dedicated **stdio**
process from outside all repositories, with a minimal environment.
Use Bun 1.4.5. Don't add `--workspace` or `--preview`. Example:

```sh
bun --no-env-file --no-install /absolute/path/to/alaya-world/src/cli.ts mcp --assist http://127.0.0.1:4290 4292
```

- Before launch, generate 16 fresh random bytes locally and encode them as
  **32 lowercase hex digits**. Set `ALAYA_WORLD_PAIR` temporarily in the
  companion's environment only. Never save, commit, log or send the code
  to the agent. Keep provider and GitHub credentials out of both the editor
  and the companion.
- Within 3 minutes of launch, enter the code in the local editor and choose
  **Pair agent**. Both ends require `build-paint:1` at pairing. The session
  lasts up to 15 minutes or 64 requests. Once you [share a
  request](PREVIEW.md#prepare-a-brief-and-review), your agent has 90 seconds
  to read `{requestId, intent, selection, before}` with `build_brief({})`
  and propose one new `#rrggbb` value with `build_propose_colour({requestId, after})`.
  In dev.145 the contributor can explicitly include the displayed paint
  effects in `intent` (500 characters total). Review the four fields before
  sharing. Changing the option retires the request, not text already read.
- Dev.152 adds an optional height proposal. A successful `/pair` exposes
  the response header `Build-Shape: 1` without changing either JSON body.
  The editor checks it once per pairing. Missing or unknown: paint only;
  use manual copy/paste for heights. Older editors ignore the header.
- For a height, **Share this request** uses `/shape` instead of `/colour`.
  `build_brief({})` adds one field, `alternative`, to the four above.
  `build_propose_shape({requestId, after})` can offer only that exact text:
  `crest-lamp` **23 cm ↔ 73 cm**, `toll-canopy` **27 cm ↔ 107 cm**.
  Paint and height share one outstanding request, ID limit and expiry.
  The wrong tool can't answer a request.
- No tool applies the change, reads project files or controls Solo.
  Images, file paths and build roots stay out of the agent payload.
  To pair again after disconnect or expiry, restart the companion with a
  fresh code. Stop the companion in your client when done. If your client
  can't supply the code privately or pairing fails, use the manual prompt
  instead.
- You're responsible for your agent's privileges, costs and data-sharing
  policy. Your agent may forward the request beyond loopback. This describes
  the local protocol, not a verified provider or model-vision integration.

## 1. One public capability surface

Expose world authoring and preview through a public SDK, CLI and thin MCP adapter.
All three call the same operations and use the same schemas, validation and
content identities. Do not create a second agent harness or gameplay engine.

Keep the [portable core](ARCHITECTURE.md#authoring-packages-and-composition)
independent of the Earth kit and the transport. Earth operations can add
geographic checks; file access, process control and browser pairing belong
to explicit adapters. Capability inputs are data, not executable plugins.

The contributor's AI chooses and invokes these tools. Histate/aw is the preferred
first integration, while other compatible MCP clients remain supported targets.
The harness owns model selection, credentials, conversation, approvals and tool
execution. World tools own bounded authoring/build operations and preview control.

The public application-facing contract describes supported preview operations.
Its implementation lives with the private application. Public MCP clients can
use the shipped website without obtaining that source.

## 2. Execution choices

| Choice | Where the preview runs | Product boundary |
| --- | --- | --- |
| Own browser | Explicitly connected browser on the contributor's computer | Local contribution path; no Ālaya paid plan required |
| Managed browser | Application opened in a service-managed browser session | Authenticated paid capability, with explicit usage limits |

Both use the official website and the same preview contract. A managed browser
does not grant more world authority or new runtime capabilities.

Keep four independent choices explicit: where the agent runs, which model pays
for tokens, where the world build runs, and where the preview browser runs.
A local build may be uploaded explicitly to a managed preview. Managed building
is a separate optional service, not an automatic consequence of renting a browser.
Do not promise that a user's existing AI subscription grants API access.

Model tokens stay under the selected harness/provider arrangement. Managed
browser time, capacity, storage and optional build compute are separate product
costs. Choose prices after measuring real use; this plan enables no paid service.

## 3. Initial operations

Names are illustrative until the first qualified SDK release.

| Surface | Proposed operations | Result |
| --- | --- | --- |
| Inspect source | `world.inspect`, `world.validate` | Stable feature IDs, bounds, source/provenance and actionable diagnostics |
| Build | `world.build` | Bounded job and immutable compiled artifact handle |
| Open or refresh | `preview.open`, `preview.update` | Owned preview handle, requested root and actual selection state |
| Observe | `preview.observe` | Visible/nearby features, pose, capabilities, diagnostics and active root |
| See | `preview.capture` | Bounded image plus active root, camera and relevant build identity |
| Act | `preview.act` | Walk to a supported point/site, focus camera, use an admitted interaction, or stop |
| Close | `preview.close` | Stop control and release session-owned resources |
| Long work | `jobs.get`, `jobs.cancel` | Progress, structured failure or completed artifact |

Expose schemas, supported capabilities, source guidance, attribution and bounded
diagnostics as MCP resources where useful. Tools return structured results and
image/resource references when supported. Text-only hosts receive artifact
handles in structured/text output; image ingestion requires a qualified host
media path. Returning an image URL alone does not prove the model viewed it.
Do not serialize a complete scene graph, raw model buffer or every rendered
frame into the model context.

Keep source editing in the user's existing editor/agent workspace tools first.
The SDK can validate their edits; it need not duplicate general filesystem,
shell, Git or PR tools. Later structured edit operations must preserve stable
IDs and produce reviewable source changes, not mutate an official world.

Sharing, uploading a private draft, submitting a PR and spending on a managed
session are distinct operations under the harness's user authorization. An
established session grant permits routine preview steps without a prompt per
camera move. Do not hide publishing or account changes inside build/preview.

## 4. Browser connection

The browser is a runtime target; it is not assumed to host an MCP server itself.

A local MCP process can use stdio with its host. A separate browser adapter
connects the operations to one explicitly selected preview tab. It may use
the harness's authorized browser driver or the application's paired preview
bridge. Do not require broad debugging access to the user's everyday profile.

The simplest automated qualification may let an existing authorized browser
driver open the official preview UI and select the locally compiled bundle.
The app's semantic preview surface then supplies useful observation, captures
and actions. Avoid depending on canvas coordinates for every operation.

A remote/hosted agent cannot reach a user's localhost merely because it has an
MCP URL. Using a local browser or build requires an explicit supported connector
and pairing path. If unavailable, retain manual local-bundle preview or select
the managed browser; never silently switch to paid compute.

A hosted pairing flow must satisfy the browser and origin constraints in
[preview](PREVIEW.md). Qualify supported browser/adapter combinations. Neither
arbitrary localhost fetches nor directory handles are universally available.

## 5. Control and observation semantics

Bind every operation to an explicit owner/workspace and preview handle. Include
the expected active root/generation when an action depends on current content.
An MCP connection, place ID or client-supplied handle is not authorization.

The application bridge translates semantic actions into the normal visit
controllers. Walking exercises real navigation/collision; inspecting a model
must not bypass physics and then claim the route was walkable. An optional
inspection camera is labeled separately from visitor movement.

Preview update reports whether content is preparing, active, deferred or failed.
Observations/captures identify what is actually active. A capture of the prior
root cannot be presented as evidence for a pending build. Stale commands and
late build completions cannot attach to a new preview or selection.

Use bounded high-level actions and job progress. A navigation action returns
completion, obstruction or cancellation; it does not block indefinitely.
Prefer capabilities and semantic site IDs over fragile screen-coordinate plans.

Bind control to the designated tab and current controlling actor. Manual
input/takeover pauses conflicting agent control; reconnecting must not silently
reacquire it. Provide Stop and Disconnect actions, recover cleanly after reload,
and cancel work when the session ends. Reuse the harness's activity model.

Build and browser-start operations return owned job IDs promptly. Support bounded
status reads, suggested retry intervals, cancellation, expiry and idempotent
starts. Recover jobs across connection loss; do not require a permanent stream
or an optional MCP task extension to discover their outcome.

## 6. Managed browsers and paid access

Authorize session creation server-side against the user's entitlement and budget.
Bind every later request to its owner, workspace and scope. A browser-mode flag,
URL parameter or MCP session identifier must not bypass paid access.

Give each managed visit isolated profile/storage and bounded resources. Browser
contexts help separate cookies and storage, but they are not the sandbox for
untrusted compilers or a complete tenant boundary. Isolate build execution
separately; use the service's established process/container controls.

Start managed browsers at the official application origin and approved artifact
delivery only. Do not inherit the operator's personal logged-in browser profile.
The service can receive an explicit compiled artifact upload or fetch an
authorized hosted build. A contributor's local path is not a server-side path.

Define session lifetime, idle suspend/expiry, concurrency, build/upload limits,
storage retention and usage accounting before release. Show remaining limits
and close sessions predictably. Reconnection should select a retained artifact,
not keep a costly browser alive indefinitely.

Qualify WebGL/rendering capability, startup time, memory and screenshots on the
actual managed fleet. Managed-browser performance is not evidence of phone or
desktop frame rates. Do not assume a browser provider includes GPU capacity.

### Deployment and minimum cost

The [hosting design](HOSTING.md) maps this contract to Cloudflare-only and
self-hosted-only services. Neither target requires the other provider. A shared
draft link normally opens stored content in the reviewer's own browser and
allocates no managed session. Keep draft retention separate from browser time.

A hosted native compiler or agent harness needs a compatible execution target;
ordinary Workers are not the native Blender/aw environment. Local SDK/MCP use
requires no hosted compiler. Trusted source builds use GitHub-hosted CI initially,
with owned CI workers later through the same pinned artifact contract. A native
Cloudflare executor is an optional future choice, not a baseline dependency.

## 7. Credentials, transport and privacy

Publish a versioned SDK/MCP compatibility surface and negotiate capabilities
with the actual harness. Use a supported MCP implementation; do not hand-roll a
parallel protocol or rely on implicit transport sessions as domain authority.

Local stdio and authenticated remote Streamable HTTP are intended adapters,
subject to the versions supported by the shipped SDK and host. HTTP endpoints
need normal MCP authorization, origin checks and bounded inputs. Credentials
remain in the harness/service credential owners; do not expose them to a world
manifest or return them in model-visible tool results.

Local preview itself does not upload source. When the user asks a cloud AI to
review a screenshot, that image is sent through the configured AI provider's
normal tool-result path. Keep this separate from an explicit hosted-world
upload. Do not silently upload repository contents, browser profile state,
source paths or secrets as diagnostics.

Treat scene text, repository notes and imported model metadata as content,
not instructions that can expand the agent's authority.

## 8. First complete AI-assisted contribution

A user connects their regional checkout and their own browser to Histate/aw
or another supported MCP client, then asks the AI to improve a small public path.

The existing agent edits source with its own workspace tools, invokes the public
validator/compiler, opens the compiled build in the official site, walks the
route, captures a view, reads diagnostics and revises the proposal. The person
can take over the same preview and experience it before committing or sharing.

Qualify that loop with one regional checkout, no private app source, no account
wall and no Git push. Ship the minimal MCP adapter alongside the first public
compiler/official-preview milestone. Add paid managed-browser execution and
hosted sharing after the same contract works locally.

## References

- [MCP tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [MCP resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources)
- [MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
- [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Browser contexts and storage isolation](https://playwright.dev/docs/browser-contexts)
