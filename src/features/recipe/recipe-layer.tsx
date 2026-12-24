import { usePathname } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useRecipe, type Recipe } from '@/data';
import {
  edgesAt,
  fadeAt,
  flightDrag,
  flyHome,
  frameAt,
  GROW,
  insideAt,
  looseAt,
  lowerAt,
  makeFlight,
  wholeOf,
} from '@/lib/flight';
import { FlyingVideo } from '@/lib/flying-video';
import { useNowPlaying } from '@/lib/now-playing';
import { phoneCorner } from '@/lib/phone-corners';
import {
  changeLayer,
  dropLayer,
  isWhole,
  playerIn,
  shapeOf,
  showing,
  spotOf,
  useLayers,
  type Layer,
  type Opened,
  type Showing,
} from '@/lib/recipe-layer';
import { NativeIconButton, OnVideo, useReducedMotion, Video } from '@/ui';

import { HostContext } from './host';
import { Pages } from './recipe-feed';

/** How long the picture may wait for the video's first frame before it grows. */
const DRAW = 120;
/** From all the way there, until the page's own video takes over. */
const TAKE_OVER = 200;
const FADE = 120;

/** Mounted once at the root, over the stack: recipes opened from their pictures (`openRecipe`). */
export function RecipeLayers() {
  const layers = useLayers((s) => s.layers);
  return layers.map((layer) => <Flying key={layer.n} layer={layer} />);
}

