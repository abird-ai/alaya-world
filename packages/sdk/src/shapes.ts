import {z} from 'zod';

export const color = z.string().regex(/^#[a-fA-F0-9]{6}$/).transform(s => Number.parseInt(s.slice(1), 16));
export const paint = z.union([z.int().min(0).max(0xffffff), z.string().regex(/^[a-z][a-zA-Z0-9]{0,31}$/)]);
export const coordinate = z.number().min(-40000).max(40000);
export const point = z.strictObject({x: coordinate, z: coordinate});
export const angle = z.number().min(-Math.PI).max(Math.PI);
export const pose = z.strictObject({center: point, angle});
export const size = z.number().positive().max(500);
export const eastWest = z.strictObject({west: coordinate, east: coordinate}).refine(a => a.west < a.east);
export const northSouth = z.strictObject({north: coordinate, south: coordinate}).refine(a => a.north < a.south);
export const axis = point.refine(p => Math.abs(Math.hypot(p.x,p.z)-1) < .001, 'Expected unit axis');
export const bounds = z.strictObject({west: coordinate, north: coordinate, east: coordinate, south: coordinate})
  .refine(b => b.west < b.east && b.north < b.south, 'Empty bounds');
