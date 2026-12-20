import { Heart } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';

import { Icon } from './icon';

import { haptic } from '../haptics';

type Particle = { id: number; x: number; y: number; turn: number; delay: number; time: number };

const COUNT = 21;

/** Where each heart flies: up and to the left, on its own arc, a little at random. */
function particles(seed: number): Particle[] {
  return Array.from({ length: COUNT }, (_, i) => ({
    id: seed * 100 + i,
    x: -(56 + Math.random() * 96),
    y: -(12 + Math.random() * 84) + (i % 2 ? 18 : 0),
    turn: Math.random() * 50 - 25,
    delay: i * 9 + Math.random() * 40,
    time: 720 + Math.random() * 360,
  }));
}

/**
 * A cannon of hearts for a like: small filled hearts (our heart, in `like` red) shoot out to the
 * left on scattered arcs, growing a little as they fade. Sits over the heart it fires from
 * (an absolutely positioned, centred layer that takes no taps). Bump `fire` to shoot once.
 * Nothing moves when Reduce Motion is on. Also the like's haptics (a firm tap, then a flurry).
 */
export function HeartBurst({ fire }: { fire: number }) {
  const [bursts, setBursts] = useState<{ seed: number; list: Particle[] }[]>([]);
  const [shot, setShot] = useState(fire);
  if (fire !== shot) {
    setShot(fire);
    if (fire > 0) setBursts((b) => [...b, { seed: fire, list: particles(fire) }]);
  }
  return (
    <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
      {bursts.map((b) => (
        <Burst
          key={b.seed}
          list={b.list}
          onDone={() => setBursts((all) => all.filter((x) => x.seed !== b.seed))}
        />
      ))}
    </View>
  );
}

function Burst({ list, onDone }: { list: Particle[]; onDone: () => void }) {
  const [t] = useState(() => list.map(() => new Animated.Value(0)));
  // The parent's callback changes every render; the animation must not restart for it.
  const done = useRef(onDone);
  // Each burst is felt too: a firm tap, then a soft flurry as the hearts fly.
  useEffect(() => haptic('like'), []);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (!alive) return;
      if (still) return done.current();
      Animated.parallel(
        t.map((v, i) =>
          Animated.timing(v, {
            toValue: 1,
            duration: list[i].time,
            delay: list[i].delay,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ),
      ).start(() => alive && done.current());
    });
    return () => {
      alive = false;
    };
  }, [t, list]);
  return (
    <>
      {list.map((p, i) => (
        <Animated.View
          key={p.id}
          className="absolute"
          style={{
            opacity: t[i].interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
            transform: [
              { translateX: t[i].interpolate({ inputRange: [0, 1], outputRange: [0, p.x] }) },
              {
                translateY: t[i].interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [0, p.y, p.y + 22],
                }),
              },
              {
                rotate: t[i].interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', `${p.turn}deg`],
                }),
              },
              { scale: t[i].interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.5, 1, 1.15] }) },
            ],
          }}>
          <Icon icon={Heart} size={16} tone="like" filled />
        </Animated.View>
      ))}
    </>
  );
}
