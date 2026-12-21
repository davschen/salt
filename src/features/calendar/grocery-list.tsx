import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { Fragment, useState } from 'react';
import { LayoutAnimation, Pressable, View } from 'react-native';

import { today } from '@/data';
import { amount } from '@/lib/ingredients';
import { Button, Divider, haptic, Icon, Segmented, Text, useReducedMotion } from '@/ui';

import type { Planned } from './entries';
import { groceries, useTicks, WINDOW_DAYS, type Item, type Window } from './grocery';

const WINDOWS = [
  { value: 'today' as const, label: 'Today' },
  { value: 'three' as const, label: 'Next 3 days' },
  { value: 'week' as const, label: 'This week' },
];

const EMPTY: Record<Window, string> = {
  today: 'Nothing planned for today.',
  three: 'Nothing planned for the next 3 days.',
  week: 'Nothing planned for the next 7 days.',
};

/**
 * The grocery list under the calendar: everything the planned recipes in the chosen window
 * need. Tap a line to tick it off; ticked lines sink to the bottom and stay ticked (on this
 * phone) when the window changes.
 */
export function GroceryList({ planned }: { planned: Planned[] }) {
  const [window, setWindow] = useState<Window>('three');
  const ticked = useTicks((t) => t.ticked);
  const toggle = useTicks((t) => t.toggle);
  const still = useReducedMotion();
  const all = groceries(planned, today(), WINDOW_DAYS[window]);
  const items = [
    ...all.filter((i) => !ticked.includes(i.key)),
    ...all.filter((i) => ticked.includes(i.key)),
  ];
  const left = all.length - all.filter((i) => ticked.includes(i.key)).length;

  return (
    <View className="pt-6">
      <View className="gap-1 px-5">
        <Text variant="subheading">Grocery list</Text>
        <Text tone="muted">
          {all.length
            ? left
              ? `${left} to get`
              : 'All ticked off'
            : 'For the recipes on your calendar'}
        </Text>
      </View>
      <View className="gap-2 px-5 pt-4 pb-2">
        <Text variant="label" tone="muted">
          Shopping for
        </Text>
        <Segmented label="Shopping for" options={WINDOWS} value={window} onChange={setWindow} />
      </View>

      {items.length ? (
        <View className="pt-2">
          {items.map((item, i) => (
            <Fragment key={item.key}>
              {i ? <Divider inset={54} strength="subtle" /> : null}
              <Line
                item={item}
                done={ticked.includes(item.key)}
                onPress={() => {
                  haptic('select');
                  if (!still) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  toggle(item.key);
                }}
              />
            </Fragment>
          ))}
        </View>
      ) : (
        <View className="items-start gap-3 px-5 pt-3">
          <Text tone="muted">
            {EMPTY[window]} Plan a recipe from Home and its ingredients show up here.
          </Text>
          <Button
            label="Find recipes"
            variant="secondary"
            size="sm"
            onPress={() => router.navigate('/')}
          />
        </View>
      )}
    </View>
  );
}

/** One line: the box, the ingredient and the recipes it's for, the amount on the right. */
function Line({ item, done, onPress }: { item: Item; done: boolean; onPress: () => void }) {
  const qty = amount(item);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={`${qty ? `${qty} ` : ''}${item.name}, for ${item.recipes
        .map((r) => r.title)
        .join(', ')}`}
      onPress={onPress}
      className="min-h-14 flex-row items-center gap-3 px-5 py-2.5">
      <View
        className={`h-5.5 w-5.5 items-center justify-center rounded-sm border ${
          done ? 'border-action-subtle bg-action' : 'border-secondary-strong'
        }`}>
        {done ? <Icon icon={Check} size={16} tone="on-action" /> : null}
      </View>
      <View className="flex-1 gap-0.5">
        <Text tone={done ? 'subtle' : 'text'} className={done ? 'line-through' : undefined}>
          {item.name.charAt(0).toUpperCase() + item.name.slice(1)}
        </Text>
        <Text variant="caption" numberOfLines={1}>
          {item.recipes.map((r, i) => (
            <Text key={r.id} variant="caption" tone={r.access === 'paid' ? 'subscriber' : 'subtle'}>
              {i ? ' · ' : ''}
              {r.title}
            </Text>
          ))}
        </Text>
      </View>
      {qty ? (
        <Text variant="label" tone={done ? 'subtle' : 'muted'}>
          {qty}
        </Text>
      ) : null}
    </Pressable>
  );
}
