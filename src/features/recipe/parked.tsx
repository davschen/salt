import { useIsFocused, useNavigation, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { changeLayer, dropLayer, showing, useLayers } from '@/lib/recipe-layer';
import { OnVideo } from '@/ui';

import { Player } from './player';

/** If the phone never says that the page over this one is gone. */
const GONE = 600;

/**
 * A copy of a layer's player on the stack, for as long as another page is over it: that page slides
 * in over this and back off it. Then the layer, which kept everything as it was, takes its place again.
 */
export function Parked({ n }: { n: number }) {
  const router = useRouter();
  const navigation = useNavigation();
  const focused = useIsFocused();
  const { width } = useWindowDimensions();
  const [now] = useState(() => showing.get(n));
  const [x] = useState(() => useLayers.getState().layers.find((l) => l.n === n)?.x ?? 0);
  /** Something was over it, and it's back in full sight. */
  const left = useRef(false);
  const back = useRef(false);

  useEffect(() => {
    // Once this has been drawn under the layer.
    const id = setTimeout(() => changeLayer(n, { away: 'away' }), 50);
    return () => {
      clearTimeout(id);
      // Gone some other way (to the start, say): then so is the recipe.
      if (!back.current) dropLayer(n);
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
      changeLayer(n, { away: 'back' });
      requestAnimationFrame(() => requestAnimationFrame(() => router.back()));
    };
    const late = setTimeout(swap, GONE);
    const seen = navigation.addListener('transitionEnd' as never, swap);
    return () => {
      clearTimeout(late);
      seen();
    };
  }, [focused, n, navigation, router]);

  return (
    <OnVideo>
      <View pointerEvents="none" className="flex-1 bg-scrim">
        <View
          style={[
            StyleSheet.absoluteFill,
            { transform: [{ translateX: x }, { scale: 1 - (0.15 * Math.abs(x)) / width }] },
          ]}>
          {now ? <Player recipe={now.recipe} copy={now} active={false} /> : null}
        </View>
      </View>
    </OnVideo>
  );
}
