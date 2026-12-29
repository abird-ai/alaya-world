import {expect, test} from 'bun:test';
import {orchardPaintOffsets} from '../workbench/paint.ts';
import {reviewedHeight, shapePreset} from '../workbench/shape.ts';

const sf = 'districts/san-francisco/art/details.json';
const sg = 'districts/singapore/art/details.json';

function canopy(height: string) {
  return '\uFEFF' + `{
  "other": {"place":"pier", "model":{"parts":[{"ring":[[1.63,-2.43e+1],[2.43,1.63]]}]}},
  "note": "霧 \\"b\\": [19.8,1.63,4.55]",
  "toll-canopy": {
    "place": "sf-golden-gate-bridge",
    "model": {
      "bounds": [-21,0,-5.2,21,3,5.2], "budget": 40, "slots": ["oxide","red","cream"],
      "parts": [
        {"kind":"box", "a":[-20.3,0,-4.85], "b":[20.3,0.64,4.85], "color":"oxide"},
        {"kind":"box", "a":[-20.65,0.46,-5.05], "b":[20.65,1.33,5.05], "color":"red"},
        {"kind":"box", "a":[-20.75,1.19,-5.15], "b":[20.75,1.36,5.15], "color":"cream"},
        {"kind":"box", "a":[-19.8,1.36,-4.55], "b":[19.8,  ${height},4.55], "color":"oxide"},
        {"kind":"box", "a":[-5.6,0.27,-5.15], "b":[5.6,2.77,-4.53], "color":"oxide"}
      ]
    }
  }
}
`.replaceAll('\n', '\r\n');
}

function lamp(seam: string) {
  return `{
  "crest-lamp": {
    "place": "marina-barrage",
    "model": {
      "schema": 2, "bounds": [-0.32,1.2,-0.32,0.32,3.8,0.32], "budget": 40, "slots": ["steel","teal","glow"],
      "parts": [
        {"kind":"drum","a":[0,1.2,0],"b":[0,${seam},0],"radius":0.27,"top":0.27,"sides":8,"cap":false,"finish":"edge","color":"steel"},
        {"kind":"drum","a":[0, ${seam},0],"b":[0,3.68,0],"radius":0.27,"top":0.27,"sides":8,"cap":false,"finish":"glow","color":"glow"},
        {"kind":"disc","a":[0,\t${seam},0],"radius":0.27,"sides":8,"glow":true,"color":"glow"},
        {"kind":"disc","a":[0,3.68,0],"radius":0.27,"sides":8,"glow":false,"color":"teal"}
      ]
    }
  },
  "other": {"place":"pier","model":{"parts":[{"a":[0,3.45,0],"b":[0,2.95,0]}]}}
}`;
}

test('Orchard paints distinguish equal literals by screen ID, skip escapes and reject duplicate keys', () => {
  const court = (east: string) => String.raw`{"paving":["#abc123", "#abc123"], "screens":[
    {"color":"#abc123", "id":"slats"}, {"id":"east", "color": "${east}"}, {"id":"rail", "color":"\u0023abc123"}]}`;
  const text = court('#abc123'), groups = orchardPaintOffsets(text);
  expect([...groups].map(([name, slots]) => [name, ...slots.keys()])).toEqual([
    ['Paving', 'Arrival', 'Meditation'], ['Screens', 'slats', 'east'],
  ]);
  const paving = groups.get('Paving')!;
  expect(paving.get('Arrival')).toBe(text.indexOf('#abc123'));
  expect(paving.get('Meditation')).toBe(text.indexOf('#abc123', paving.get('Arrival')! + 1));
  const at = groups.get('Screens')!.get('east')!;
  expect(text.slice(0, at) + '#001122' + text.slice(at + 7)).toBe(court('#001122'));
  expect(orchardPaintOffsets(text.replace('"color":', '"color":"#000000","col\\u006fr":')).size).toBe(0);
});

test('only the fourth oxide box top changes, preserving BOM, CRLF, final newline and equal literals', () => {
  const low = canopy('1.63'), high = canopy('2.43');
  const preset = shapePreset(sf, low)!;
  expect(preset.id).toBe('toll-canopy');
  expect(preset.choices).toEqual([
    {value: '1.63', label: '27 cm', source: low}, {value: '2.43', label: '107 cm', source: high},
  ]);
  expect(shapePreset(sf, high)?.choices[0].source).toBe(low);
});

test('the lamp moves three linked seam coordinates together, not the top or another drawing', () => {
  const narrow = lamp('3.45'), wide = lamp('2.95');
  const preset = shapePreset(sg, narrow)!;
  expect(preset.id).toBe('crest-lamp');
  expect(preset.choices).toEqual([
    {value: '3.45', label: '23 cm', source: narrow}, {value: '2.95', label: '73 cm', source: wide},
  ]);
  expect(shapePreset(sg, wide)?.choices[0].source).toBe(narrow);
});

test('height summaries require the whole source change and describe visible height, not seam coordinates', () => {
  const narrow = lamp('3.45'), wide = lamp('2.95'), lights = shapePreset(sg, wide)!;
  expect(reviewedHeight(lights, narrow, wide)).toMatch(/23 cm → 73 cm.*all 20 lamps/);
  expect(reviewedHeight(lights, wide, narrow)).toContain('73 cm → 23 cm');
  expect(reviewedHeight(lights, narrow, narrow)).toBeUndefined();
  expect(reviewedHeight(lights, narrow + '\n', wide)).toBeUndefined();
  expect(reviewedHeight(lights, narrow, wide.replace('pier', 'shore'))).toBeUndefined();
  const low = canopy('1.63'), high = canopy('2.43');
  expect(reviewedHeight(shapePreset(sf, low)!, low, high)).toContain('27 cm → 107 cm');
});

test('unknown drawings, duplicate keys and nonliteral or mismatched coordinates have no shortcut', () => {
  const box = canopy('1.63'), light = lamp('3.45');
  expect(shapePreset('copy/' + sf, box)).toBeUndefined();
  expect(shapePreset(sg, box)).toBeUndefined();
  expect(shapePreset(sf, box.replace('sf-golden-gate-bridge', 'pier'))).toBeUndefined();
  expect(shapePreset(sf, box.replace('-4.53', '-4.52'))).toBeUndefined();
  expect(shapePreset(sf, box.replace('4.55], "color":"oxide"', '4.55], "color":"red"'))).toBeUndefined();
  expect(shapePreset(sf, box.replace('"b":[19.8,', '"b":[0,1.63,0],"\\u0062":[19.8,'))).toBeUndefined();
  const custom = JSON.parse(box.slice(1));
  custom['toll-canopy'].model.parts.pop();
  expect(shapePreset(sf, JSON.stringify(custom))).toBeUndefined();
  expect(shapePreset(sg, light.replaceAll('"sides":8', '"sides":10'))).toBeUndefined();
  expect(shapePreset(sf, canopy('1.630'))).toBeUndefined();
  expect(shapePreset(sf, canopy('163e-2'))).toBeUndefined();
  expect(shapePreset(sg, light.replace('"crest-lamp":', '"crest-lamp":{},"crest-lamp":'))).toBeUndefined();
  expect(shapePreset(sg, light.replace('\t3.45', '\t2.95'))).toBeUndefined();
  expect(shapePreset(sg, light.replace('"glow":true', '"glow":false'))).toBeUndefined();
  expect(shapePreset(sg, lamp('"3.45"'))).toBeUndefined();
  expect(shapePreset(sg, light.slice(0, -1))).toBeUndefined();
});
