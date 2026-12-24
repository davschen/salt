import type { ask as native } from './ask';

/** The web preview: the browser's own question, for the first of the choices. */
export const ask: typeof native = (question, what, [first]) => {
  if (window.confirm([question, what].filter(Boolean).join('\n\n'))) first.onPress();
};
