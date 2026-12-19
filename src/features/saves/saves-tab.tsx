import { TabSwipe } from '@/lib/tab-swipe';

import { SavesScreen } from './saves-screen';

/** Saves as a tab: swipe right for Home, left for Profile. */
export function SavesTab() {
  return (
    <TabSwipe left={{ href: '/', how: 'tab' }} right={{ href: '/profile', how: 'tab' }}>
      <SavesScreen />
    </TabSwipe>
  );
}
