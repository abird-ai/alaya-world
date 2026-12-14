# World assets and authoring

Status: initial source policy. No city models, imported geography, production
compiler or published runtime packs are included merely by seeding a repository.

## 1. Keep editable source in Git first

Use ordinary GitHub repositories for modular Blender models, layouts, generators
and manageable original textures. There is no initial requirement for Git LFS,
an external source store or a custom asset service.

One Blender file should represent an independently editable asset or coherent
assembly. Avoid a single file containing an entire city. Reuse architectural
components instead of committing thousands of nearly identical generated models.

Keep placement, geography corrections and composition in readable text where
practical. Binary modeling and declarative composition serve different purposes.

Mark `.blend` files as binary in `.gitattributes`. They cannot be meaningfully
text-merged. Coordinate concurrent edits to the same source model and provide
before/after views or a semantic change summary with the contribution.

## 2. File layout and dependencies

Group a model with its source metadata and relative dependencies. Use stable
logical asset IDs that survive directory and repository moves.

A useful source assembly contains:

- The editable model or generator.
- Original editable textures and material inputs.
- Relative references to shared components.
- A provenance record for each external input.
- Small review views where they help explain the change.

Relative references must resolve from a clean checkout. Avoid absolute paths,
user-specific directories and hidden dependencies on another checkout. Either
include needed textures or declare an explicit, pinned shared asset dependency.

Packing an asset's small dependencies into a Blender file is acceptable when it
simplifies editing. Avoid duplicating large shared texture libraries in every file.

Exclude Blender backup files such as `.blend1`, temporary exports, render caches,
simulation caches and disposable previews. Do not commit credentials or local
application preferences.

## 3. Source versus generated output

Treat optimized GLBs, compressed textures, derived terrain, collision and
navigation packs as build output when they can be produced from retained source.

An original GLB received as the editable source is different from a generated
runtime GLB; record that distinction rather than excluding every file extension.

The compiler will emit bounded runtime content into ignored build output. A
publisher will upload qualified artifacts to immutable delivery storage. Neither
that service nor a public artifact endpoint exists merely because source is in Git.

Do not delete the source once an optimized export exists. Open collaboration
requires that contributors can inspect and improve the original authoring inputs.

## 4. Size and history

Prefer small assets that can be reviewed and updated independently. Review files
above 50 MiB for avoidable packed textures, duplication and unnecessary geometry.

GitHub warns above 50 MiB and blocks regular Git files above 100 MiB. Do not bypass
the limit by disguising a monolithic asset as opaque split chunks.

When an asset actually requires more space, explicitly choose modularization,
Git LFS or source object storage. Preserve a usable contributor workflow and exact
dependency identity. No storage subscription or paid allowance is assumed.

Watch repository history as well as current checkout size. Frequent binary edits
can make history expensive even when individual files remain modest.

## 5. Provenance and licensing

For each imported source, record its original URL or acquisition reference,
author, license, required attribution, date/revision and modifications. Record
exact hashes for external blobs when build reproducibility depends on them.

The repository's license covers its new original scaffold code and documentation.
It does not relicense imported geography, models, photographs, music or artwork.
Each such contribution needs terms compatible with its intended redistribution.

A photograph usable as a reference is not automatically redistributable as a
texture. Keep reference-only inputs out of published assets unless permission
covers that use. No restricted or private source is required to build the open
content.

AI generation does not remove upstream rights or attribution obligations. Record
material input sources and relevant generation information without uploading
private prompts, credentials, personal data or unnecessary chat transcripts.

Avoid promises of exact historical or architectural reconstruction where evidence
is incomplete. Keep observed facts distinct from inferred or artistic details.

## 6. AI-assisted contribution

Contributors can use their own agent, provider account or local model. The world
source format should not depend on one AI vendor.

Provider credentials remain in the contributor's own environment. Never commit
them, include them in a PR, embed them in a Blender file or send them to the
world publisher. Ālaya does not need those credentials to accept a source change.

Submit editable results, provenance, a clear change summary and relevant preview
evidence. A prompt alone is not a reproducible asset or an accepted world change.

## 7. Safe export

Blender files may contain embedded Python or drivers. Treat incoming files and
procedural generators as executable-risk inputs even when the intended output
is only geometry.

Use a pinned trusted exporter with `--disable-autoexec` and run conversion in an
isolated, unprivileged worker without production secrets. Disabling automatic
execution is a useful control, not a substitute for sandboxing.

Bound processing time, memory, disk and output sizes. Validate dependency paths,
image dimensions, external references and resulting geometry before publication.
Permit network input acquisition only through the explicitly approved workflow.

Contributed generators run in the isolated authoring/build stage. Generated
runtime packs contain supported declarative content, not arbitrary scripts.

## 8. Qualification

Review the complete assembly: units, origin, axes, material behavior, visual
quality, contact/support, routes and the required dependency closure.

Separate visual fidelity from factual confidence. A polished inferred building
is not a verified survey. A coarse building can have reliable geographic placement.

Generate lighter render detail from the same physical authority. Stairs, entrances
and walls must remain consistent across visual detail levels. Unsupported urban
multilevel behavior stays unqualified until the runtime supports it.

## References

- [GitHub file and repository guidance](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)
- [Blender scripting security](https://docs.blender.org/manual/en/3.0/advanced/scripting/security.html)
- [OpenStreetMap copyright and licensing](https://www.openstreetmap.org/copyright)
