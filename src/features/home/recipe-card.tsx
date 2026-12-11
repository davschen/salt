import { Bookmark, CookingPot, Heart, Lock, LockOpen, Volume2, VolumeX } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { ME, type Recipe } from '@/data';
import { timeAgo } from '@/lib/time';
import { Avatar, Badge, Button, Icon, IconButton, SampleMedia, Text } from '@/ui';

import { Mark } from './mark';

export type RecipeCardProps = {
  recipe: Recipe;
  liked: boolean;
  saved: boolean;
  following: boolean;
  muted: boolean;
  onLike: () => void;
  onSave: () => void;
  onFollow: () => void;
  onToggleMute: () => void;
  onOpenCooks: () => void;
};

/**
 * Feed card (Home prototype): full-bleed 4:5 media with access and Pick badges and the volume
 * button, then creator row with Follow, the serif title, and like, cooked-it and save.
 */
export function RecipeCard(p: RecipeCardProps) {
  const r = p.recipe;
  return (
    <View>
      <View className="aspect-[4/5] w-full overflow-hidden bg-secondary">
        {r.media.kind === 'sample' ? <SampleMedia hue={r.media.hue} /> : null}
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

      <View className="gap-2.5 px-5 pt-3.5">
        <View className="flex-row items-center gap-2">
          <Avatar name={r.creator.name} size="xs" />
          <Text variant="label" numberOfLines={1} className="shrink">
            {r.creator.name}
          </Text>
          <Text variant="caption" tone="subtle" className="flex-1" numberOfLines={1}>
            · {timeAgo(r.postedAt)}
          </Text>
          {r.creator.id === ME.id ? null : (
            <Button
              label={p.following ? 'Following' : 'Follow'}
              size="sm"
              variant={p.following ? 'primary' : 'secondary'}
              onPress={p.onFollow}
            />
          )}
        </View>

        <Text variant="title">{r.title}</Text>

        <View className="mt-0.5 flex-row items-center gap-4">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={p.liked ? 'Unlike' : 'Like'}
            accessibilityState={{ selected: p.liked }}
            onPress={p.onLike}
            className="h-9 flex-row items-center gap-1.5">
            <Icon icon={Heart} size={28} filled={p.liked} />
            <Text variant="label" className="font-body-strong">
              {r.likes + (p.liked ? 1 : 0)}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Who cooked it"
            onPress={p.onOpenCooks}
            className="h-9 flex-1 flex-row items-center gap-1.5">
            <Icon icon={CookingPot} size={28} tone="muted" />
            <Text variant="label" tone="muted" numberOfLines={1}>
              {r.cookCount ? `${r.cookCount} cooked it` : 'Be the first to cook it'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={p.saved ? 'Unsave' : 'Save'}
            accessibilityState={{ selected: p.saved }}
            onPress={p.onSave}
            className="h-9 justify-center">
            <Icon icon={Bookmark} size={28} filled={p.saved} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
