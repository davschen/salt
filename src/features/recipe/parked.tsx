import { useIsFocused, useNavigation, useRouter } from 'expo-router';
import { useContext, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { OverPage } from '@/lib/over-page';
import { dropTogether, scrolled, setAway, showing } from '@/lib/recipe-layer';
import { OnVideo } from '@/ui';

import { Player } from './player';

/** If the phone never says that the page over this one is gone. */
const GONE = 600;

/**
 * A copy of what's on top of the layers on the stack, a player or a creator's page (`creatorId`), for as long as another page is over it: that page slides
 * in over this and back off it. Then the layers, which kept everything as it was, takes its place again.
 */
export function Parked({ n, creatorId }: { n: number; creatorId?: string }) {
  const router = useRouter();
  const navigation = useNavigation();
  const focused = useIsFocused();
  const draw = useContext(OverPage);
  const [now] = useState(() => showing.get(n));
  const [from] = useState(() => scrolled.get(n) ?? 0);
  /** Something was over it, and it's back in full sight. */
  const left = useRef(false);
  const back = useRef(false);

  useEffect(() => {
    // Once this has been drawn under the layer.
    const id = setTimeout(() => setAway(n, 'away'), 50);
    return () => {
      clearTimeout(id);
      // Gone some other way (to the start, say): then so is the recipe.
      if (!back.current) dropTogether(n);
    };
  }, [n]);

  useEffect(() => {
    if (!focused) {
      left.current = true;
      return;
    }
    if (!left.current) return;
    const swap = () => {
      if (back.current) return;
      back.current = true;
      setAway(n, 'back');
      requestAnimationFrame(() => requestAnimationFrame(() => router.back()));
    };
    const late = setTimeout(swap, GONE);
    const seen = navigation.addListener('transitionEnd' as never, swap);
    return () => {
      clearTimeout(late);
      seen();
    };
  }, [focused, n, navigation, router]);

  if (creatorId && draw)
    return (
      <View pointerEvents="none" className="flex-1 bg-background">
        {draw({ creatorId, over: true, from, onBack: () => {} })}
      </View>
    );
  return (
    <OnVideo>
      <View pointerEvents="none" className="flex-1 bg-scrim">
        {now ? <Player recipe={now.recipe} copy={now} active={false} /> : null}
      </View>
    </OnVideo>
  );
}
