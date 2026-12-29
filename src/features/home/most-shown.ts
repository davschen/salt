type Shown = { id: string; top: number; height: number };

/** The video with the most of it between `y` and `room` under that. A tie goes to the upper one. */
export function mostShown(videos: Shown[], y: number, room: number): string | null {
  let most: string | null = null;
  let best = 0;
  for (const { id, top, height } of videos) {
    const shows = Math.min(top + height, y + room) - Math.max(top, y);
    if (shows > best) [most, best] = [id, shows];
  }
  return most;
}

/** The card with less than half of it below `y`, though some of it is: the bar lies over the rest. */
export function mostlyCovered(cards: Shown[], y: number): string | null {
  const card = cards.find((c) => c.top + c.height > y);
  return card && card.top + card.height - y < card.height / 2 ? card.id : null;
}
