import {z} from 'zod';
import {color} from './city-shapes.ts';

// Named paint slots and fixed-length swatches. Models own how they are used.
function palette(names: string, sets: Record<string,number> = {}) {
  const slots = names.split(' ').filter(Boolean).map(k => [k,color] as const);
  const swatches = Object.entries(sets).map(([k,n]) => [k,z.array(color).length(n)] as const);
  return z.strictObject(Object.fromEntries([...slots,...swatches]));
}

const island = z.strictObject({
  seawall: palette('buoy paving fringe turf finial retaining stone timber drain seam '+
    'tread riser lamp marker grass mulch root lime leaf gold '+
    'pink rim soil sprout shade rose orange'),
  boardwalk: palette('apron edge marker timber paving slab tile planks border beam '+
    'lamp'),
  apron: palette('enamel alloy dark gold iron'),
  bayWalk: palette('steel cap stone'),
  botanic: palette('white stone lead timber bronze'),
  botanicPlanting: palette('', {petals: 6}),
  canning: palette('ivory cream tile ochre brick slate'),
  canningStair: palette('stone edge'),
  canningTerrain: palette('grass'),
  changi: palette('porcelain silver ink steel wood gold'),
  coastBeach: palette('white navy coal oxide', {freight: 7}),
  coastPark: palette('cream teal timber iron'),
  coastVillage: palette('ivory iron teak brass clay', {canvas: 5}),
  dam: palette('cream granite green iron'),
  designMuseum: palette('steel trim red paving seam panes glass shop shadow screen slat zinc '+
    'alloy solar reflector strip handle lamp umbrella valance table seat'),
  downtown: palette('silver pearl iron brass'),
  gardenBayBridge: palette('ivory champagne bronze pewter silver light glass stone'),
  gardens: palette(
    'pearl silver bronze plum orchid lime soil curb granite grass '+
    'fern coral honey leaf pink orange glass trim brass apron '+
    'roof screen terrace paving edge guard wire post plaza inlay '+
    'pavement earth shell soffit light frond shade bark crown sun '+
    'rose tulip daisy fuchsia iris bed turf green dark'),
  helix: palette('steel graphite zinc bronze'),
  iceCream: palette('ink mint cherry cream chrome mango shadow tyre glass wafer cone lattice lip scoop',{flavours:7}),
  jewel: palette('pearl iron bronze'),
  kallang: palette('white silver steel bronze'),
  lakeside: palette('cream stone lead red green'),
  linkMall: palette('steel silver white glass ink'),
  marina: palette('white steel teal'),
  marinaShores: palette('ivory teak iron jade clay'),
  olympicWalk: palette('pearl steel lagoon timber bulb blade tip paving stone brass foot light glass oak ash '+
    'kerb rail soil slat lime leaf stem rose gold'),
  promontory: palette('pearl steel silver'),
  riverfront: palette('limestone granite cream slate sand grass'),
  shoppesCanal: palette('brass walnut', {tints: 3}),
  shoppesEntrances: palette('pearl stone brass steel light', {base: 6}),
  shoppesGallery: palette('ivory pearl champagne brass walnut bronze ink glass light'),
  shoppes: palette('bronze ivory rail light'),
  terrace: palette('graphite alloy bronze wood'),
});

const peninsula = z.strictObject({
  gatePlaza: palette('red oxide cream metal yellow'),
  districts: palette('gold vermillion pine white slate', {rainbow: 6}),
  frontage: palette('trim slate', {pastels: 8, awnings: 6}),
  skyline: palette('ivory cream bronze slate plinth stone wing cap rib'),
  wharf: palette('cream navy red oak'),
});

export const palettes = z.union([island, peninsula]);
