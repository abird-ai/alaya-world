import {placeName} from './sources.ts';

// Supported walk details, not proposal destinations or a search of project files.
const publicDetails = [
  ['singapore', 'teak', 'Promontory bench slats', 'Edit colour', 'sg marina bay benches wood seats paint color'],
  ['singapore', 'tile', 'Promontory promenade paving', 'Edit colour', 'sg marina bay walkway tiles pavement paint color'],
  ['singapore', 'crest-lamp', 'Marina Barrage lamps', 'Edit light band height', 'sg lights'],
  ['san-francisco', 'red', 'Golden Gate toll canopy fascia', 'Edit plaza colour', 'sf bridge paint color'],
  ['san-francisco', 'toll-canopy', 'Golden Gate toll canopy crown', 'Edit height', 'sf bridge plaza roof'],
] as const;

export function suggestionTarget(city: string, slot?: string) {
  const detail = publicDetails.find(([place, feature]) => place === city && feature === slot);
  if (detail) return placeName(city) + ' · ' + detail[2];
}

export const details = () => [
  ...publicDetails,
  ['zurich', 'lake', 'Lake water', 'Needs a local folder', 'swiss switzerland open water tint paint color colour'],
  ['orchard', 'orchard', '', 'Create, no files', 'new world starter fictional courtyard'],
] as const;
