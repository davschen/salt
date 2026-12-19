import { TabSwipe } from '@/lib/tab-swipe';

import { CameraRollScreen } from './camera-roll-screen';

/** The gallery opens from the left of Home, so swiping left takes you back. */
export function CameraRollRoute() {
  return (
    <TabSwipe right={{ href: '/', how: 'back' }}>
      <CameraRollScreen />
    </TabSwipe>
  );
}
