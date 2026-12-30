import { usePathname } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { allDone, logEvent, underWay, useRecipe, type Recipe } from '@/data';
import {
  edgesAt,
  fadeAt,
  flightDrag,
  flyHome,
  frameAt,
  GROW,
  insideAt,
  lateFadeAt,
  looseAt,
  lowerAt,
  makeFlight,
  titleAt,
  turnedAt,
  wholeOf,
  type Ways,
} from '@/lib/flight';
import { FlyingVideo } from '@/lib/flying-video';
import { useNowPlaying } from '@/lib/now-playing';
import { phoneCorner } from '@/lib/phone-corners';
import { usePlayerGone, withPlayer } from '@/lib/players';
import {
  changeLayer,
  dropLayer,
  isWhole,
  layerNow,
  playerIn,
  shapeOf,
  showing,
  spotOf,
  titleIn,
  titleOf,
  useCovered,
  useLayers,
  useOvers,
  type Layer,
  type Opened,
  type Showing,
  type Title,
} from '@/lib/recipe-layer';
import { NativeIconButton, OnVideo, Text, useReducedMotion, Video } from '@/ui';

import { HostContext } from './host';
import { OverCreator } from './over-creator';
import { Player } from './player';
import { Pages } from './recipe-feed';

/** How long the picture may wait for the video's first frame before it grows. */
const DRAW = 120;
/** From all the way there, until the page's own video takes over. */
const TAKE_OVER = 200;
const FADE = 120;
/** The player's title, in points (`title`). */
const TITLE = 44;
/** After something moved in the player (the whole step opened), until it stands still. */
const STILL = 400;
/** Longer than any way home: after this it's gone anyway, and we hear of it. */
const LOST = 2000;
const TOP_LEFT = { position: 'absolute', top: 0, left: 0, transformOrigin: 'left top' } as const;
/** For the copy: a page nobody is on. */
const UNDER = { focused: false };
/** What makes the copy look different. The rest it follows by itself (`clip.clock`). */
const lookOf = ({ recipe, clip, full }: Showing) =>
  [recipe.id, full, clip.time, clip.duration, clip.paused, clip.ended].join(' ');

/**
 * Mounted once at the root, over the stack: recipes opened from their pictures (`openRecipe`), and creators' pages
 * opened from those (`over-page.ts`).
 */
