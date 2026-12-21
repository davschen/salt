/** Space a tab screen leaves at the bottom (plus the safe area) so content scrolls clear of the floating tab bar. */
export const TAB_BAR_CLEARANCE = 96;

/** The floating tab bar's height and its gap to the bottom of the screen. */
export const TAB_BAR_HEIGHT = 62;
export const tabBarBottom = (safeBottom: number) => Math.max(safeBottom - 8, 12);
/** Where the tab bar's top edge sits, measured up from the bottom of the screen. */
export const tabBarTop = (safeBottom: number) => tabBarBottom(safeBottom) + TAB_BAR_HEIGHT;
