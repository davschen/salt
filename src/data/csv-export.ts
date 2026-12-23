import { source } from './source';

/** Your subscribers as a CSV file's text (Export as CSV). */
export const getSubscribersCsv = () => source.getSubscribersCsv();

/** Emails your subscribers about a recipe you just published (once per recipe). */
export const notifySubscribers = (recipeId: string) => source.notifySubscribers(recipeId);

/** Imports your Substack paid subscriber list (the 90-day bridge). */
export const importSubstack = (csv: string) => source.importSubstack(csv);
