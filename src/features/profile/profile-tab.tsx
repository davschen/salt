import { TabSwipe } from '@/lib/tab-swipe';

import { ProfileScreen } from './profile-screen';

/** Profile as a tab: swipe right for Saves. */
export function ProfileTab() {
  return (
    <TabSwipe left={{ href: '/saves', how: 'tab' }}>
      <ProfileScreen />
    </TabSwipe>
  );
}
