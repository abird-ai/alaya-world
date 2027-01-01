# Pátio das Duas Sombras · Courtyard of Two Shadows

On Fio de Névoa, a moon with two suns, neighbours mark the moment one
shadow disappears. [Activities 1 source](living-courtyard.json) · local XZ
metres, origin at the courtyard centre, +X right, +Z down on the plan.
All six footprints fit inside `[-32,32]` on both axes.

- **First signal · Saturdays.** Pingo waves twice at the west lookout. Fiapo
  watches for the reply. Across the gap Risco stretches and Faísca answers
  with two rounds of applause. These are timed cues, not messages.
- **Two shadows · Saturdays in January, April, July and October.** Both pairs reunite.
  The narrow `fio` holds only two, so all four take `faixa`. Fiapo waves to
  a nearby visitor. Pingo and Faísca take turns tracing the shadows overhead.
- **Last light · weekends.** Fiapo and Risco linger to watch the east net.
  On Sunday they come straight here. In steady rain they stop at `abrigo`,
  rest and go home instead. Spot names don't create scenery, seats or paths.

## Replay

From `packages/sdk`, check the data without a host:

```sh
bun --no-env-file --no-install -e '
import {readActivities} from "./src/index.ts";
const data = await Bun.file("examples/living-courtyard.json").json();
console.log(readActivities(data, "fio-de-nevoa-local-v1", "fio-de-nevoa/patio-v1"));'
```

In a compatible host, start a fresh visit with **Saturday 2 January 2027,
18:00 local** on the debug clock. Keep the cast order and one shared claim
map. Step all routines together at 1/60 s on clear ground in dry weather.
Start at `(0,-14)`; from 40 to 50 s walk to `(-4,0)` for Fiapo’s wave.
The courtyard waits for both pairs; Last Light waits for Fiapo and Risco.
These are handoffs of actor IDs, not routes between sites.

Restart with rain from 23 to 30 s to see both pairs take shelter. Rewinding
the hour alone won’t replay a completed day. Keep `sol-alto` seed `2719` and
its separate six players for the same doubles opening. Omit `program` to
leave both nets standing empty.

Original fictional metadata and notes by Ālaya contributors · [MIT](../../../LICENSE).
Gwen’s volleyball study inspired the brief. No imported geography, assets,
real rosters or likenesses. This example is not a published walk.
