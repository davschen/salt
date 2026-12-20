import { useIsFocused } from 'expo-router';
import { useState } from 'react';

/**
 * Whether this tab has been opened yet. Every tab page is drawn at launch (so the pager never
 * swaps a page in mid-swipe), but until its first visit a page shows only its fixed parts and
 * skeletons and fetches nothing.
 */
export function useVisited() {
  const focused = useIsFocused();
  const [visited, setVisited] = useState(focused);
  if (focused && !visited) setVisited(true);
  return visited;
}
