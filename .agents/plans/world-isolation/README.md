# Independent world authoring — SDK and Earth kit

Owner: Ālaya maintainers · [OW10 work](TODO.md) · [Roadmap](../../../ROADMAP.md)

A contributor should be able to add a district with existing capabilities
using regional source, explicit approved inputs and a pinned tool. Neither
a central code change nor a client rebuild should be necessary. Registering
a source, reviewing a physical revision and publishing remain separate.

## Lines of responsibility

- [SDK](../../../packages/sdk/README.md): world-neutral typed references,
  units, transforms, bounded operations, validation, diagnostics and
  deterministic compilation. Build independently. No cities, geography,
  renderer, filesystem, remote service or Earth dependency in the core.
- [Earth kit](../../../docs/ARCHITECTURE.md#authoring-packages-and-composition):
  geographic frames, source conventions, map and survey bindings, shared
  geographic recipes, attribution, atlas, assembly and CLI. Depends on the
  SDK, never the reverse. Keep one SDK owner here, not a new repository.
- Regional sources own individual places, designs, source selections,
  corrections, locally reusable families, finishes, courses and journeys.
  A city-specific validator here is not yet portable just because the
  renderer no longer contains that parameter.
- Consumers own optimized behavior, resource management, acceptance and
  session policy. They load a validated selection, never contributor code.

## The compiler boundary

Use the existing [city compiler](../../../docs/CITIES.md). Resolve named,
local instances and finite repetition before delivery. Choose an asset for
one-off detail, a recipe for a reusable arrangement, a portable operation
only when behavior needs runtime evaluation. Extend measured contracts,
not a universal scripting language. Keep CLI and preview adapters thin.

For the first landmark, compile authored roof courses, floors, fixtures,
planting and motion inputs. Emit the compact physical base, connectors,
interaction anchors and visual dependencies under the same stable assembly.
Do not infer contact from a visual mesh, map tag or LOD. Separate a changed
finish from a new physical selection. Reuse the same operations for a
fictional hall in local metres and then a different geographic assembly.

Bound decoded counts, lengths, coordinates, repetition and work. Reject
missing dependencies, cycles in asset references, conflicting physical
owners and broken joins; allow route loops. Isolate generators and exports.
No code, arbitrary URLs or ambient permissions in a package. Keep source
licences, attribution and review scope with the selection. Retain supported
readers until replacement and rollback are qualified.
