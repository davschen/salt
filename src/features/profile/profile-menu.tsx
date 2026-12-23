import { ImagePlus, Pencil, Share as ShareIcon } from 'lucide-react-native';

import { Menu } from '@/ui';

/** The ⋯ button at the top of Profile (8 from the top, 36 tall) opens 8 below it. */
const MENU_TOP = 8 + 36 + 8;

/** The ⋯ on your photo and its menu: Upload profile picture, Edit profile, Share profile. */
export function ProfileMenu({
  onPhoto,
  onEdit,
  onShare,
}: {
  onPhoto: () => void;
  onEdit: () => void;
  onShare: () => void;
}) {
  return (
    <Menu
      top={MENU_TOP}
      variant="native"
      label="Profile options"
      items={[
        {
          icon: ImagePlus,
          symbol: 'person.crop.circle.badge.plus',
          label: 'Upload profile picture',
          onPress: onPhoto,
        },
        {
          icon: Pencil,
          symbol: 'pencil',
          label: 'Edit profile',
          onPress: onEdit,
        },
        {
          icon: ShareIcon,
          symbol: 'square.and.arrow.up',
          label: 'Share profile',
          onPress: onShare,
        },
      ]}
    />
  );
}
