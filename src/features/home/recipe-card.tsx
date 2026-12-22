import {
  CookingPot,
  Heart,
  Lock,
  LockOpen,
  MessageCircle,
  Pencil,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import { Link, useRouter } from 'expo-router';
import type { VideoPlayer } from 'expo-video';
import { useRef, useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';

import {
  canWatch,
  errorText,
  logEvent,
  useComments,
  useDeleteRecipe,
  useMe,
  usePendingUpload,
  type Recipe,
} from '@/data';
import { useCommentsFlow } from '@/lib/comments-flow';
import { useEditFlow } from '@/lib/edit-flow';
import { chapters } from '@/lib/chapters';
import { timeAgo } from '@/lib/time';
import { useFollow } from '@/lib/follow-flow';
import { useNowPlaying } from '@/lib/now-playing';
import { useSignedIn } from '@/lib/use-signed-in';
import { addToCalendar, useOnCalendar } from '@/lib/calendar-flow';
import {
  Avatar,
  Badge,
  Button,
  CalendarGlyph,
  haptic,
  HeartBurst,
  Icon,
  IconButton,
  Menu,
  Text,
} from '@/ui';

import { CardMedia } from './card-media';
import { Mark } from './mark';
import { UploadingCard } from './uploading-card';

export type RecipeCardProps = {
  recipe: Recipe;
  /** On screen: its video plays. Off screen it waits where it was. */
  active?: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onOpenCooks: () => void;
};

/**
 * Feed card (Home prototype): full-bleed 4:5 media with access and Pick badges and the volume
 * button, then creator row with Follow, the serif title, and like, cooked-it and save. Tap the
 * media or title to open the recipe, the creator to open their page.
 */
const TITLE_ROOM = Platform.select({ ios: { marginTop: 6, marginBottom: -10 }, default: {} });

export function RecipeCard(p: RecipeCardProps) {
  const upload = usePendingUpload(p.recipe.id);
  return upload ? <UploadingCard recipe={p.recipe} upload={upload} /> : <FullCard {...p} />;
}

function FullCard(p: RecipeCardProps) {
  const r = p.recipe;
  const router = useRouter();
  const guard = useSignedIn();
  const follow = useFollow();
  const me = useMe();
  const liked = me.liked.includes(r.id);
  const planned = useOnCalendar(r.id);
  const unlocked = canWatch(r, me);
  const following = me.following.includes(r.creator.id);
  const [hearts, setHearts] = useState(0);
  const { data: comments } = useComments(r.id);
  const showComments = useCommentsFlow((f) => f.show);
  const player = useRef<VideoPlayer | null>(null);
  const setStartAt = useNowPlaying((s) => s.setStartAt);
  // The full player takes over this card's video, already playing, so it carries on seamlessly.
  const remember = () =>
    setStartAt(r.id, player.current?.currentTime ?? 0, player.current ?? undefined);
  // Paid and not subscribed: the intro plays once, then the paywall (as in the full player).
  const paid = canWatch(r, me)
    ? undefined
    : {
        at:
          chapters(
            r.chapters.map((c) => c.start),
            r.media.duration,
            r.intro,
          )[1]?.start ?? r.media.duration,
        creator: r.creator,
        price: r.creator.price,
        onPage: () => router.push(`/creator/${r.creator.id}`),
        onSubscribe: guard(() => router.push(`/subscribe/${r.creator.id}`)),
      };
  const showEdit = useEditFlow((f) => f.show);
  const remove = useDeleteRecipe();
  const confirmDelete = () =>
    Alert.alert(
      'Delete this recipe?',
      'The video, chapters, likes and comments go with it. This can’t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          // It leaves Home at once; if the delete fails, it comes back and you're told.
          onPress: () => {
            haptic('warning');
            remove.mutate(r.id, {
              onError: (e) => {
                logEvent('error', 'recipe', `delete failed: ${errorText(e)}`);
                Alert.alert('Couldn’t delete', 'Check your connection and try again.');
              },
            });
          },
        },
      ],
    );
  const open = () => {
    remember();
    router.push(`/recipe/${r.id}`);
  };
  return (
    <View>
      {/* Opening grows the full player out of this video (iOS's zoom transition, iOS 18+;
          a normal push elsewhere), and swiping the player down shrinks it back here. */}
      <Link href={`/recipe/${r.id}`} asChild onPress={remember}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${r.title}`}>
          <Link.AppleZoom>
            <View className="aspect-[4/5] w-full overflow-hidden bg-secondary">
              <CardMedia media={r.media} playerRef={player} paid={paid} active={p.active ?? true} />
              <View className="absolute inset-x-3 bottom-3 flex-row items-end justify-between">
                <View className="flex-row gap-1.5">
                  {r.access === 'paid' ? (
                    <Badge label="Paid" icon={Lock} />
                  ) : (
                    <Badge label="Free" tone="dark" icon={LockOpen} />
                  )}
                  {r.pick ? <Badge label="Pick" glyph={<Mark />} /> : null}
                </View>
                <IconButton
                  icon={p.muted ? VolumeX : Volume2}
                  label={p.muted ? 'Turn sound on' : 'Turn sound off'}
                  variant="glass"
                  onPress={p.onToggleMute}
                />
              </View>
            </View>
          </Link.AppleZoom>
        </Pressable>
      </Link>

      {/* Spacing on Home (design system 14): 8 from the media to the creator row, then rows
          4 apart. The creator and action rows are 44 tall (tap targets). */}
      <View className="gap-1 px-5 pt-2">
        <View className="h-11 flex-row items-center gap-2">
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${r.creator.name}'s page`}
            onPress={() => router.push(`/creator/${r.creator.id}`)}
            className="shrink flex-row items-center gap-2">
            <Avatar name={r.creator.name} size="xs" />
            <Text variant="label" numberOfLines={1} className="shrink">
              {r.creator.name}
            </Text>
          </Pressable>
          <Text variant="caption" tone="subtle" className="flex-1" numberOfLines={1}>
            · {timeAgo(r.postedAt)}
          </Text>
          {r.creator.id === me.id ? (
            // Your own recipe: edit its details or delete it.
            <Menu
              variant="plain"
              label="Recipe options"
              items={[
                {
                  icon: Pencil,
                  symbol: 'pencil',
                  label: 'Edit details',
                  onPress: () => showEdit(r.id),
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
          ) : (
            <Button
              label={following ? 'Following' : 'Follow'}
              accessibilityState={{ selected: following }}
              size="sm"
              variant={following ? 'primary' : 'secondary'}
              onPress={guard(() => follow(r.creator.id))}
            />
          )}
        </View>

        {/* iOS sets Instrument Serif's caps low in the line box: measured on a phone, the gap
            above the title was 6 and below it 28. These make the gap from the avatar down to the
            title (18) and from the title down to the action icons the same. */}
        <Pressable accessibilityRole="button" onPress={open} style={TITLE_ROOM}>
          <Text variant="title">{r.title}</Text>
        </Pressable>

        <View className="flex-row items-center gap-4">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={liked ? 'Unlike' : 'Like'}
            accessibilityState={{ selected: liked }}
            onPress={guard(() => {
              // Liking is felt through the burst; unliking is a plain tick.
              if (liked) haptic('select');
              else setHearts((n) => n + 1);
              me.toggle('liked', r.id);
            })}
            hitSlop={4}
            className="h-11 min-w-11 flex-row items-center gap-1.5">
            <View>
              <Icon icon={Heart} size={28} filled={liked} tone={liked ? 'like' : 'text'} />
              <HeartBurst fire={hearts} />
            </View>
            <Text variant="label" className="font-body-strong">
              {r.likes + (liked ? 1 : 0)}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Comments"
            onPress={() => {
              haptic('tap');
              showComments(r.id);
            }}
            hitSlop={4}
            className="h-11 min-w-11 flex-row items-center gap-1.5">
            <Icon icon={MessageCircle} size={28} />
            {/* 0 too, like the like count, so the row reads the same on every card. */}
            <Text variant="label" className="font-body-strong">
              {comments?.length ?? 0}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Who cooked it"
            onPress={p.onOpenCooks}
            className="h-11 flex-1 flex-row items-center gap-1.5">
            <Icon icon={CookingPot} size={28} tone="muted" />
            <Text variant="label" tone="muted" numberOfLines={1}>
              {r.cookCount ? `${r.cookCount} cooked it` : 'Be the first to cook it'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={calendarLabel(planned, unlocked)}
            accessibilityState={{ selected: planned, disabled: !unlocked }}
            onPress={guard(() => haptic(addToCalendar(r) === 'locked' ? 'warning' : 'select'))}
            hitSlop={4}
            className="h-11 w-11 items-end justify-center">
            {/* Icon flush right, so it lines up with the Follow button above. Locked paid recipes
                show it in the disabled tone; a tap says why. */}
            <Icon
              icon={CalendarGlyph}
              size={28}
              filled={planned}
              tone={unlocked ? 'text' : 'subtle'}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/** The calendar-add button's spoken name. */
export const calendarLabel = (planned: boolean, unlocked: boolean) =>
  !unlocked
    ? 'Add to calendar (subscribers only)'
    : planned
      ? 'On your calendar'
      : 'Add to calendar';
