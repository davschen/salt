import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { haptic, Icon } from '@/ui';

import { ARROWS, SAYS, type ArrowsProps } from './arrows-types';

/** Back and forward in one shape: Android's and the web's stand-in for iPhone's glass. */
export function Arrows({ canBack, canForward, onBack, onForward }: ArrowsProps) {
  const arrow = (icon: LucideIcon, says: string, can: boolean, go: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={says}
      accessibilityState={{ disabled: !can }}
      disabled={!can}
      onPress={() => {
        haptic('select');
        go();
      }}
      className="flex-1 items-center justify-center">
      <Icon icon={icon} size={24} tone={can ? 'text' : 'subtle'} />
    </Pressable>
  );
  return (
    <View
      className="flex-row rounded-full border border-secondary-subtle bg-secondary"
      style={ARROWS}>
      {arrow(ChevronLeft, SAYS.back, canBack, onBack)}
      {arrow(ChevronRight, SAYS.forward, canForward, onForward)}
    </View>
  );
}
