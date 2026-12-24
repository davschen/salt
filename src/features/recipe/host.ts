import { createContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import type { Recipe } from '@/data';
import type { flightDrag } from '@/lib/flight';
import type { Showing } from '@/lib/recipe-layer';

/** What a player is in: a page of the stack, or the layer at the root (`RecipeLayers`). */
export type Host = {
  /** Nothing is over it. */
  focused: boolean;
  layer?: {
    /** 1 while the page draws its own video; 0 while the layer flies it. */
    covered: SharedValue<number>;
    /** `gone`: there's nothing to go home to (it was deleted). */
    close: (gone?: boolean) => void;
    /** Dragging it off; `down` too, on the feed's first video. */
    drag: (down: boolean) => ReturnType<typeof flightDrag>;
    /** On its way: only the recipe you opened is drawn, not its neighbours. */
    only: boolean;
    onPage: (recipe: Recipe) => void;
    onShow: (now: Showing) => void;
  };
};
export const HostContext = createContext<Host>({ focused: true });
