import { View } from 'react-native';

/**
 * A thin bar: how far along something is (0 to 1), e.g. a video still uploading. `strip` is the
 * edge-to-edge one across a video: thinner and square.
 */
export function ProgressBar({
  fraction,
  label,
  strip = false,
}: {
  fraction: number;
  label: string;
  strip?: boolean;
}) {
  const percent = Math.round(Math.max(0, Math.min(1, fraction)) * 100);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      className={
        strip ? 'h-0.5 bg-glass-dark-subtle' : 'h-1 overflow-hidden rounded-full bg-secondary'
      }>
      <View
        className={strip ? 'h-full bg-on-glass-dark' : 'h-full rounded-full bg-text'}
        style={{ width: `${percent}%` }}
      />
    </View>
  );
}