export function RecipeLayers() {
  const layers = useLayers((s) => s.layers);
  const pages = useOvers((s) => s.pages);
  return [...layers, ...pages]
    .sort((a, b) => a.n - b.n)
    .map((each) =>
      'creatorId' in each ? (
        <OverCreator key={each.n} over={each} />
      ) : (
        <Flying key={each.n} layer={each} />
      ),
    );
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
  /** You flipped on, and the feed hasn't stood still since: what would fly is still the video before. */
  const behind = useSharedValue(false);
  const held = useSharedValue(false);
  const settle = useRef(() => {});
  const flips = useRef(0);
  /** The page with the words, once the picture is on its way; and the picture, once it's there. */
  const [ready, setReady] = useState(false);
  const [full, setFull] = useState(false);
  /** The video that flies: the one of the page you're looking at. */
  const [video, setVideo] = useState<{ recipe: Opened; player: Layer['player']; shape: number }>({
    ...{ recipe: layer.recipe, player: layer.player, shape: layer.shape },
  });
  const under = useCovered(n);
  const focused = away === 'no' && pathname === base && !under;
  // From a notification it's only a picture, until the recipe is in.
  const { data } = useRecipe(layer.recipe.id);
  const recipe = isWhole(layer.recipe) ? layer.recipe : data;

  /** The title that flies: how it looks by the picture, and how wide it is in the player. */
  const [title, setTitle] = useState<Title | null>(still ? null : layer.title);
  const [wide, setWide] = useState(0);
  const from = useSharedValue({ x: title?.x ?? 0, y: title?.y ?? 0, size: title?.size ?? TITLE });
  const to = useSharedValue({ x: 0, y: 0, size: TITLE });

  /** The video has a frame up, and the title knows where it goes. */
  const drawn = useRef(false);
  const goal = useRef(false);
  const started = useRef(false);
  const start = useCallback(() => {
    if (started.current) return;
    started.current = true;
    // Nowhere to go in time: this once it only fades, with the other words.
    if (goal.current) changeLayer(n, { titled: true });
    else setTitle(null);
    seen.set(still ? withTiming(1, { duration: FADE * 2 }) : 1);
    grown.set(withTiming(1, { duration: still ? 0 : GROW }, () => scheduleOnRN(setFull, true)));
  }, [grown, seen, still, n]);
  const flies = Boolean(title);
  const begin = () => {
    if (drawn.current && (goal.current || !flies)) start();
  };
  /** Where the title is in the player. */
  const aimTitle = useCallback(async () => {
    const found = await titleIn(showing.get(n));
    if (!found) return;
    to.set({ x: found.x, y: found.y, size: TITLE });
    setWide(found.w);
    goal.current = true;
  }, [n, to]);
  useEffect(() => {
    const id = setTimeout(start, DRAW);
    return () => clearTimeout(id);
  }, [start]);
  // The words are drawn while the picture waits for the video's first frame, so they grow with it.
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);
  /** What the page shows, drawn again on the video that flies. */
  const [copy, setCopy] = useState<Showing | null>(null);
  // Its page is gone (you flipped on), and the player with it: the poster stands in.
  usePlayerGone((gone) => {
    setVideo((v) => (v.player === gone ? { ...v, player: null } : v));
    setCopy((c) => (c?.clip.player === gone ? null : c));
  });
  const copied = Boolean(copy);
  useEffect(() => {
    if (copied) arrived.set(withTiming(1, { duration: 180 }));
  }, [copied, arrived]);
  useEffect(() => {
    if (!ready || !full || !recipe) return;
    const id = setTimeout(() => {
      covered.set(1);
      changeLayer(n, { state: 'open' });
    }, TAKE_OVER);
    return () => clearTimeout(id);
  }, [ready, full, covered, n, recipe]);

  /** Finds the picture to go home to, and the title by it. */
  const aim = useCallback(async () => {
    // As it is now: the feed may just have settled on another video.
    const { picture } = layerNow(n) ?? layer;
    const [found, by] = await Promise.all([
      spotOf(page, picture),
      titleOf(page, picture),
      aimTitle(),
    ]);
    const there = Boolean(
      found && found.y > 0 && found.y < height && found.x > 0 && found.x < width,
    );
    if (found && there) spot.set(found);
    placed.set(there && !still);
    const flown = there && !still && goal.current ? by : null;
    if (flown) from.set({ x: flown.x, y: flown.y, size: flown.size });
    setTitle((was) => (was && flown && was.words === flown.words ? was : flown));
    changeLayer(n, { titled: Boolean(flown) });
    // `layer` only stands in for itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, height, width, spot, placed, still, n, from, aimTitle]);
  // It may have moved in the player since: the step under it opened, say.
  useEffect(() => {
    if (!copy) return;
    const id = setTimeout(() => void aimTitle(), STILL);
    return () => clearTimeout(id);
  }, [copy, aimTitle]);
  // Swiped to another video: its page scrolls to its picture meanwhile.
  useEffect(() => {
    if (!moved) return;
    placed.set(false);
    const looks = [150, 500, 1200].map((ms) => setTimeout(() => void aim(), ms));
    return () => looks.forEach(clearTimeout);
  }, [moved, picture, aim, placed]);

  const leaving = useCallback(() => {
    // Flicked away before the drag had caught up.
    if (behind.get()) settle.current();
    covered.set(0);
    changeLayer(n, { state: 'leaving' });
    void underWay(`closing a video, after ${flips.current} flips`);
    // Another picture's own video goes on from here.
    const own = playerIn(page, layerNow(n)?.picture ?? '');
    const { player } = showing.get(n)?.clip ?? {};
    if (!own || !player || own === player) return;
    const t = withPlayer(player, (p) => p.currentTime);
    if (t !== undefined)
      withPlayer(own, (p) => {
        p.currentTime = t;
      });
  }, [covered, n, page, behind]);
  /** The feed settles at once, and what flies home is drawn as the video that's there. */
  const catchUp = async () => {
    settle.current();
    await new Promise((drawn) =>
      requestAnimationFrame(() => requestAnimationFrame(() => drawn(null))),
    );
  };
  const leaves = state === 'leaving';
  useEffect(() => {
    if (!leaves) return;
    const id = setTimeout(() => {
      logEvent('error', 'flight', 'never came home');
      dropLayer(n);
    }, LOST);
    return () => {
      clearTimeout(id);
      void allDone();
    };
  }, [leaves, n]);
  const landed = useCallback(() => {
    changeLayer(n, { state: 'landed' });
    seen.set(withTiming(0, { duration: FADE }));
    setTimeout(() => dropLayer(n), FADE + 20);
  }, [n, seen]);
  /** Also while the recipe is still loading, or never comes. */
  const closes = state === 'open' || (state === 'growing' && full);
  const close = async (nowhere = false) => {
    if (!closes) return;
    if (behind.get()) await catchUp();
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

  const late = async () => {
    await catchUp();
    if (held.get()) covered.set(0);
    await aim();
  };
  const drag = (ways: Ways) =>
    flightDrag(flight, {
      enabled: state === 'open' && focused && !scrubbing,
      ...{ ways, width },
      onStart: () => {
        'worklet';
        held.set(true);
        if (behind.get()) return scheduleOnRN(late);
        covered.set(0);
        scheduleOnRN(aim);
      },
      onStay: () => {
        'worklet';
        held.set(false);
        covered.set(1);
      },
      ...{ onHome: leaving, onLanded: landed },
    });
  /** The video that flies and its copy: what the page shows. */
  const draw = (now: Showing) => {
    const { recipe, clip } = now;
    setCopy((was) => (was && lookOf(was) === lookOf(now) ? was : now));
    setVideo((v) =>
      v.recipe.id === recipe.id && v.player === clip.player
        ? v
        : { ...v, recipe, player: clip.player },
    );
  };
  /** Stopped on another video. */
  const onPage = (recipe: Recipe) => {
    if (recipe.id === at) return;
    changeLayer(n, {
      ...{ at: recipe.id, moved: true },
      picture: recipe.id === layer.recipe.id ? layer.from : recipe.id,
    });
    const now = showing.get(n);
    if (now?.recipe.id === recipe.id) draw(now);
    behind.set(false);
    void shapeOf(recipe, null).then((shape) =>
      setVideo((v) => (v.recipe.id === recipe.id ? { ...v, shape } : v)),
    );
  };
  const settleBy = (by: () => void) => {
    settle.current = by;
  };
  const onShow = (now: Showing) => {
    const before = showing.get(n);
    if (before && before.recipe.id !== now.recipe.id) flips.current += 1;
    showing.set(n, now);
    const late = now.recipe.id !== layerNow(n)?.at;
    behind.set(late);
    // Not to the picture of the one before.
    if (late) placed.set(false);
    // Another video, still on its way in: drawing it here too would make the swipe snag.
    if (now.recipe.id === layerNow(n)?.at) draw(now);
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
  const words = useAnimatedStyle(() => ({
    opacity: arrived.get() * (flies ? lateFadeAt(grown.get()) : fadeAt(grown.get())),
  }));
  const mine = useAnimatedStyle(() =>
    titleAt(grown.get(), from.get(), to.get(), title?.size ?? TITLE),
  );
  const players = useAnimatedStyle(() => titleAt(grown.get(), from.get(), to.get(), TITLE));
  const before = useAnimatedStyle(() => ({
    opacity: 1 - turnedAt(grown.get(), from.get(), to.get(), spot.get(), screen),
  }));
  const after = useAnimatedStyle(() => ({
    opacity: turnedAt(grown.get(), from.get(), to.get(), spot.get(), screen),
  }));
  const edges = useAnimatedStyle(() => ({
    opacity: arrived.get() * edgesAt(grown.get(), loose.scale.get()),
  }));
  const all = useAnimatedStyle(() => ({ opacity: seen.get() * (1 - gone.get()) }));
  const there = useAnimatedStyle(() => ({ opacity: covered.get() }));
  const usable = state === 'open' && away === 'no' && !under;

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
                onDrawn={() => {
                  drawn.current = true;
                  begin();
                }}
              />
            }>
            {copy ? (
              <Animated.View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                aria-hidden
                style={[StyleSheet.absoluteFill, words]}>
                <HostContext.Provider value={UNDER}>
                  <Player recipe={copy.recipe} copy={copy} over active={false} untitled={flies} />
                </HostContext.Provider>
              </Animated.View>
            ) : null}
          </FlyingVideo>
        </OnVideo>
        {title ? (
          // On the video in your hand, and off to its place by the picture when you let go.
          <Animated.View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            aria-hidden
            style={[StyleSheet.absoluteFill, stage]}>
            <Animated.View style={[TOP_LEFT, { width: title.w }, mine]}>
              <Animated.View style={before}>
                {title.onVideo ? <OnVideo>{title.words}</OnVideo> : title.words}
              </Animated.View>
            </Animated.View>
            {copy && wide ? (
              <OnVideo>
                <Animated.View style={[TOP_LEFT, { width: wide }, players]}>
                  <Animated.View style={after}>
                    <Text variant="title">{copy.recipe.title}</Text>
                  </Animated.View>
                </Animated.View>
              </OnVideo>
            ) : null}
          </Animated.View>
        ) : null}
        <OnVideo>
          {/* What you use, once it's there. It never moves: a native pager and menus that did hung the app
              (2026-12-23). On its way and in your hand, the copy of it above is what you see. */}
          <Animated.View
            pointerEvents={usable ? 'auto' : 'none'}
            style={[StyleSheet.absoluteFill, there]}>
            <View className="absolute inset-0 bg-scrim" />
            {ready && recipe ? (
              <HostContext.Provider
                value={{
                  focused: usable && focused,
                  layer: {
                    ...{
                      drag,
                      onPage,
                      onShow,
                      settleBy,
                      only: state === 'growing',
                      feed: page === 'home',
                    },
                    onTitle: () => void aimTitle().then(begin),
                    close: (g) => void close(g),
                  },
                }}>
                <Pages recipe={recipe} />
              </HostContext.Provider>
            ) : null}
          </Animated.View>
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
