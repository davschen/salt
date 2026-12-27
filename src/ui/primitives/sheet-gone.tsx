import { useEffect, useEffectEvent } from 'react';

/** What's in a sheet stays mounted until the system has taken the sheet away. */
export function Gone({ onGone }: { onGone: () => void }) {
  const gone = useEffectEvent(onGone);
  useEffect(() => () => gone(), []);
  return null;
}
