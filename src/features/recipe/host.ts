import { createContext } from 'react';

import type { Recipe } from '@/data';
import type { flightDrag, Ways } from '@/lib/flight';
import type { Showing } from '@/lib/recipe-layer';

/** What a player is in: a page of the stack, or the layer at the root (`RecipeLayers`). */
export type Host = {
  /** Nothing is over it. */
  focused: boolean;
  layer?: {
    /** `gone`: there's nothing to go home to (it was deleted). */
    close: (gone?: boolean) => void;
    /** Up and down go through the feed: only from Home. Anywhere else they take the video off. */
    feed: boolean;
    /** Dragging it off. */
    drag: (ways: Ways) => ReturnType<typeof flightDrag>;
    /** On its way: only the recipe you opened is drawn, not its neighbours. */
    only: boolean;
    onPage: (recipe: Recipe) => void;
    onShow: (now: Showing) => void;
    /** For the feed: how to settle it at once on the page that's there. */
    settleBy: (settle: () => void) => void;
    /** The title of the video on screen has its place. */
    onTitle: () => void;
  };
};
export const HostContext = createContext<Host>({ focused: true });
