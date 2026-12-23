import { useWindowDimensions } from 'react-native';

/** The gap between grid tiles (`gap-0.5`). */
export const GRID_GAP = 2;

/**
 * The width of one tile in a full-width grid of `columns`, in whole points. Percent widths plus
 * a fixed gap can come out a fraction wider than the screen and wrap to one column; this can't.
 * Put tiles in a `flex-row flex-wrap gap-0.5` View and give each `style={{ width }}`.
 */
export function useTileWidth(columns: number) {
  const { width } = useWindowDimensions();
  return Math.floor((width - GRID_GAP * (columns - 1)) / columns);
}
