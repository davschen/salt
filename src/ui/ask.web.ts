import type { ask as native, offer as nativeOffer } from './ask';

/** The web preview: the browser's own question, for the first of the choices. */
export const ask: typeof native = (question, what, [first]) => {
  if (window.confirm([question, what].filter(Boolean).join('\n\n'))) first.onPress();
};

/** The browser waits for the answer by itself. */
export const asking = () => false;

/** The web has no camera page of its own: straight to the last, choosing a file. */
export const offer: typeof nativeOffer = (choices) => choices[choices.length - 1]?.onPress();
