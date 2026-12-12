import { View } from 'react-native';

/**
 * Chapter bar: one piece per chapter, sized by its length. Chapters already played are brighter,
 * the playing one is thicker and fills as it plays. Drawn in the text color, so on video (inside
 * OnVideo) it is cream and on the page it is ink.
 */
export type ChapterBarProps = {
  /** Length of each chapter, in seconds. */
  spans: number[];
  /** Index of the playing chapter. */
  current: number;
  /** How far through the playing chapter, 0 to 1. */
  progress?: number;
};

export function ChapterBar({ spans, current, progress = 0 }: ChapterBarProps) {
  return (
    <View className="h-5 flex-row items-center gap-0.75" pointerEvents="none">
      {spans.map((span, i) => (
        <View
          key={i}
          className={`overflow-hidden rounded-full ${i < current ? 'bg-text/60' : 'bg-text/30'} ${
            i === current ? 'h-1.5' : 'h-1'
          }`}
          style={{ flex: Math.max(span, 0.5) }}>
          {i === current ? (
            <View
              className="h-full rounded-full bg-text"
              style={{ width: `${Math.min(1, progress) * 100}%` }}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
}
