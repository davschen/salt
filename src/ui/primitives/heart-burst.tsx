import { Heart } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { Icon } from './icon';

import { haptic } from '../haptics';
import { useReducedMotion } from '../reduced-motion';

/** `left` where the heart stands at the right edge (the player), `up` where it stands at the left (Home). */
type Way = 'left' | 'up';
type Particle = {
  id: number;
  x: number;
  y: number;
  end: number;
  turn: number;
  delay: number;
  time: number;
};

const COUNT = 21;

/** Going up they spread this far to the right, and to the left as far as Home's edge lets them. */
const [RIGHT, LEFT] = [45, 24];

/** Where each heart flies, on its own arc, a little at random, and how high it is at the end. */
function flies(way: Way, i: number) {
  if (way === 'up') {
    const side = Math.random() * 2 - 1;
    const end = -(70 + Math.random() * 100);
    // Still rising as it fades.
    return { x: side * (side < 0 ? LEFT : RIGHT), y: end * 0.75, end };
  }
  const y = -(12 + Math.random() * 84) + (i % 2 ? 18 : 0);
  return { x: -(56 + Math.random() * 96), y, end: y + 22 };
}

function particles(seed: number, way: Way): Particle[] {
  return Array.from({ length: COUNT }, (_, i) => ({
    id: seed * 100 + i,
    ...flies(way, i),
    turn: Math.random() * 50 - 25,
    delay: i * 9 + Math.random() * 40,
    time: 720 + Math.random() * 360,
  }));
}

/**
 * A cannon of hearts for a like: small filled hearts (our heart, in `like` red) shoot out to the
 * left, or up like a small fountain (`way`), on scattered arcs, growing a little as they fade. Sits over the heart it fires from
 * (an absolutely positioned, centred layer that takes no taps). Bump `fire` to shoot once.
 * Nothing moves when Reduce Motion is on. Also the like's haptics (a firm tap, then a flurry).
 */
export function HeartBurst({ fire, way = 'left' }: { fire: number; way?: Way }) {
  const [bursts, setBursts] = useState<{ seed: number; list: Particle[] }[]>([]);
  const [shot, setShot] = useState(fire);
  if (fire !== shot) {
    setShot(fire);
    if (fire > 0) setBursts((b) => [...b, { seed: fire, list: particles(fire, way) }]);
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
  const still = useReducedMotion();
  useEffect(() => {
    if (still) return done.current();
    let alive = true;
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
    return () => {
      alive = false;
    };
  }, [t, list, still]);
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
                  outputRange: [0, p.y, p.end],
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
