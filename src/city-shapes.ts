import {z} from 'zod';

export const color = z.string().regex(/^#[a-fA-F0-9]{6}$/).transform(s => Number.parseInt(s.slice(1), 16));
export const way = z.int().positive().max(0xffffffff);
export const ways = z.array(way).min(1).max(512);
export const group = z.string().max(48).regex(/^[a-z][a-zA-Z]+$/);
export const coordinate = z.number().min(-40000).max(40000);
export const point = z.strictObject({x: coordinate, z: coordinate});
export const angle = z.number().min(-Math.PI).max(Math.PI);
export const pose = z.strictObject({center: point, angle});
export const size = z.number().positive().max(500);
export const visibility = z.number().positive().max(5000);
export const fade = z.strictObject({full: visibility, end: visibility})
  .refine(v => v.full < v.end, 'Invalid sight distance');
export const index = z.int().min(0).max(4095);
export const foot = point.extend({count: z.int().min(3).max(4096)});
export const label = z.string().regex(/^[^\x00-\x1f\x7f]{1,48}$/);
export const eastWest = z.strictObject({west: coordinate, east: coordinate}).refine(a => a.west < a.east);
export const northSouth = z.strictObject({north: coordinate, south: coordinate}).refine(a => a.north < a.south);
export const axis = point.refine(p => Math.abs(Math.hypot(p.x,p.z)-1) < .001, 'Expected unit axis');
export const vicinity = z.strictObject({center: point, radius: size});
export const bounds = z.strictObject({west: coordinate, north: coordinate, east: coordinate, south: coordinate})
  .refine(b => b.west < b.east && b.north < b.south, 'Empty bounds');
export const planting = bounds.safeExtend({
  step: z.int().min(5).max(100), inset: z.number().min(0), jitter: size,
}).refine(b => b.inset+b.jitter <= b.step &&
  Math.ceil((b.east-b.west)/b.step)*Math.ceil((b.south-b.north)/b.step) <= 40000, 'Invalid planting grid');
export const outline = z.array(point).min(3).max(256);
export const clearings = z.array(vicinity.extend({end: point.optional()})).max(32);
export const anchored = z.strictObject({foot, center: point});
export function validSegment(a: z.infer<typeof point>, b: z.infer<typeof point>) {
  const length = Math.hypot(a.x-b.x,a.z-b.z);
  return length >= 1 && length <= 200;
}
export const segment = z.strictObject({start: point, end: point})
  .refine(({start,end}) => validSegment(start,end), 'Invalid segment');
export const rectangle = foot.extend({count: z.literal(4)});
