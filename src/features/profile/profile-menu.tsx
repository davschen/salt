import { Pencil, Share as ShareIcon } from 'lucide-react-native';

import { Menu } from '@/ui';

/** The ⋯ button at the top of Profile (8 from the top, 36 tall) opens 8 below it. */
const MENU_TOP = 8 + 36 + 8;

/** The ⋯ button at the top of Profile and its menu: Edit profile, Share profile. */
export function ProfileMenu({ onEdit, onShare }: { onEdit: () => void; onShare: () => void }) {
  return (
    <Menu
      top={MENU_TOP}
      items={[
        {
          icon: Pencil,
          image: require('../../../assets/menu/pencil.png'),
          label: 'Edit profile',
          onPress: onEdit,
        },
        {
          icon: ShareIcon,
          image: require('../../../assets/menu/share.png'),
          label: 'Share profile',
          onPress: onShare,
        },
      ]}
    />
  );
}
