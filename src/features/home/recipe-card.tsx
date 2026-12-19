import { Bookmark, CookingPot, Heart, Lock, LockOpen, Volume2, VolumeX } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { useMe, type Recipe } from '@/data';
import { timeAgo } from '@/lib/time';
import { useFollow } from '@/lib/follow-flow';
import { useSignedIn } from '@/lib/use-signed-in';
import { openSaveDrawer, useSave } from '@/lib/save-flow';
import { Avatar, Badge, Button, HeartBurst, Icon, IconButton, Text } from '@/ui';

import { CardMedia } from './card-media';
import { Mark } from './mark';

export type RecipeCardProps = {
  recipe: Recipe;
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
  const r = p.recipe;
  const router = useRouter();
  const guard = useSignedIn();
  const follow = useFollow();
  const me = useMe();
  const save = useSave();
  const liked = me.liked.includes(r.id);
  const saved = me.saved.includes(r.id);
  const following = me.following.includes(r.creator.id);
  const [hearts, setHearts] = useState(0);
  const open = () => router.push(`/recipe/${r.id}`);
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${r.title}`}
        onPress={open}
        className="aspect-[4/5] w-full overflow-hidden bg-secondary">
        <CardMedia media={r.media} />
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
      </Pressable>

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
          {r.creator.id === me.id ? null : (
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
              if (!liked) setHearts((n) => n + 1);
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
            accessibilityLabel={saved ? 'Unsave' : 'Save'}
            accessibilityState={{ selected: saved }}
            onPress={guard(() => save(r.id))}
            onLongPress={guard(() => openSaveDrawer(r.id))}
            hitSlop={4}
            className="h-11 w-11 items-end justify-center">
            {/* Icon flush right, so it lines up with the Follow button above. */}
            <Icon icon={Bookmark} size={28} filled={saved} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