function Flying({ layer }: { layer: Layer }) {
  const { n, page, state, away, at, picture, moved } = layer;
  const pathname = usePathname();
  const [base] = useState(pathname);
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const { width, height } = screen;
  const still = useReducedMotion();
  const scrubbing = useNowPlaying((s) => s.scrubbing);
  const holding = useNowPlaying((s) => s.holding);
  const [flight] = useState(makeFlight);
  const { grown, loose, placed, gone } = flight;
  const spot = useSharedValue(layer.spot);
  const seen = useSharedValue(0);
  const covered = useSharedValue(0);
  const arrived = useSharedValue(0);
  /** The page with the words, once the picture is on its way; and the picture, once it's there. */
  const [ready, setReady] = useState(false);
  const [full, setFull] = useState(false);
  /** The video that flies: the one of the page you're looking at. */
  const [video, setVideo] = useState<{ recipe: Opened; player: Layer['player']; shape: number }>({
    ...{ recipe: layer.recipe, player: layer.player, shape: layer.shape },
  });
  const focused = away === 'no' && pathname === base;
  // From a notification it's only a picture, until the recipe is in.
  const { data } = useRecipe(layer.recipe.id);
  const recipe = isWhole(layer.recipe) ? layer.recipe : data;

  const started = useRef(false);
  const start = useCallback(() => {
    if (started.current) return;
    started.current = true;
    seen.set(still ? withTiming(1, { duration: FADE * 2 }) : 1);
    grown.set(withTiming(1, { duration: still ? 0 : GROW }, () => scheduleOnRN(setFull, true)));
  }, [grown, seen, still]);
  useEffect(() => {
    const id = setTimeout(start, DRAW);
    return () => clearTimeout(id);
  }, [start]);
  // The words are drawn while the picture waits for the video's first frame, so they grow with it.
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);
  useEffect(() => {
    if (ready) arrived.set(withTiming(1, { duration: 180 }));
  }, [ready, arrived]);
  useEffect(() => {
    if (!ready || !full || !recipe) return;
    const id = setTimeout(() => {
      covered.set(1);
      changeLayer(n, { state: 'open' });
    }, TAKE_OVER);
    return () => clearTimeout(id);
  }, [ready, full, covered, n, recipe]);

  /** Finds the picture to go home to. */
  const aim = useCallback(async () => {
    const found = await spotOf(page, picture);
    const there = Boolean(
      found && found.y > 0 && found.y < height && found.x > 0 && found.x < width,
    );
    if (found && there) spot.set(found);
    placed.set(there && !still);
  }, [page, picture, height, width, spot, placed, still]);
  // Swiped to another video: its page scrolls to its picture meanwhile.
  useEffect(() => {
    if (!moved) return;
    placed.set(false);
    const looks = [150, 500, 1200].map((ms) => setTimeout(() => void aim(), ms));
    return () => looks.forEach(clearTimeout);
  }, [moved, aim, placed]);

  const leaving = useCallback(() => {
    covered.set(0);
    changeLayer(n, { state: 'leaving' });
    // Another picture's own video goes on from here.
    const own = playerIn(page, picture);
    if (own && video.player && own !== video.player) own.currentTime = video.player.currentTime;
  }, [covered, n, page, picture, video.player]);
  const landed = useCallback(() => {
    changeLayer(n, { state: 'landed' });
    seen.set(withTiming(0, { duration: FADE }));
    setTimeout(() => dropLayer(n), FADE + 20);
  }, [n, seen]);
  /** Also while the recipe is still loading, or never comes. */
  const closes = state === 'open' || (state === 'growing' && full);
  const close = async (nowhere = false) => {
    if (!closes) return;
    if (nowhere) placed.set(false);
    else await aim();
    leaving();
    flyHome(flight, landed, still);
  };
  useEffect(() => {
    if (!focused) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      void close();
      return true;
    });
    return () => back.remove();
  });

  useEffect(() => {
    if (away === 'back' && pathname === base) changeLayer(n, { away: 'no' });
    // Something else took over the page underneath (a notification, a tab).
    if (away === 'no' && pathname !== base && !pathname.startsWith('/cook/')) dropLayer(n);
  }, [away, pathname, base, n]);

  const drag = (down: boolean) =>
    flightDrag(flight, {
      enabled: state === 'open' && focused && !scrubbing,
      ...{ down, width },
      onStart: () => {
        'worklet';
        covered.set(0);
        scheduleOnRN(aim);
      },
      onStay: () => {
        'worklet';
        covered.set(1);
      },
      ...{ onHome: leaving, onLanded: landed },
    });
  const onPage = (recipe: Recipe) => {
    if (recipe.id === at) return;
    changeLayer(n, {
      ...{ at: recipe.id, moved: true },
      picture: recipe.id === layer.recipe.id ? layer.from : recipe.id,
    });
    void shapeOf(recipe, null).then((shape) =>
      setVideo((v) => (v.recipe.id === recipe.id ? { ...v, shape } : v)),
    );
  };
  const onShow = (now: Showing) => {
    showing.set(n, now);
    const { recipe } = now;
    const { player } = now.clip;
    setVideo((v) =>
      v.recipe.id === recipe.id && v.player === player ? v : { ...v, recipe, player },
    );
  };

  const whole = wholeOf(video.shape, screen);
  const corner = phoneCorner(screen);
  const stage = useAnimatedStyle(() => looseAt(loose.x.get(), loose.y.get(), loose.scale.get()));
  const frame = useAnimatedStyle(() =>
    // At rest it's simply the screen: its corners are the phone's to cut.
    frameAt(grown.get(), spot.get(), screen, covered.get() ? 0 : corner),
  );
  const lower = useAnimatedStyle(() =>
    lowerAt(grown.get(), spot.get(), screen, covered.get() ? 0 : corner),
  );
  const inside = useAnimatedStyle(() => insideAt(grown.get(), spot.get(), screen, whole));
  const words = useAnimatedStyle(() => ({ opacity: fadeAt(grown.get()) }));
  const arrive = useAnimatedStyle(() => ({ opacity: arrived.get() }));
  const edges = useAnimatedStyle(() => ({
    opacity: arrived.get() * edgesAt(grown.get(), loose.scale.get()),
  }));
  const all = useAnimatedStyle(() => ({ opacity: seen.get() * (1 - gone.get()) }));
  const behind = useAnimatedStyle(() => ({ opacity: covered.get() }));
  const usable = state === 'open' && away === 'no';

  return (
    <View
      accessibilityViewIsModal={usable}
      pointerEvents={away === 'away' || state === 'landed' ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, { opacity: away === 'away' ? 0 : 1 }]}>
      <Animated.View style={[StyleSheet.absoluteFill, all]}>
        <OnVideo>
          <FlyingVideo
            {...{ screen, whole, stage, frame, lower, inside }}
            video={
              <Video
                player={video.player}
                poster={video.recipe.media.poster}
                drawn={Boolean(layer.player)}
                onDrawn={start}
              />
            }>
            <Animated.View
              pointerEvents="none"
              className="bg-scrim"
              style={[StyleSheet.absoluteFill, behind]}
            />
            <Animated.View
              pointerEvents={usable ? 'auto' : 'none'}
              style={[StyleSheet.absoluteFill, words]}>
              <Animated.View style={[{ flex: 1 }, arrive]}>
                {ready && recipe ? (
                  <HostContext.Provider
                    value={{
                      focused: usable && focused,
                      layer: {
                        ...{ covered, drag, onPage, onShow, only: state === 'growing' },
                        close: (g) => void close(g),
                      },
                    }}>
                    <Pages recipe={recipe} />
                  </HostContext.Provider>
                ) : null}
              </Animated.View>
            </Animated.View>
          </FlyingVideo>
          {holding ? null : (
            <Animated.View
              pointerEvents={closes && away === 'no' ? 'auto' : 'none'}
              className="absolute left-4"
              style={[{ top: insets.top }, edges]}>
              <NativeIconButton
                symbol="chevron.backward"
                icon={ChevronLeft}
                label="Back"
                dark
                onPress={() => void close()}
              />
            </Animated.View>
          )}
        </OnVideo>
      </Animated.View>
    </View>
  );
}
