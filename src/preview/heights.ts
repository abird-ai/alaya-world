export const canopy = {
  region: 'earth/us', district: 'san-francisco',
  id: 'toll-canopy', place: 'sf-golden-gate-bridge', label: 'Toll canopy crown',
  help: 'The oxide crown sits above the Golden Gate toll plaza.',
  options: [['1.63', '27 cm'], ['2.43', '107 cm']],
};
const lamp = {
  region: 'earth/sg', district: 'singapore',
  id: 'crest-lamp', place: 'marina-barrage', label: 'Crest lamp light band',
  help: 'This drawing sets the light band on all 20 lamps at Marina Barrage. Its upper edge stays fixed within the drawing.',
  options: [['3.45', '23 cm'], ['2.95', '73 cm']],
};

export const presets = [canopy, lamp];

// The contributor chooses the visible height, not a seam coordinate.
export function heightChoice(selection: string, before: string) {
  const preset = presets.find(p => p.id === selection);
  if (!preset) return;
  const [[, first], [, second]] = preset.options;
  const alternative = before === first ? second : before === second ? first : undefined;
  if (alternative) return {preset, alternative};
}
