import { Image } from 'expo-image';
import { createVideoPlayer, type VideoThumbnail } from 'expo-video';
import { Pencil, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { errorText, logEvent } from '@/data';
import { deleteDraft, draftVideo, type SavedDraft } from '@/lib/drafts';
import { Badge, Menu, OnVideo, Placeholder, Text, useTileWidth } from '@/ui';

/** Stills already taken this run, by draft. */
const stills = new Map<string, VideoThumbnail>();

/** The middle frame of a draft's video (where a published recipe's cover comes from too). */
function useStill(draft: SavedDraft) {
  const [still, setStill] = useState(() => stills.get(draft.id));
  const uri = draftVideo(draft);
  const { id, duration } = draft;
  useEffect(() => {
    if (!uri || stills.has(id)) return;
    let live = true;
    const player = createVideoPlayer(uri);
    const take = async () => {
      // Not every platform can read frames (the web preview can't).
      if (typeof player.generateThumbnailsAsync !== 'function') return;
      try {
        const [image] = await player.generateThumbnailsAsync([duration / 2], { maxWidth: 400 });
        if (!image) return;
        stills.set(id, image);
        if (live) setStill(image);
      } catch (e) {
        if (live) logEvent('error', 'drafts', `still: ${errorText(e)}`);
      }
    };
    const sub = player.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay' && live && !stills.has(id)) void take();
    });
    return () => {
      live = false;
      sub.remove();
      player.release();
    };
  }, [uri, id, duration]);
  return still;
}

/** A recipe you haven't finished, among your recipes: tap to carry on, ⋯ to delete it. */
export function DraftTile({ draft, onPress }: { draft: SavedDraft; onPress: () => void }) {
  const tile = useTileWidth(3);
  const still = useStill(draft);
  // The title comes last when creating, so most drafts go by their first words.
  const name =
    draft.title.trim() || draft.steps.find((s) => s.text.trim())?.text || 'Untitled recipe';
  const remove = () =>
    Alert.alert('Delete this draft?', 'It can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteDraft(draft.id) },
    ]);
  return (
    <View style={{ width: tile }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Draft, ${name}`} onPress={onPress}>
        <OnVideo>
          <View className="aspect-[4/5] w-full overflow-hidden bg-secondary">
            <Placeholder />
            {still ? (
              <Image
                source={still}
                contentFit="cover"
                transition={150}
                accessible={false}
                style={{ position: 'absolute', inset: 0 }}
              />
            ) : null}
            <View className="absolute top-1.5 left-1.5">
              <Badge label="Draft" tone="dark" />
            </View>
            <Text
              variant="label"
              numberOfLines={2}
              className="absolute right-1.5 bottom-1.5 left-1.5">
              {name}
            </Text>
          </View>
        </OnVideo>
      </Pressable>
      <View className="absolute top-1.5 right-1.5">
        <Menu
          variant="glass"
          label={`Options for draft, ${name}`}
          items={[
            { icon: Pencil, symbol: 'pencil', label: 'Continue', onPress },
            {
              icon: Trash2,
              symbol: 'trash',
              label: 'Delete draft',
              tone: 'danger',
              onPress: remove,
            },
          ]}
        />
      </View>
    </View>
  );
}
