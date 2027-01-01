import {radians as rad, wgs84} from './frame.ts';

const {a,e} = wgs84;
function meridian(p: number) {
  return a * ((1-e/4-3*e**2/64-5*e**3/256)*p
    - (3*e/8+3*e**2/32+45*e**3/1024)*Math.sin(2*p)
    + (15*e**2/256+45*e**3/1024)*Math.sin(4*p) - 35*e**3/3072*Math.sin(6*p));
}
// EPSG:3414, WGS84 ellipsoid, unit scale. Transverse Mercator series
// restricted to Singapore. Return east, north (not native axis order).
export function svy21([lon, lat]: [number, number]) {
  const p = lat * rad, t = Math.tan(p), T = t*t, C = e/(1-e)*Math.cos(p)**2;
  const N = a / Math.sqrt(1-e*Math.sin(p)**2), A = (lon - (103 + 50/60))*rad*Math.cos(p);
  const east = 28001.642 + N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*e/(1-e))*A**5/120);
  const north = 38744.572 + meridian(p)-meridian((1+22/60)*rad) +
    N*t*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*e/(1-e))*A**6/720);
  return {east, north};
}

// Residual corrections in local metres per degree, near the central meridian.
export function fromSVY21(east:number,north:number){
  let lat=1+22/60,lon=103+50/60;
  for(let i=0;i<3;i++){
    const p=svy21([lon,lat]);
    lat+=(north-p.north)/110575;
    lon+=(east-p.east)/111290;
  }
  return {lat,lon};
}
