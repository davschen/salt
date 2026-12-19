import { View } from 'react-native';

/** A thin bar: how far along something is (0 to 1), e.g. a video still uploading. */
export function ProgressBar({ fraction, label }: { fraction: number; label: string }) {
  const percent = Math.round(Math.max(0, Math.min(1, fraction)) * 100);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      className="h-1 overflow-hidden rounded-full bg-secondary">
      <View className="h-full rounded-full bg-text" style={{ width: `${percent}%` }} />
    </View>
  );
}
