import { source } from './source';

/** Your subscribers as a CSV file's text (Export as CSV). */
export const getSubscribersCsv = () => source.getSubscribersCsv();

/** Emails your subscribers about a recipe you just published (once per recipe). */
export const notifySubscribers = (recipeId: string) => source.notifySubscribers(recipeId);
