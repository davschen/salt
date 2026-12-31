import { Lock, LockOpen } from 'lucide-react-native';

import { Badge } from './badge';

/**
 * What a recipe is, on its picture: top left, 8 from both edges, on every one. It says nothing about what you may
 * do, so a subscriber and the creator see it too.
 */
export type Access = 'free' | 'paid';

export const ACCESS_WORD: Record<Access, string> = { free: 'Free', paid: 'Paid' };

export function AccessBadge({ access, small }: { access: Access; small?: boolean }) {
  return access === 'paid' ? (
    <Badge label={ACCESS_WORD.paid} icon={Lock} small={small} />
  ) : (
    <Badge label={ACCESS_WORD.free} tone="dark" icon={LockOpen} small={small} />
  );
}
