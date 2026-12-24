import { View } from 'react-native';

/** Where words are that only subscribers read: one still bar on their line, never the words blurred. */
export function LockedWords({ className = '' }: { className?: string }) {
  return (
    <View aria-hidden className="h-5.5 justify-center">
      <View className={`h-3.5 rounded-[5px] bg-secondary ${className}`} />
    </View>
  );
}
