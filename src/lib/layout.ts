import { useCookBar } from './cook-bar';

/** Space a tab screen leaves at the bottom (plus the safe area) so content scrolls clear of the floating tab bar. */
const TAB_BAR_CLEARANCE = 96;

/** The floating tab bar's height and its gap to the bottom of the screen. */
export const TAB_BAR_HEIGHT = 62;
export const tabBarBottom = (safeBottom: number) => Math.max(safeBottom - 8, 12);
/** Where the tab bar's top edge sits, measured up from the bottom of the screen. */
const tabBarTop = (safeBottom: number) => tabBarBottom(safeBottom) + TAB_BAR_HEIGHT;

/** Where a bar floating above the tab bar sits: 12 clear of it. */
const GAP = 12;
export const aboveTabBar = (safeBottom: number) => tabBarTop(safeBottom) + GAP;

/** The Continue cooking bar's height. */
export const COOK_BAR_HEIGHT = 56;
/** `TAB_BAR_CLEARANCE`, and the Continue cooking bar too while it shows. */
export const useTabBarClearance = () =>
  TAB_BAR_CLEARANCE + (useCookBar((s) => s.shown) ? COOK_BAR_HEIGHT + GAP : 0);
