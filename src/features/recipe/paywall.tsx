import { Lock } from 'lucide-react-native';
import { View } from 'react-native';

import type { Creator } from '@/data';
import { Button, Icon, Text } from '@/ui';

/** Shown over a paid recipe once its free intro ends. */
export function Paywall({
  creator,
  onSubscribe,
  onReplay,
}: {
  creator: Creator;
  onSubscribe: () => void;
  onReplay: () => void;
}) {
  return (
    <View className="absolute inset-0 justify-center gap-3 bg-scrim/85 px-5">
      <Icon icon={Lock} size={28} />
      <Text variant="title">Keep watching</Text>
      <Text tone="muted">
        {`${creator.name} shares paid recipes. Subscribe for $${creator.price} a month to see every step, the full recipe and cook mode.`}
      </Text>
      <View className="gap-2 pt-3">
        <Button size="lg" label={`Subscribe · $${creator.price}/month`} onPress={onSubscribe} />
        <Button size="lg" variant="secondary" label="Watch the intro again" onPress={onReplay} />
      </View>
    </View>
  );
}
