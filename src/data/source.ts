import { live } from './backend';
import * as sample from './recipes';
import * as remote from './remote';

/** Where data comes from: Supabase in the app, sample data in tests and the web preview. */
export const source: Omit<typeof sample, 'sortCooks' | 'eachOnce'> = live ? remote : sample;
