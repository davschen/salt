import { useWindowDimensions } from 'react-native';

/** The gap between the camera roll's tiles (`gap-0.5`). */
const GRID_GAP = 2;

/**
 * The width of one tile in a full-width grid of `columns`, in whole points. Percent widths plus
 * a fixed gap can come out a fraction wider than the screen and wrap to one column; this can't.
 * Put tiles in a `flex-row flex-wrap gap-0.5` View and give each `style={{ width }}`.
 */
export function useTileWidth(columns: number) {
  const { width } = useWindowDimensions();
  return Math.floor((width - GRID_GAP * (columns - 1)) / columns);
}

/**
 * Tiles of 4:5 that touch, from edge to edge: the size of the one at `index`. Whole points, so the page never
 * shows between two: what doesn't divide goes to the first columns, and all are as high. Put them in a
 * `flex-row flex-wrap` View.
 */
export function useTiles(columns: number) {
  const { width } = useWindowDimensions();
  const each = Math.floor(width / columns);
  const spare = Math.floor(width) - each * columns;
  const height = Math.round((width / columns) * 1.25);
  return (index: number) => ({ width: each + (index % columns < spare ? 1 : 0), height });
}
