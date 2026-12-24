import * as ImagePicker from 'expo-image-picker';
import { Camera, ChevronLeft, Trash2 } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  errorText,
  logEvent,
  useMade,
  useMe,
  useRemovePhoto,
  type Made,
  type Recipe,
} from '@/data';
import { safetyItems } from '@/lib/safety-flow';
import { useSignedIn } from '@/lib/use-signed-in';
import { timeAgo } from '@/lib/time';
import {
  ask,
  Button,
  haptic,
  HoldMenu,
  Icon,
  NativeIconButton,
  offer,
  Text,
  Thumb,
  toast,
  type MenuItem,
} from '@/ui';

import { HeadFade } from './head-fade';

/** Round the page, and between two cards. */
const [SIDE, GAP] = [20, 8];
/** A photo's height for its width, and never lower than this. */
const [TALL, LEAST] = [1.48, 150];
/** What the page needs besides the photos: the title, the words under them, the small ones, the buttons. */
const REST = 78 + 108 + 48 + 72 + 142;

/**
 * Done cooking: the original stays on the left, and beside it slide the place for yours, your earlier
 * ones, and everyone else's. A photo lands there first, next to the original; Post closes the page.
 */
export function Finish({
  recipe,
  onPost,
  onBack,
}: {
  recipe: Recipe;
  /** With a photo, or without (Skip): either way it's cooked. */
  onPost: (photo?: string) => void;
  onBack: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [photo, setPhoto] = useState<string>();
  const {
    data: made,
    isSuccess,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useMade(recipe.id);
  const none = isSuccess && !made.length;
  const items = useItems(recipe);

  const card = (width - 2 * SIDE - GAP) / 2;
  const tall = Math.max(LEAST, Math.min(card * TALL, height - insets.top - insets.bottom - REST));
  const row = useRef<ComponentRef<typeof ScrollView>>(null);
  const small = useRef<ComponentRef<typeof ScrollView>>(null);
  /** Which card is next to the original; 0 is the place for yours. */
  const [at, setAt] = useState(0);
  const settle = (i: number) => {
    if (i === at) return;
    setAt(i);
    small.current?.scrollTo({ x: Math.max(0, (i - 2) * (SMALL + GAP)), animated: true });
    if (i > made.length - 4 && hasNextPage && !isFetchingNextPage) void fetchNextPage();
  };
  const slide = (i: number) => row.current?.scrollTo({ x: i * (card + GAP), animated: true });

  const take = async (from: 'camera' | 'library') => {
    try {
      if (from === 'camera') {
        const { granted } = await ImagePicker.requestCameraPermissionsAsync();
        if (!granted) return toast('Turn on the camera for salt in your phone’s settings');
      }
      const open =
        from === 'camera' ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
      const { assets } = await open({ mediaTypes: ['images'] });
      if (!assets?.[0]) return;
      setPhoto(assets[0].uri);
      haptic('success');
      slide(0);
    } catch (e) {
      logEvent('error', 'photo', errorText(e));
      toast(from === 'camera' ? 'The camera didn’t open' : 'Your photos didn’t open');
    }
  };
  const add = () =>
    offer([
      { label: 'Take a photo', onPress: () => void take('camera') },
      { label: 'Choose from your library', onPress: () => void take('library') },
    ]);

  const slot = photo ? (
    <Thumb poster={photo} keep={false} instant />
  ) : (
    <View className="flex-1 items-center justify-center rounded-lg border border-dashed border-background-strong bg-surface">
      <Icon icon={Camera} size={20} tone="muted" />
    </View>
  );
  const picture = { width: card, height: tall };
  return (
    <View className="flex-1 bg-background">
      <ScrollView
        alwaysBounceVertical={false}
        contentContainerStyle={{ paddingTop: insets.top + 78, paddingBottom: 16 }}>
        <View className="px-5 pb-6">
          <Text variant="title">
            {/* Two even lines. */}
            {none ? 'Be the first to\nshow yours' : 'How did yours\nturn out?'}
          </Text>
        </View>
        <View className="flex-row" style={{ paddingLeft: SIDE, gap: GAP }}>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={`The original, ${recipe.creator.name}`}>
            <View
              className="overflow-hidden rounded-lg border border-background-subtle bg-secondary"
              style={picture}>
              <Thumb poster={recipe.media.poster} cacheKey={`poster-${recipe.id}`} />
            </View>
            <Under name="The original" says={recipe.creator.name} width={card} />
          </View>
          <ScrollView
            ref={row}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={card + GAP}
            decelerationRate="fast"
            scrollEventThrottle={32}
            onScroll={({ nativeEvent: { contentOffset } }) =>
              settle(Math.max(0, Math.min(made.length, Math.round(contentOffset.x / (card + GAP)))))
            }
            // The last one comes next to the original too.
            contentContainerStyle={{ gap: GAP, paddingRight: SIDE }}
            className="flex-1">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={photo ? 'Change your photo' : 'Add your photo'}
              onPress={add}>
              <View className="overflow-hidden rounded-lg" style={picture}>
                {slot}
              </View>
              <Under name="Yours" says={photo ? 'Just now' : 'Add a photo'} width={card} />
            </Pressable>
            {made.map((m) => (
              <HoldMenu key={m.id} items={items(m)} onPress={() => undefined}>
                <Pressable
                  accessibilityRole="image"
                  accessibilityLabel={`${m.mine ? 'Yours' : m.who.name}, ${timeAgo(m.at)}`}
                  accessibilityHint={m.mine ? 'Hold to delete it' : 'Hold to report it'}>
                  <View
                    className="overflow-hidden rounded-lg border border-background-subtle bg-secondary"
                    style={picture}>
                    <Thumb poster={m.uri} cacheKey={`made-${m.id}`} />
                  </View>
                  <Under
                    name={m.mine ? 'Yours' : m.who.name}
                    says={m.sending ? 'Going up' : timeAgo(m.at)}
                    width={card}
                  />
                </Pressable>
              </HoldMenu>
            ))}
          </ScrollView>
        </View>
        {none ? (
          <Text variant="caption" tone="subtle" className="px-5 pt-3.5">
            Nobody has posted theirs yet. The first photo shows on the recipe.
          </Text>
        ) : made.length ? (
          <ScrollView
            ref={small}
            horizontal
            showsHorizontalScrollIndicator={false}
            // The cards above say the same, with names.
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            className="mt-2.5 grow-0"
            contentContainerStyle={{ gap: GAP, paddingHorizontal: SIDE + 3, paddingVertical: 4 }}>
            {[null, ...made].map((m, i) => (
              <Pressable
                key={m?.id ?? 'yours'}
                accessibilityRole="button"
                accessibilityLabel={`Show ${m ? m.who.name : 'yours'}`}
                onPress={() => {
                  haptic('select');
                  slide(i);
                }}
                style={{ width: SMALL, height: SMALL }}>
                <View
                  className={`flex-1 overflow-hidden rounded-sm bg-secondary ${i === at ? '' : 'opacity-60'}`}>
                  {m ? (
                    <Thumb poster={m.uri} cacheKey={`made-${m.id}`} iconSize={16} />
                  ) : photo ? (
                    <Thumb poster={photo} keep={false} iconSize={16} />
                  ) : (
                    <View className="flex-1 items-center justify-center rounded-sm border border-dashed border-background-strong bg-surface">
                      <Icon icon={Camera} size={16} tone="muted" />
                    </View>
                  )}
                </View>
                {i === at ? (
                  <View className="absolute -inset-1 rounded-md border-2 border-action" />
                ) : null}
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
      </ScrollView>
      <HeadFade />
      <View className="absolute left-5" style={{ top: insets.top + 8 }}>
        <NativeIconButton
          symbol="chevron.left"
          icon={ChevronLeft}
          label="Back to steps"
          dark
          onPress={onBack}
        />
      </View>
      <View className="gap-2.5 px-5 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
        {photo ? (
          <>
            <Button size="lg" label="Post" haptic="success" onPress={() => onPost(photo)} />
            <Button size="lg" variant="secondary" label="Change photo" onPress={add} />
          </>
        ) : (
          <>
            <Button size="lg" label="Add your photo" icon={Camera} onPress={add} />
            <Button size="lg" variant="secondary" label="Skip" onPress={() => onPost()} />
          </>
        )}
      </View>
    </View>
  );
}
/** A small picture's side. */
const SMALL = 48;

const Under = ({ name, says, width }: { name: string; says: string; width: number }) => (
  <View className="pt-2.5" style={{ width }}>
    <Text variant="body-strong" numberOfLines={1}>
      {name}
    </Text>
    <Text variant="caption" tone="subtle" numberOfLines={1}>
      {says}
    </Text>
  </View>
);

/** What holding a photo offers: Delete for yours, and for any on your own recipe; else Report. */
function useItems(recipe: Recipe) {
  const guard = useSignedIn();
  const remove = useRemovePhoto();
  const own = useMe((m) => m.id === recipe.creator.id);
  return (m: Made): MenuItem[] => [
    ...(m.mine
      ? []
      : safetyItems({ kind: 'photo', id: m.id, who: m.who }, guard).slice(0, own ? 1 : undefined)),
    ...((m.mine && !m.sending) || (own && !m.mine)
      ? [
          {
            ...{ icon: Trash2, symbol: 'trash', label: 'Delete', tone: 'danger' as const },
            onPress: () =>
              ask(
                m.mine ? 'Delete your photo?' : `Delete ${m.who.name}’s photo?`,
                'It can’t be brought back.',
                [
                  {
                    ...{ label: 'Delete', loses: true },
                    onPress: () =>
                      remove.mutate(m.id, {
                        onError: (e) => {
                          logEvent('error', 'photo', errorText(e));
                          toast('That didn’t work. Check your connection and try again');
                        },
                      }),
                  },
                ],
              ),
          },
        ]
      : []),
  ];
}
