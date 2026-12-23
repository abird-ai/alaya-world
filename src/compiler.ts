import {z} from 'zod';
import {version} from '../package.json';
import {matchRegion, parseRegion, parseRegistry} from './source.ts';
import registryJSON from '../atlas/sources.json';

const registry = parseRegistry(registryJSON);
export const compilerVersion = version;
export const slug = z.string().max(48).regex(/^[a-z][a-z0-9-]*$/);

export class CourtError extends Error {}

export function registered(value: unknown) {
  try {
    const region = parseRegion(value);
    matchRegion(registry, region);
    return region;
  } catch {
    throw new CourtError('region.json: expected a registered, planned region');
  }
}
