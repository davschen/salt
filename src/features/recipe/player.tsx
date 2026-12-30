import { addToCalendar, useOnCalendar } from '@/lib/calendar-flow';
import { CommentsSheet } from '@/lib/comments-sheet';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useRouter, type Href } from 'expo-router';
import { Heart, Lock, MessageCircle, Pencil, Play, Send, Trash2 } from 'lucide-react-native';
import { useContext, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Reanimated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { previewEnd } from '../../../supabase/functions/_shared/preview';

import {
  canWatch,
  errorText,
  logEvent,
  useComments,
  useDeleteRecipe,
  useMe,
  type Recipe,
} from '@/data';
import { chapterAt, chapters, timecode } from '@/lib/chapters';
import { useNowPlaying } from '@/lib/now-playing';
import { openOver } from '@/lib/over-page';
import { go, type Showing } from '@/lib/recipe-layer';
import { safetyItems } from '@/lib/safety-flow';
import { loadStart, loadWhole, useClip } from '@/lib/use-clip';
import { CardDeclined, useChangeCard } from '@/lib/card-declined';
import { useFollow } from '@/lib/follow-flow';
import { useSignedIn } from '@/lib/use-signed-in';
import {
  ask,
  Avatar,
  Button,
  CalendarGlyph,
  ChapterBar,
  haptic,
  HeartBurst,
  Menu,
  OnVideo,
  Paywall,
  PlayBadge,
  Swap,
  Text,
  toast,
  Video,
} from '@/ui';

import { Credit } from './credit';
import { HostContext } from './host';
import { RailAction } from './rail-action';
import { SkipStill, useSince } from './skip-still';
import { StepWords } from './step-words';
import { HOLD, useHold } from './use-hold';

/** Watched this long, it isn't one they're swiping past. */
const STAY = 2000;

/**
 * A recipe is its video; the words ride on top. Full-screen player (always the dark token set)
 * with the creator and title, the playing chapter's line, the chapter bar, a side rail for like,
 * comments and save, and the recipe and comments in sheets. Paid recipes play their first
 * seconds free, then ask to subscribe.
 */
export function Player({
  recipe,
  active = true,
  preview = false,
  over = false,
  copy,
  untitled = false,
}: {
  recipe: Recipe;
  active?: boolean;
  /** Not published yet: it plays and looks the same, but there's nothing to like or cook. */
  preview?: boolean;
  /** The screen below draws the video: this one is see-through. */
  over?: boolean;
  /** Only a picture of a player that's elsewhere: its clip, and whether the whole step shows. */
  copy?: Showing;
  /** Its title flies by itself: only its place is here. */
  untitled?: boolean;
}) {
  const router = useRouter();
  const { focused, layer } = useContext(HostContext);
  const push = (href: Href) => go(router, href);
  const insets = useSafeAreaInsets();
  const guard = useSignedIn(recipe.id);
  const follow = useFollow();
  const me = useMe();
  const { data: comments = [] } = useComments(preview ? '' : recipe.id);
  // Carry on from the feed card (read once, when the player opens): its player, already playing,
  // so the video never stops; or at least where it had got to.
  const [handed] = useState(() => {
    const at = useNowPlaying.getState().startAt;
    return at?.recipeId === recipe.id ? at : null;
  });
  // Only once: the card may be gone by the next time this recipe comes by.
  useEffect(() => {
    if (!handed) return;
    return () => useNowPlaying.setState((s) => (s.startAt === handed ? { startAt: null } : s));
  }, [handed]);
  const parts = chapters(
    recipe.chapters.map((c) => c.start),
    recipe.media.duration,
    recipe.intro,
  );
  const locked = !canWatch(recipe, me);
  const paidFrom = previewEnd(recipe.media.duration);
  /** The end of what someone not subscribed gets. */
  const past = (t: number) => locked && t >= paidFrom - 0.3;
  const own = useClip(copy ? null : recipe.media, {
    // For a comment on a step it stands still there.
    autoplay: active && !handed?.about?.step,
    start: handed?.time ?? 0,
    borrow: copy ? undefined : handed?.player,
    // The chapter bar follows the clock by itself; only these two change anything else.
    redraw: (t) => `${chapterAt(parts, t)} ${past(t)}`,
  });
  const clip = copy?.clip ?? own;
  const scrim = useCSSVariable('--color-scrim') as string;
  const [sheet, setSheet] = useState<'comments' | null>(null);
  /** Opened for a comment: which one, and its step. Later they're all of the recipe's again. */
  const [about, setAbout] = useState(handed?.about);
  const [told] = useState(Boolean(about));
  useEffect(() => {
    if (!told) return;
    // Once the page is there: iOS doesn't put a sheet over one that's still coming.
    const id = setTimeout(() => setSheet('comments'), 500);
    return () => clearTimeout(id);
  }, [told]);
  const remove = useDeleteRecipe();
  const mine = Boolean(me.id) && recipe.creator.id === me.id;
  const { width } = useWindowDimensions();
  const [opened, setFullStep] = useState(false);
  const fullStep = copy?.full ?? opened;
  const [hearts, setHearts] = useState(0);

  const current = chapterAt(parts, clip.time);
  const part = parts[current];
  // At the paid mark. Someone not subscribed gets the preview only, which can end a moment
  // before the mark, so its end counts too.
  const gated = past(clip.time) || (locked && clip.ended);
  // Opened from a Home card already at its paid mark: the blur carries over, no fade in again.
  const [arrivedGated] = useState(gated && Boolean(handed?.player || copy));

  // Only the page on screen plays: pause when swiped away, play again when back.
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    if (active) clip.play();
    else clip.pause();
  }

  // A page over this one: the video waits under it, and goes on from there when you're back. Paused by you, it
  // stays so. `held`: it's waiting, so no play button on it.
  const [held, setHeld] = useState(false);
  const wait = () => {
    if (clip.paused || clip.ended || held) return;
    setHeld(true);
    clip.pause();
  };
  const [wasFocused, setWasFocused] = useState(focused);
  if (focused !== wasFocused) {
    setWasFocused(focused);
    if (!focused && active && !copy) wait();
    if (focused && held) {
      setHeld(false);
      clip.play();
    }
  }

  const show = active ? layer?.onShow : undefined;
  const title = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => show?.({ recipe, clip, full: fullStep, held, title }));

  // Stop at the end of the free preview.
  useEffect(() => {
    if (gated && clip.playing) clip.pause();
  }, [gated, clip]);

  // Skipping ahead: once someone has stayed a moment, the rest loads, so that jumps don't wait.
  const online = Boolean(recipe.media.uri?.startsWith('http'));
  const staying = useSince(active && online && !locked, STAY);
  const { player } = clip;
  const seconds = recipe.media.duration;
  useEffect(() => {
    if (!player || !staying) return;
    loadWhole(player, seconds, true);
    return () => loadWhole(player, seconds, false);
  }, [player, staying, seconds]);
  // Waiting its turn, it loads only its first seconds: there are two of them ahead.
  useEffect(() => {
    if (!player || active || !online || copy) return;
    loadStart(player, true);
    return () => loadStart(player, false);
  }, [player, active, online, copy]);
  const waitsFor = clip.coming?.waits && !gated && !clip.scrubbing ? clip.coming.to : null;
  const shimmer = useSince(waitsFor !== null, 300);

  const { gesture, rest, holding, fast } = useHold(clip, active && !gated && !clip.scrubbing);

  const liked = me.liked.includes(recipe.id);
  const planned = useOnCalendar(recipe.id);
  const following = me.following.includes(recipe.creator.id);
  const card = useChangeCard(recipe.creator.id);
  const toSubscribe = guard(() => push(`/subscribe/${recipe.creator.id}?recipe=${recipe.id}`));
  const subscribe = card.unpaid ? () => void card.change() : toSubscribe;
  const confirmDelete = () =>
    ask(
      'Delete this recipe?',
      'The video, chapters, likes and comments go with it. This can’t be undone.',
      [
        {
          ...{ label: 'Delete', loses: true },
          // Leave at once; the recipe disappears from every list straight away and the delete
          // finishes in the background (if it fails, it comes back and you're told).
          onPress: () => {
            haptic('warning');
            if (layer) layer.close(true);
            else if (router.canGoBack()) router.back();
            else router.replace('/');
            remove.mutate(recipe.id, {
              onError: (e) => {
                logEvent('error', 'recipe', `delete failed: ${errorText(e)}`);
                toast('Couldn’t delete. Check your connection and try again');
              },
            });
          },
        },
      ],
    );
  // Under a finger on the chapter bar, which no other swipe may take over.
  const hold = (scrubbing: boolean) => useNowPlaying.setState({ scrubbing });
  useEffect(() => () => useNowPlaying.setState({ scrubbing: false }), []);
  const letGo = (t: number) => {
    hold(false);
    clip.scrub.end(t);
  };
  const seek = (t: number) => {
    clip.seek(locked ? Math.min(t, paidFrom - 0.1) : t);
    setSheet(null);
  };
  // Cook mode and editing stop it right at the tap; any other page once it's over it.
  const cover = (href: Href) => {
    wait();
    push(href);
  };
  const startCooking = () => cover(`/cook/${recipe.id}`);
  const chapterBack = () => seek(parts[Math.max(0, current - 1)]?.start ?? 0);
  // Past the last chapter there's nowhere to go.
  const chapterOn = () => {
    if (current < parts.length - 1) seek(parts[current + 1].start);
  };

  return (
    <>
      <OnVideo>
        <View className={over ? 'flex-1' : 'flex-1 bg-background'}>
          {/* Tap the left fifth for the chapter before, the right fifth for the next one, and the
              middle to pause or play. */}
          <GestureDetector gesture={gesture()}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Play or pause"
              // A hold is its own thing (`useHold`), so letting go of one isn't a tap.
              delayLongPress={HOLD}
              onLongPress={() => {}}
              accessibilityActions={[
                { name: 'previous', label: 'Previous chapter' },
                { name: 'next', label: 'Next chapter' },
              ]}
              onAccessibilityAction={(e) =>
                e.nativeEvent.actionName === 'previous' ? chapterBack() : chapterOn()
              }
              onPress={(e) => {
                const x = e.nativeEvent.locationX;
                if (x < width / 5) {
                  haptic('select');
                  chapterBack();
                } else if (x > (width * 4) / 5) {
                  haptic('select');
                  chapterOn();
                } else {
                  haptic('tap');
                  clip.toggle();
                }
              }}
              className="absolute inset-0">
              {over ? null : (
                <Video
                  player={clip.player}
                  poster={recipe.media.poster}
                  drawn={Boolean(handed?.player || copy)}
                  wait={!clip.there}
                />
              )}
            </Pressable>
          </GestureDetector>
          {online ? (
            <SkipStill recipe={recipe} to={waitsFor} pictures={active && !locked && !preview} />
          ) : null}
          <Reanimated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, rest]}>
            <View pointerEvents="none" className="absolute inset-x-0 top-[34%] items-center">
              <PlayBadge
                visible={
                  (clip.paused || clip.ended) && !gated && !clip.scrubbing && !(copy?.held ?? held)
                }
              />
            </View>
            <LinearGradient
              pointerEvents="none"
              colors={[`${scrim}00`, `${scrim}B3`, `${scrim}F0`]}
              locations={[0, 0.34, 1]}
              style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '62%' }}
            />

            {/* Under the way back. */}
            {preview || recipe.access !== 'paid' ? null : (
              <View
                pointerEvents="box-none"
                className="absolute inset-x-5"
                style={{ top: insets.top + 56 }}>
                <CardDeclined
                  watching
                  creator={recipe.creator}
                  className="rounded-lg bg-glass-dark py-2.5 pr-2.5 pl-4"
                />
              </View>
            )}

            {/* While the paywall is up, only the video and the way back stay. */}
            {gated ? null : (
              <>
                <View
                  pointerEvents="box-none"
                  className="absolute inset-x-0 bottom-0 gap-3 px-5"
                  style={{ paddingBottom: insets.bottom + 16 }}>
                  {/* Spacing on video (design system 14): 12 between every block of this stack;
                    4 inside the chapter line. The rail sits beside the title, chapter line and
                    creator, its bottom level with the creator row. */}
                  <View pointerEvents="box-none" className="flex-row items-end gap-3">
                    <View pointerEvents="box-none" className="flex-1 gap-3">
                      {/* The full recipe (ingredients, every step) lives in cook mode. Locked
                        until you subscribe. */}
                      {/* 12 + 18: caps start at the top of their line, so the gap you see above
                        the title matches the one below it (about 29). */}
                      <View
                        pointerEvents="box-none"
                        className="items-start"
                        style={{ marginBottom: 18 }}>
                        <Button
                          size="sm"
                          label="Start cooking"
                          icon={locked ? Lock : Play}
                          onPress={preview ? undefined : locked ? subscribe : startCooking}
                        />
                      </View>
                      <GestureDetector gesture={gesture()}>
                        <View className="gap-3">
                          <View
                            ref={title}
                            collapsable={false}
                            onLayout={active ? layer?.onTitle : undefined}
                            className={untitled ? 'opacity-0' : ''}>
                            <Text variant="title">{recipe.title}</Text>
                          </View>

                          {/* Tap the step to read it in full; tap again for two lines. A locked recipe
                        without an intro has no words to show but what it is. */}
                          {part ? null : (
                            <Text variant="subheading" numberOfLines={2} className="min-h-16">
                              {recipe.description}
                            </Text>
                          )}
                          {part ? (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={[part.name, recipe.chapters[current]?.text]
                                .filter(Boolean)
                                .join('. ')}
                              accessibilityHint={fullStep ? 'Shows less' : 'Shows the whole step'}
                              accessibilityState={{ expanded: fullStep }}
                              accessibilityLiveRegion="polite"
                              delayLongPress={HOLD}
                              onLongPress={() => {}}
                              onPress={() => {
                                setFullStep((f) => !f);
                              }}
                              className="min-h-16">
                              {/* A new step swaps in like cook mode's: blur, fade and a slide. */}
                              <Swap
                                value={current}
                                // Two lines are always the same height; the whole step may not be.
                                glide={fullStep}
                                render={(i) => (
                                  <View className="gap-1">
                                    <Text variant="caption" tone="muted" className="font-label">
                                      {parts[i]?.name}
                                    </Text>
                                    <StepWords
                                      key={i}
                                      text={recipe.chapters[i]?.text ?? ''}
                                      open={fullStep}
                                    />
                                  </View>
                                )}
                              />
                            </Pressable>
                          ) : null}
                        </View>
                      </GestureDetector>

                      {/* The creator and any video credit, bottom-aligned with the rail beside. */}
                      <View className="flex-row items-center gap-2.5">
                        <Pressable
                          accessibilityRole="link"
                          accessibilityLabel={`${recipe.creator.name}'s page`}
                          disabled={preview}
                          onPress={() => openOver(recipe.creator.id)}
                          className="shrink flex-row items-center gap-2.5">
                          <Avatar name={recipe.creator.name} size="sm" />
                          <Text variant="label" numberOfLines={1} className="shrink">
                            {recipe.creator.name}
                          </Text>
                        </Pressable>
                        {recipe.creator.id === me.id ||
                        me.subscriptions.includes(recipe.creator.id) ? null : (
                          <Button
                            size="sm"
                            label={following ? 'Following' : 'Follow'}
                            accessibilityState={{ selected: following }}
                            variant={following ? 'primary' : 'secondary'}
                            onPress={guard(() => follow(recipe.creator.id))}
                          />
                        )}
                      </View>
                      {recipe.takenDown === undefined ? null : (
                        <Text variant="label">
                          {`Salt took this down${recipe.takenDown ? `: ${recipe.takenDown}` : ''}. Only you see it.`}
                        </Text>
                      )}
                      {recipe.credit ? <Credit>{recipe.credit}</Credit> : null}
                    </View>
                    <View className="gap-4" pointerEvents={preview ? 'none' : 'auto'}>
                      <RailAction
                        icon={Heart}
                        label={liked ? 'Unlike' : 'Like'}
                        count={recipe.likes + (liked ? 1 : 0)}
                        on={liked}
                        onTone="like"
                        overlay={<HeartBurst fire={hearts} />}
                        // Liking is felt through the burst; unliking is a plain tick.
                        haptic={liked ? 'select' : null}
                        onPress={guard(() => {
                          if (!liked) setHearts((n) => n + 1);
                          me.toggle('liked', recipe.id);
                        })}
                      />
                      <RailAction
                        icon={MessageCircle}
                        label="Comments"
                        count={comments.length}
                        onPress={() => {
                          setAbout(undefined);
                          setSheet('comments');
                        }}
                      />
                      <RailAction
                        icon={CalendarGlyph}
                        label={
                          locked
                            ? 'Add to calendar (subscribers only)'
                            : planned
                              ? 'On your calendar'
                              : 'Add to calendar'
                        }
                        on={planned}
                        tone={locked ? 'subtle' : 'text'}
                        haptic={null}
                        onPress={guard(() =>
                          haptic(addToCalendar(recipe) === 'locked' ? 'warning' : 'select'),
                        )}
                      />
                      {/* The share sheet; the link joins the message once recipe web pages exist. */}
                      <RailAction
                        icon={Send}
                        label="Share"
                        onPress={() =>
                          Share.share({
                            message: `${recipe.title} by ${recipe.creator.name} on Salt`,
                          })
                        }
                      />
                      {/* Your own recipe: edit or delete it. */}
                      {mine ? (
                        <Menu
                          variant="rail"
                          still={Boolean(copy)}
                          label="Recipe options"
                          items={[
                            {
                              icon: Pencil,
                              symbol: 'pencil',
                              label: 'Edit',
                              onPress: () => cover(`/create/overview?edit=${recipe.id}`),
                            },
                            {
                              icon: Trash2,
                              symbol: 'trash',
                              label: 'Delete recipe',
                              tone: 'danger',
                              onPress: confirmDelete,
                            },
                          ]}
                        />
                      ) : preview ? null : (
                        // Someone else's: report it, or block them.
                        <Menu
                          variant="rail"
                          still={Boolean(copy)}
                          label="Recipe options"
                          items={safetyItems(
                            { kind: 'recipe', id: recipe.id, who: recipe.creator },
                            guard,
                          )}
                        />
                      )}
                    </View>
                  </View>

                  <ChapterBar
                    spans={part ? parts.map((p) => p.end - p.start) : [clip.duration]}
                    current={current}
                    clock={clip.clock}
                    loading={shimmer}
                    scrub={{
                      room: 'below',
                      onStart: () => {
                        hold(true);
                        clip.scrub.start();
                      },
                      // Past the end of the preview is the same as reaching it.
                      onMove: (t) => (past(t) ? letGo(paidFrom - 0.1) : clip.scrub.to(t)),
                      onEnd: (t) => letGo(past(t) ? paidFrom - 0.1 : t),
                      label: (t) =>
                        [parts[chapterAt(parts, t)]?.name, timecode(t)].filter(Boolean).join(' · '),
                    }}
                  />
                </View>
              </>
            )}
          </Reanimated.View>
          {/* The only thing that stays, while you hold a side. */}
          {fast ? (
            <View
              pointerEvents="none"
              className="absolute inset-x-0 items-center"
              style={{ top: insets.top + 8 }}>
              <View className="rounded-full bg-scrim/60 px-3 py-1.5">
                <Text variant="label">2×</Text>
              </View>
            </View>
          ) : null}
          {over || layer || !holding ? null : (
            <Stack.Screen options={{ headerBackVisible: false }} />
          )}

          {gated ? (
            <Paywall
              already={arrivedGated}
              creator={recipe.creator}
              price={recipe.creator.price}
              onSubscribe={subscribe}
              card={card.unpaid ? card : undefined}
              onPage={() => openOver(recipe.creator.id)}
            />
          ) : null}
        </View>
      </OnVideo>

      {/* Sheets follow the app theme, so they sit outside OnVideo. */}
      {preview || copy ? null : (
        <CommentsSheet
          recipeId={recipe.id}
          {...about}
          onMoment={(t) => {
            seek(t);
            clip.play();
          }}
          open={sheet === 'comments'}
          onClose={() => setSheet(null)}
        />
      )}
    </>
  );
}
