import {z} from 'zod';
import {color} from './shapes.ts';

// Named paint slots and fixed-length swatches. Models own how they are used.
function palette(names: string, sets: Record<string,number> = {}) {
  const slots = names.split(' ').filter(Boolean).map(k => [k,color] as const);
  const swatches = Object.entries(sets).map(([k,n]) => [k,z.array(color).length(n)] as const);
  return z.strictObject(Object.fromEntries([...slots,...swatches]));
}

const island = z.strictObject({
  coach: palette('body dark rubber silver roof unit vent stripe rail glass '+
    'sky post sill seat rest marker louver tyre spoke hub '+
    'lamp rear turn stop door pane kick handle entry step '+
    'slider bar windscreen bumper plate back shadow panel led'),
  regatta: palette('navy ivory gold red deck timber foam crest wake sailor '+
    'bronze umber ochre copper black spray sweep oar caller'),
  launch: palette('cream wood brass black keel stripe green light window red '+
    'tile wake foam gable'),
  estate: palette('roof glow garden shadow edge tile inlay path paver mulch '+
    'bed rim leaf green peach bloom'),
  promontoryWalk: palette('trim edge tile joint seam bin lid band frame teak '+
    'cedar back curb grip rail post cap border bed soil'),
  summit: palette('hedge fence wire leaf stem red gold gate moulding buttress '+
    'soffit ivory sandstone stone cornice crest paving wall coping stalk '+
    'green fern bloom base hall bay facade shrub stair brick '+
    'tablet marble border trim tile column capital vase pool water '+
    'lily flower grass blue yellow pond pedestal plinth enclosure'),
  tunnel: palette('floor root stem shade leaf lime green step riser landing '+
    'apron trunk branch twig bud fern'),
  symphony: palette('foot floor soffit tile hedge leaves stage shell beam backing '+
    'speaker step shingle ridge stone rock cap foam mist plinth '+
    'ledge teal jade copper paving wall post wire crest glass '+
    'roof skylight slate gallery turf edge'),
  orchids: palette('frond lip heart stem ginger leaves stalk shoot petal crown '+
    'post vine arch rib leaf wire amber gold fern lily '+
    'bud foliage cream coral black white bill beak eye'),
  pavilion: palette('stem gold orange floor soffit tile spire lily pad bloom '+
    'petal seat paddle buoy planks red yellow blue lodge roof '+
    'ochre coral cyan amber cottage slate'),
  spillway: palette('lawn path grass turf seam foam seat back glass slate'),
  fairway: palette('rough light dark fringe green bank sand pit tee charcoal '+
    'ivory flag post rope'),
  shelter: palette('rib light rail trim post'),
  retail: palette('apricot mint rose sky lemon chalk apron awning trim pier '+
    'edge silk light stem fringe silver glass'),
  station: palette('plaza path warning stripe base bronze iron leaf fern flower '+
    'lintel backing teal ochre sky cream sage green blue light '+
    'stone ceiling tile floor lamp rail step canopy soffit'),
  hawker: palette('light shade soil hedge foliage bar leaf seat counter strip '+
    'rail hood red yellow green curry noodle rice base floor '+
    'soffit roof vent brick glass canopy rib ridge louvre tile '+
    'clay'),
  parkDetails: palette('deck edge rail foot joint line rod slat floor roof '+
    'tile lamp mat sand base middle crown top blue gold '+
    'grass fern leaf bloom bud picnic coral shade'),
  strand: palette('sand edge wet tide beach dry dune breaker foam shell '+
    'grass gravel coping rock coral teal light hull rust tanker '+
    'deck pipe hatch amber pearl'),
  terminal: palette('shaft gold crown turf roof floor inlay reflector belt counter '+
    'planter foliage'),
  atriumDetails: palette('boutique'),
  airside: palette('concrete joint shadow blade tyre'),
  escalator: palette('ceiling paving floor glass tread riser nosing side screen underside '+
    'shaft window roof wall soil leaves bark palm hedge bud'),
  rainOculus: palette('door transom wall backing screen canopy stone tile lip glass '+
    'water foam arch pine teal blue bronze open closed rib '+
    'trim reflection light slat shade rim'),
  lobby: palette('soffit vines hedge leaves water pool seat back soil bark '+
    'fern palm frond trim riser floor indoor outdoor foliage tips '+
    'canopy lime'),
  canalDetails: palette('base light foot glass cap shade ripple foam deep shoal '+
    'water glint wave sparkle deck keel timber trim seat cushion '+
    'bench eye pupil oar awning dock rope night sun gold '+
    'rose violet ice teal blue hanger wire tip flash facet '+
    'paving border'),
  balcony: palette('timber post stone border cove paving glaze frame plinth rim '+
    'jade ruby amber'),
  mallFront: palette('roof crystal canopy strip glass mullion cafe salon shade piping '+
    'court'),
  landCover: palette('sea land water park'),
  pathTrim: palette('edge stripe verge leaf bark seam timber cap post steel '+
    'grip iron'),
  approach: palette('green paving pad'),
  shoreDetails: palette('coping grass toe joint basalt granite light dark stone paving '+
    'seam slat bracket roof ridge soffit grassTip leaf stalk petal'),
  forecourt: palette('apron bed curb wall coping soil leaf bud crown'),
  deckDetails: palette('planks crest teak cedar edge lip tread light eyepiece lens '+
    'seat back wall coping soil fern sage rose orange lantern '+
    'red blue gold braid'),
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

const monuments='ledge spire cross brick wood arcade mast lamp glass stone base soffit ring';
const frontagePaint=monuments+' roof orange gold pine blue sun';
// Keep the old stone slot in place for byte-identical peninsula reassembly.
const mappedPaint=z.object({trim:color,slate:color,stone:color.optional()}).catchall(color).refine(p=>{
  const names=Object.keys(p);
  return names.length<=32&&names.every(k=>/^[a-z][a-zA-Z0-9]{0,31}$/.test(k))&&
    !('pastels' in p)&&!('awnings' in p);
},'Invalid frontage slots');
const peninsula = z.strictObject({
  cableCar: palette('blue wheel spoke jade stone column wire silk rail channel '+
    'timber platform cabin pole bench enamel roof base statue wing '+
    'leaf hedge rose lilac').optional(),
  festival:z.union([palette('blue wheel spoke jade stone column wire silk base statue wing leaf hedge rose lilac'),
    palette('jade stone column wire silk base statue wing leaf hedge rose lilac'),
    palette('base statue wing leaf hedge rose lilac'),palette('leaf hedge rose lilac')]).optional(),
  victorians: z.union([palette(monuments),palette(frontagePaint),palette('step finial '+frontagePaint)]).optional(),
  toll:z.union([palette('wall shadow coping'),palette('wall shadow coping road stripe'),palette('wall shadow coping road stripe glass door'),
    palette('wall shadow coping road stripe glass door paving stone trim joint viewer')]),
  flotilla: palette('fur coat').optional(),
  headlands: z.union([palette('roof'),palette('hill park slope roof dune bank ground water grass beach marin')]).optional(),
  ocean: palette('sea').optional(),
  gatePlaza: palette('red oxide cream metal yellow'),
  districts: z.union([palette('gold vermillion pine white slate', {rainbow: 6}),palette('white slate',{rainbow:6})]).optional(),
  frontage: z.union([mappedPaint,palette('trim slate', {pastels: 8, awnings: 6})]).optional(),
  skyline: palette('ivory cream bronze slate plinth stone wing cap rib').optional(),
  wharf: palette('cream navy red oak').optional(),
});

export const palettes = z.union([island, peninsula]);
