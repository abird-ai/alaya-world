# City selections · schema 1

`alaya-world --workspace <region> city <district>` writes a JSON selection
to stdout. In the SDK checkout use `bun src/cli.ts` in place of
`alaya-world`. The SDK equivalent is `workspace(root).city(district)`.
No application checkout, network, regional scripts or account required.

- Edit `districts/<district>/city.json` and `places.json` (64 KiB each).
  See [the reader](../src/city.ts) for the supported fields.
- The city owns the WGS84 window, local grid, traffic side, speed units,
  reviewed pack sizes and digests, artwork parameters and map display order.
  Pack roles name data, not arbitrary paths. Keep the source notice with
  each database. A changed street selection requires fresh physical review.
- Each place has a stable ID, display name, relative address and one
  entrance: a view and bearing, named road, compiled walk key or reference
  to a direct start. Only the city has the empty relative address.
  Atlas centres are not starts. Bearings are degrees clockwise from north;
  camera pitch is radians, lift and distance are metres.
- Use a local place ID for an area or guide reference. Use aliases for
  durable old links. Labels and camera presets are data, not scripts.
- Compare the resulting snapshot before selection. Check referenced packs,
  locators, ground, visuals and rights separately. Successful compilation
  does not grant a runtime capability, a Live room, or publication.
