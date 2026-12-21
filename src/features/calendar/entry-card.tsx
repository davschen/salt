import { Lock } from 'lucide-react-native';
import { ActionSheetIOS, Alert, Platform, Pressable, View } from 'react-native';
import { router } from 'expo-router';

import { shortDate, useMe } from '@/data';
import { useCalendarFlow } from '@/lib/calendar-flow';
import { Avatar, Badge, haptic, Text, Thumb } from '@/ui';

import { MEAL_LABEL, type Planned } from './entries';

/** The text under a card's cover: the meal over two lines of title (empty days match it). */
export const ENTRY_TEXT_HEIGHT = 80;

/**
 * A planned recipe: square cover, its meal, its title. Subscriber recipes carry the subscriber
 * look (gold border and meal, the creator's avatar on the cover); a locked one (subscription ended) is
 * dimmed under a lock and offers to resubscribe. Tap opens the recipe, or the drawer for
 * `onPress`; long press offers Move and Remove.
 */
export function EntryCard({
  entry,
  width,
  onPress,
}: {
  entry: Planned;
  width?: number;
  /** Instead of opening the recipe (Anytime entries open the drawer to get a day). */
  onPress?: () => void;
}) {
  const { recipe, locked, subscriber } = entry;
  const open = () => {
    if (locked) {
      haptic('warning');
      useCalendarFlow.getState().showLocked(recipe.creator, true);
      return;
    }
    if (onPress) onPress();
    else router.push(`/recipe/${recipe.id}`);
  };
  const when = entry.day ? `${MEAL_LABEL[entry.meal]}, ${shortDate(entry.day)}` : 'Anytime';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${recipe.title}. ${when}${subscriber ? '. Subscriber recipe' : ''}${
        locked ? '. Locked: subscription ended' : ''
      }`}
      accessibilityHint="Long press to move or remove"
      onPress={open}
      onLongPress={() => {
        haptic('select');
        entryActions(entry);
      }}
      style={width ? { width } : undefined}
      className={`overflow-hidden rounded-md bg-surface ${
        subscriber && !locked ? 'border-2 border-subscriber' : 'border border-surface-subtle'
      }`}>
      <View className="aspect-square w-full overflow-hidden">
        <Thumb poster={recipe.media.poster} hue={recipe.media.hue} />
        {subscriber ? (
          // The creator you subscribe to, on the cover.
          <View className="absolute top-2 left-2">
            <Avatar name={recipe.creator.name} photo={recipe.creator.photo} size="xs" />
          </View>
        ) : null}
        {locked ? (
          <View className="absolute inset-0 items-center justify-center bg-scrim/50">
            <View>
              <Badge label="Locked" icon={Lock} tone="dark" />
            </View>
          </View>
        ) : null}
      </View>
      <View style={{ height: ENTRY_TEXT_HEIGHT }} className="gap-0.5 px-2 pt-2">
        <Text
          variant="badge"
          tone={subscriber && !locked ? 'subscriber' : 'subtle'}
          className="uppercase"
          numberOfLines={1}>
          {entry.day ? MEAL_LABEL[entry.meal] : 'Anytime'}
        </Text>
        <Text tone={locked ? 'subtle' : 'text'} numberOfLines={2}>
          {recipe.title}
        </Text>
      </View>
    </Pressable>
  );
}

/** Move (the add drawer) or Remove: an action sheet on iOS, a dialog elsewhere. */
function entryActions(entry: Planned) {
  const move = () => useCalendarFlow.getState().openDrawer(entry.id);
  const remove = () => {
    haptic('commit');
    useMe.getState().removeEntry(entry.id);
  };
  const title = entry.recipe.title;
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: ['Move', 'Remove', 'Cancel'],
        destructiveButtonIndex: 1,
        cancelButtonIndex: 2,
      },
      (i) => (i === 0 ? move() : i === 1 ? remove() : undefined),
    );
    return;
  }
  Alert.alert(title, undefined, [
    { text: 'Move', onPress: move },
    { text: 'Remove', style: 'destructive', onPress: remove },
    { text: 'Cancel', style: 'cancel' },
  ]);
}
