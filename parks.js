// The national parks: the scenes, what each one waits for, and what has to be fetched first.
import { grandcanyon, loadGrandCanyon } from './grandcanyon.js';
import { sequoia } from './sequoia.js';
export const PARKS = { grandcanyon: ['Grand Canyon', grandcanyon], sequoia: ['Sequoia', sequoia] };
export const PARK_NEEDS = { grandcanyon: ['crowd'], sequoia: ['crowd', 'farm', 'cars'] };
export const loadPark = name => name === 'grandcanyon' ? loadGrandCanyon() : null;
