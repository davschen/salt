import { CalendarDays, Lock, Trash2 } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';

import { shortDate, useMe } from '@/data';
import { useCalendarFlow } from '@/lib/calendar-flow';
import { MEAL_LABEL } from '@/lib/meals';
import { openRecipe } from '@/lib/recipe-layer';
import { RecipePicture, RecipeTitle } from '@/lib/recipe-picture';
import { Avatar, Badge, haptic, HoldMenu, Text, Thumb, toast, type MenuItem } from '@/ui';

import { type Planned } from '@/lib/planned';

/** The text under a card's cover: up to three lines of title (the meal is on the day's container). */
export const ENTRY_TEXT_HEIGHT = 60;

/**
 * A planned recipe: square cover and title (the meal is shown by the day's container). Subscriber recipes carry the subscriber
 * look (gold border, the creator's avatar on the cover); a locked one (subscription ended) is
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
      useCalendarFlow.getState().showLocked(recipe.creator, true, recipe.id);
      return;
    }
    if (onPress) onPress();
    else void openRecipe(router, 'calendar', recipe, entry.id);
  };
  const when = entry.day ? `${MEAL_LABEL[entry.meal]}, ${shortDate(entry.day)}` : 'Anytime';

  return (
    <HoldMenu items={actions(entry)} onPress={open}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${recipe.title}. ${when}${subscriber ? '. Subscriber recipe' : ''}${
          locked ? '. Locked: subscription ended' : ''
        }`}
        accessibilityHint="Long press to move or remove"
        style={width ? { width } : undefined}
        className={`overflow-hidden rounded-md bg-surface ${
          subscriber && !locked ? 'border-2 border-subscriber' : 'border border-surface-subtle'
        }`}>
        <RecipePicture
          page="calendar"
          id={entry.id}
          // Inside the card's border; the title is right under it.
          radius={[13, 0]}
          className="aspect-square w-full">
          <Thumb poster={recipe.media.poster} />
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
        </RecipePicture>
        <View style={{ height: ENTRY_TEXT_HEIGHT }} className="justify-center px-2">
          <RecipeTitle page="calendar" id={entry.id} size={14}>
            <Text variant="label" tone={locked ? 'subtle' : 'text'} numberOfLines={3}>
              {recipe.title}
            </Text>
          </RecipeTitle>
        </View>
      </Pressable>
    </HoldMenu>
  );
}

/** Move (the add drawer), or Remove, which happens at once. */
const actions = (entry: Planned): MenuItem[] => [
  {
    ...{ icon: CalendarDays, symbol: 'calendar', label: 'Move' },
    onPress: () => useCalendarFlow.getState().openDrawer(entry.id),
  },
  {
    ...{ icon: Trash2, symbol: 'trash', label: 'Remove', tone: 'danger' },
    onPress: () => {
      haptic('commit');
      const { removeEntry, addToCalendar, planEntry } = useMe.getState();
      const { day, meal, readyAt, begins, recipe } = entry;
      removeEntry(entry.id);
      toast('Removed from your calendar', {
        label: 'Undo',
        onPress: () => planEntry(addToCalendar(recipe.id), { day, meal, readyAt, begins }),
      });
    },
  },
];
