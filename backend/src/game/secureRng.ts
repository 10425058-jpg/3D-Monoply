import { randomInt } from 'node:crypto';
import type { Rng } from './rules/types';

export const secureRng: Rng = { int: maximum => randomInt(maximum) };
