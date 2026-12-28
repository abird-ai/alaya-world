import {z} from 'zod';

// Math.hypot can differ by one ulp between engines. Serialized chainages
// and axes need the same bytes. Recover the residual of x² + z² - h²
// using split products (Dekker) before the final square-root correction.
function squareError(x: number) {
  const split = x * 134217729; // 2^27 + 1
  const hi = split - (split - x), lo = x - hi;
  return ((hi*hi - x*x) + 2*hi*lo) + lo*lo;
}
export function planarLength(dx: number, dz: number) {
  const x = Math.max(Math.abs(dx), Math.abs(dz)), z = Math.min(Math.abs(dx), Math.abs(dz));
  if (x === 0) return 0;
  if (x < 1e-120 || x > 1e120) return Math.hypot(dx, dz);
  const sum = x*x + z*z, h = Math.sqrt(sum);
  const lost = (x*x - sum) + z*z;
  return h + ((sum - h*h) + lost + squareError(x) + squareError(z) - squareError(h)) / (2*h);
}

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
