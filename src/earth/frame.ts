import {RigidPose} from '../../packages/sdk/src/rigid.ts';

export type Point = {x: number; z: number};
export interface Geographic {readonly lat: number; readonly lon: number}
export const radians = Math.PI / 180;
const flattening = 1 / 298.257223563;
export const wgs84 = Object.freeze({a: 6378137, e: flattening * (2 - flattening)});

// Geodetic normal, not the direction of the geocentric radius. A pole has
// one canonical meridian, and the two spellings of the date line coincide.
export function normal({lat, lon}: Geographic) {
  if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180)
    throw new RangeError('Expected WGS84 latitude and longitude in degrees');
  if (Math.abs(lat) === 90) return {x: 0, y: 0, z: Math.sign(lat)};
  const c = Math.cos(lat*radians);
  return {x: Math.abs(lon) === 90 ? 0 : c*Math.cos(lon*radians),
    y: Math.abs(lon) === 180 ? 0 : c*Math.sin(lon*radians), z: Math.sin(lat*radians)};
}

// Earth-centred, Earth-fixed metres: X at (0°,0°), Y at (0°,90°E), Z north.
function position({x,y,z}: ReturnType<typeof normal>, height: number) {
  const {a,e} = wgs84, n = a / Math.sqrt(1-e*z*z);
  if (!Number.isFinite(height)) throw new RangeError('Expected ellipsoidal height in metres');
  return {x: (n+height)*x, y: (n+height)*y, z: (n*(1-e)+height)*z};
}

export function earthPosition(point: Geographic, height = 0) {
  return position(normal(point),height);
}

// Local X east, Y up, Z south. Not a replacement for a surveyed pack grid.
export function earthFrame(origin: Geographic, height = 0) {
  const up = normal(origin), h = Math.hypot(up.x,up.y);
  const east = h ? {x: -up.y/h, y: up.x/h, z: 0} : {x: 0, y: 1, z: 0};
  return new RigidPose(position(up,height),east,up);
}
