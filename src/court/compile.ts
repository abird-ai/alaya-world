import {z} from 'zod';
import {compilerVersion, CourtError, registered, slug} from '../compiler.ts';

const metre = z.number().min(-32).max(32).multipleOf(1 / 16);
const point = z.strictObject({x: metre, z: metre});
const rect = z.tuple([metre, metre, metre, metre]);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const screen = z.strictObject({
  id: slug, rect, height: metre.min(1).max(8), color,
  repeat: z.strictObject({count: z.int().min(2).max(24), step: point}).optional(),
});
export const courtLayout = z.strictObject({
  schema: z.literal(1), kind: z.literal('court-layout'),
  region: z.string().max(80), destination: slug,
  frame: z.strictObject({id: slug, kind: z.literal('local'), axes: z.literal('east-up-south'), units: z.literal('metres')}),
  provenance: z.strictObject({
    origin: z.literal('original'), representation: z.literal('fictional'),
    license: z.literal('MIT'), credit: z.string().regex(/^[A-Za-z0-9][a-zA-Z0-9 .-]{0,79}$/),
  }),
  bounds: rect, seam: metre, level: metre, paving: z.tuple([color, color]),
  arrival: point, seat: z.strictObject({id: slug, point}),
  screens: z.array(screen).max(48),
});
export type CourtLayout = z.infer<typeof courtLayout>;
type Rect = CourtLayout['bounds'];
type Wall = {rect: Rect; height: number; color: number};
const rgb = (hex: string) => Number.parseInt(hex.slice(1), 16);
export const digest = (value: string | Uint8Array) => new Bun.CryptoHasher('sha256').update(value).digest('hex');

function requireLayout(ok: boolean, message: string) {
  if (!ok) throw new CourtError(message);
}

// Compile a deliberately smaller authoring language than the wire format.
// Reserve a clear rectangle between the two anchors instead of implementing
// another path solver. The application still independently admits the file.
export function compileCourt(metadata: unknown, source: unknown) {
  return pack(drawCourt(metadata, source));
}

export function drawCourt(metadata: unknown, source: unknown) {
  const region = registered(metadata);
  const result = courtLayout.safeParse(source);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new CourtError('court.json: ' + (issue.path.join('.') || 'layout') + ' — ' + issue.code);
  }
  const layout = result.data;
  const {destination, frame, bounds, seam, level, arrival, seat, provenance} = layout;
  requireLayout(layout.region === region.id && destination.startsWith(region.countryCode.toLowerCase() + '-'),
    'Use the registered region and prefix the destination with its lower-case country code');
  const [west, east, north, south] = bounds;
  const gap = 0.375;
  const lane = [arrival.x - gap, seat.point.x + gap,
    Math.min(arrival.z, seat.point.z) - gap, Math.max(arrival.z, seat.point.z) + gap];
  requireLayout(west < seam && seam < east && north < south, 'bounds: seam must divide a positive rectangle');
  requireLayout(arrival.x < seam && seat.point.x >= seam + gap && lane[0] >= west && lane[1] <= east &&
    lane[2] >= north && lane[3] <= south, 'Place arrival west and seat east of the seam with 0.375 m edge clearance');

  const tile = (x0: number, x1: number, tint: string) => ({
    rect: [x0, x1, north, south], color: rgb(tint), walls: [] as Wall[],
  });
  const tiles = [tile(west, seam, layout.paving[0]), tile(seam, east, layout.paving[1])];
  const ids = new Set([seat.id]);
  const features = [];
  for (const item of layout.screens) {
    const {id, repeat, height} = item;
    requireLayout(!ids.has(id), 'Duplicate feature ID: ' + id);
    ids.add(id);
    const count = repeat?.count ?? 1;
    const {x, z} = repeat?.step ?? {x: 0, z: 0};
    requireLayout(!repeat || x !== 0 || z !== 0, id + ': repetition needs an offset');
    const [a, b, c, d] = item.rect;
    requireLayout(a < b && c < d, id + ': expected [west, east, north, south]');
    for (let i = 0; i < count; i++) {
      const l = a + i*x, r = b + i*x, n = c + i*z, s = d + i*z;
      requireLayout(l >= west && r <= east && n >= north && s <= south, id + ': outside court bounds');
      requireLayout(r < lane[0] || l > lane[1] || s < lane[2] || n > lane[3], id + ': obstructs the reserved walking lane');
      for (const t of tiles) {
        const left = Math.max(l, t.rect[0]), right = Math.min(r, t.rect[1]);
        if (left >= right) continue;
        requireLayout(t.walls.length < 24, id + ': more than 24 screen parts on one tile');
        t.walls.push({rect: [left, right, n, s], height, color: rgb(item.color)});
      }
    }
    features.push({id, count});
  }
  const body = JSON.stringify({schema: 1, reader: 1, kind: 'outdoor-court', destination, frame, level,
    arrival, site: {id: seat.id, kind: 'meditate', point: seat.point}, tiles});
  return {body, reader: 1, region: region.id, destination, frame: frame.id,
    inspection: {provenance, bounds, seam, level, arrival, seat, features, parts: tiles.map(t => t.walls.length)}};
}

interface Drawing {
  body: string; reader: number; region: string; destination: string; frame: string;
  inspection: object;
}

// Identical wire bytes for Web Crypto (async) and the synchronous Bun SDK.
export function envelope<T extends Drawing>(drawing: T, root: string) {
  const {body, reader, region, destination, frame} = drawing;
  const bytes = new TextEncoder().encode(body).length;
  requireLayout(bytes <= 32768, 'Compiled preview exceeds 32 KiB');
  const summary = {compiler: compilerVersion, reader, region, destination, frame, root, bytes};
  const details: T['inspection'] = drawing.inspection;
  return {summary, inspection: {...summary, ...details},
    payload: body, bundle: 'alaya-court/1 application/json\n' + root + '\n' + body};
}

export function pack<T extends Drawing>(drawing: T) {
  const result = envelope(drawing, digest(drawing.body));
  return {...result, bundle: Buffer.from(result.bundle)};
}
