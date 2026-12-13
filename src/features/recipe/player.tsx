import { openSaveDrawer, useSave } from '@/lib/save-flow';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { VideoView } from 'expo-video';
import { ArrowLeft, Bookmark, Heart, MessageCircle, Play, Share2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { canWatch, useComments, useMe, type Recipe } from '@/data';
import { chapterAt, chapters } from '@/lib/chapters';
import { useClip } from '@/lib/use-clip';
import { useSignedIn } from '@/lib/use-signed-in';
import { Avatar, Button, ChapterBar, Icon, IconButton, OnVideo, SampleMedia, Text } from '@/ui';

import { CommentsSheet } from './comments-sheet';
import { Paywall } from './paywall';
import { RailAction } from './rail-action';
import { RecipeSheet } from './recipe-sheet';

/**
 * A recipe is its video; the words ride on top. Full-screen player (always the dark token set)
 * with the creator and title, the playing chapter's line, the chapter bar, a side rail for like,
 * comments and save, and the recipe and comments in sheets. Paid recipes play their intro free,
 * then ask to subscribe.
 */
export function Player({ recipe }: { recipe: Recipe }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const guard = useSignedIn();
  const me = useMe();
  const save = useSave();
  const { data: comments = [] } = useComments(recipe.id);
  const clip = useClip(recipe.media, { autoplay: true });
  const scrim = useCSSVariable('--color-scrim') as string;
  const [sheet, setSheet] = useState<'recipe' | 'comments' | null>(null);
  const [barWidth, setBarWidth] = useState(1);

  const parts = chapters(
    recipe.chapters.map((c) => c.start),
    clip.duration,
    recipe.intro,
  );
  const current = chapterAt(parts, clip.time);
  const part = parts[current];
  const locked = !canWatch(recipe, me);
  const previewEnd = parts[1]?.start ?? clip.duration;
  const gated = locked && clip.time >= previewEnd - 0.05;

  // Stop at the end of the free intro.
  useEffect(() => {
    if (gated && clip.playing) clip.pause();
  }, [gated, clip]);

  const liked = me.liked.includes(recipe.id);
  const saved = me.saved.includes(recipe.id);
  const following = me.following.includes(recipe.creator.id);
  const subscribe = guard(() => router.push(`/subscribe/${recipe.creator.id}`));
  const seek = (t: number) => {
    clip.seek(locked ? Math.min(t, previewEnd - 0.1) : t);
    setSheet(null);
  };

  return (
    <>
      <OnVideo>
        <View className="flex-1 bg-background">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Play or pause"
            onPress={clip.toggle}
            className="absolute inset-0">
            {clip.player ? (
              <VideoView
                player={clip.player}
                style={{ flex: 1 }}
                contentFit="cover"
                nativeControls={false}
              />
            ) : (
              <SampleMedia hue={recipe.media.hue} />
            )}
          </Pressable>
          {!clip.playing && !gated ? (
            <View pointerEvents="none" className="absolute inset-x-0 top-[34%] items-center">
              <View className="h-14 w-14 items-center justify-center rounded-full bg-scrim/40">
                <Icon icon={Play} size={28} filled />
              </View>
            </View>
          ) : null}
          <LinearGradient
            pointerEvents="none"
            colors={[`${scrim}00`, `${scrim}B3`, `${scrim}F0`]}
            locations={[0, 0.34, 1]}
            style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '62%' }}
          />

          {/* While the paywall is up, only the video and the way back stay. */}
          {gated ? null : (
            <>
              <View className="absolute right-4 gap-4" style={{ bottom: insets.bottom + 292 }}>
                <RailAction
                  icon={Heart}
                  label={liked ? 'Unlike' : 'Like'}
                  count={recipe.likes + (liked ? 1 : 0)}
                  on={liked}
                  onPress={guard(() => me.toggle('liked', recipe.id))}
                />
                <RailAction
                  icon={MessageCircle}
                  label="Comments"
                  count={comments.length}
                  onPress={() => setSheet('comments')}
                />
                <RailAction
                  icon={Bookmark}
                  label={saved ? 'Unsave' : 'Save'}
                  count={recipe.saves + (saved ? 1 : 0)}
                  on={saved}
                  onPress={guard(() => save(recipe.id))}
                  onLongPress={guard(() => openSaveDrawer(recipe.id))}
                />
                {/* The share sheet; the link joins the message once recipe web pages exist. */}
                <RailAction
                  icon={Share2}
                  label="Share"
                  onPress={() =>
                    Share.share({ message: `${recipe.title} by ${recipe.creator.name} on salt` })
                  }
                />
              </View>

              <View
                className="absolute inset-x-0 bottom-0 gap-3.5 px-5"
                style={{ paddingBottom: insets.bottom + 16 }}>
                <View className="gap-2 pr-16">
                  <View className="flex-row items-center gap-2.5">
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel={`${recipe.creator.name}'s page`}
                      onPress={() => router.push(`/creator/${recipe.creator.id}`)}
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
                        onPress={guard(() => me.toggle('following', recipe.creator.id))}
                      />
                    )}
                  </View>
                  <Text variant="title">{recipe.title}</Text>
                </View>

                <View className="min-h-18" accessibilityLiveRegion="polite">
                  <Text variant="caption" tone="muted" className="font-label">
                    {part?.name}
                  </Text>
                  <Text variant="subheading" numberOfLines={2}>
                    {recipe.chapters[current]?.text}
                  </Text>
                </View>

                <Pressable
                  accessibilityRole="adjustable"
                  accessibilityLabel="Chapters"
                  onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
                  onPress={(e) => seek((e.nativeEvent.locationX / barWidth) * clip.duration)}>
                  <ChapterBar
                    spans={parts.map((p) => p.end - p.start)}
                    current={current}
                    progress={
                      part ? (clip.time - part.start) / Math.max(0.1, part.end - part.start) : 0
                    }
                  />
                </Pressable>

                <View className="flex-row items-center">
                  <View className="flex-1 items-start">
                    <Button
                      size="sm"
                      label="Start cooking"
                      icon={Play}
                      onPress={locked ? subscribe : () => router.push(`/cook/${recipe.id}`)}
                    />
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Recipe"
                    onPress={locked ? subscribe : () => setSheet('recipe')}
                    className="items-center gap-1.5 pt-1.5">
                    <View className="h-1.25 w-9 rounded-full bg-text/40" />
                    <Text variant="caption" tone="muted" className="font-label">
                      Recipe
                    </Text>
                  </Pressable>
                  <View className="flex-1" />
                </View>
              </View>
            </>
          )}

          {gated ? (
            <Paywall
              creator={recipe.creator}
              onSubscribe={subscribe}
              onReplay={() => {
                clip.seek(0);
                clip.toggle();
              }}
            />
          ) : null}

          <View className="absolute left-5" style={{ top: insets.top + 8 }}>
            <IconButton
              icon={ArrowLeft}
              label="Back"
              variant="secondary"
              iconSize={24}
              className="shadow-on-media"
              onPress={() => router.back()}
            />
          </View>
        </View>
      </OnVideo>

      {/* Sheets follow the app theme, so they sit outside OnVideo. */}
      <RecipeSheet
        recipe={recipe}
        parts={parts}
        current={current}
        open={sheet === 'recipe'}
        onClose={() => setSheet(null)}
        onSeek={seek}
      />
      <CommentsSheet
        recipeId={recipe.id}
        open={sheet === 'comments'}
        onClose={() => setSheet(null)}
      />
    </>
  );
}
