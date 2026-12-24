import { LinearGradient } from 'expo-linear-gradient';
import { useCSSVariable } from 'uniwind';

const HEIGHT = 72;

/** Behind a `ChapterBar` on a video's card, so it can be seen on a white plate too: it stands on the even part. */
export function BarFade() {
  const scrim = useCSSVariable('--color-scrim') as string;
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[`${scrim}00`, `${scrim}B3`, `${scrim}B3`]}
      locations={[0, 0.8, 1]}
      style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: HEIGHT }}
    />
  );
}
