import { TabSwipe } from '@/lib/tab-swipe';

import { HomeScreen } from './home-screen';

/** Home as a tab: swipe right for a new recipe (the gallery), left for Saves. */
export function HomeTab() {
  return (
    <TabSwipe
      left={{ href: '/create', how: 'push', signedIn: true }}
      right={{ href: '/saves', how: 'tab' }}>
      <HomeScreen />
    </TabSwipe>
  );
}
