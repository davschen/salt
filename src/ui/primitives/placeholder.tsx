import { Image } from 'lucide-react-native';
import { View } from 'react-native';

import { Icon, type IconSize } from './icon';

/**
 * Where a picture or video hasn't loaded, or there is none: a plain box with an image icon. Fills
 * its parent. Over full-screen video, and under light text, put it inside `OnVideo`.
 */
export function Placeholder({ iconSize = 24 }: { iconSize?: IconSize }) {
  return (
    <View
      pointerEvents="none"
      className="absolute inset-0 items-center justify-center bg-secondary">
      <Icon icon={Image} size={iconSize} tone="subtle" />
    </View>
  );
}
