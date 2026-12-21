import { router } from 'expo-router';
import { Check, GripVertical } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useCSSVariable } from 'uniwind';

import { amount } from '@/lib/ingredients';
import { Button, Divider, haptic, Icon, Segmented, Text, useReducedMotion } from '@/ui';

import { arrange, move, useTicks, type Item, type Window } from './grocery';

/** Each line's height, so a dragged line knows which place it's over. */
const ROW = 56;

export const WINDOWS = [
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
 * The grocery list's header, pinned to the top of the Calendar page as you scroll the list:
 * its title, what's left to get, and the window to shop for.
 */
export function GroceryHeader({
  items,
  window,
  onWindow,
  pinned = false,
}: {
  items: Item[];
  window: Window;
  onWindow: (w: Window) => void;
  /** Pinned under the status bar: a little less room above. */
  pinned?: boolean;
}) {
  const ticked = useTicks((t) => t.ticked);
  const left = items.filter((i) => !ticked.includes(i.key)).length;
  return (
    <View
      className={`flex-row items-center justify-between gap-3 bg-background px-5 pb-3 ${
        pinned ? 'pt-2' : 'pt-6'
      }`}>
      <View className="flex-1 gap-0.5">
        <Text variant="heading">Grocery list</Text>
        <Text tone="muted">
          {items.length ? (left ? `${left} to get` : 'All ticked off') : 'Nothing to get'}
        </Text>
      </View>
      {/* What to shop for: the window's name with a chevron; a tap opens the choices. */}
      <Segmented
        look="menu"
        label="Shopping for"
        options={WINDOWS}
        value={window}
        onChange={onWindow}
      />
    </View>
  );
}

/**
 * The grocery lines: tap to tick one off (it sinks to the bottom and stays ticked); press and
 * hold, then drag, to put it in your own order (kept on this phone).
 */
export function GroceryLines({
  items,
  window,
  onDragging,
}: {
  items: Item[];
  window: Window;
  /** The page stops scrolling while a line is being dragged. */
  onDragging: (on: boolean) => void;
}) {
  const ticked = useTicks((t) => t.ticked);
  const order = useTicks((t) => t.order);
  const toggle = useTicks((t) => t.toggle);
  const setOrder = useTicks((t) => t.setOrder);
  const shown = arrange(items, order, ticked);

  // The line being dragged, where it started and the place it's over now.
  const [drag, setDrag] = useState<{ from: number; over: number } | null>(null);
  const [dy] = useState(() => new Animated.Value(0));

  if (!shown.length)
    return (
      <View className="items-start gap-3 px-5 pt-1">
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
    );

  const done = (i: number) => ticked.includes(shown[i].key);
  // A line moves only among lines like it: unticked ones above, ticked ones below.
  const bounds = (from: number) => {
    const first = done(from) ? shown.findIndex((x) => ticked.includes(x.key)) : 0;
    const last = done(from)
      ? shown.length - 1
      : shown.filter((x) => !ticked.includes(x.key)).length - 1;
    return [first, last] as const;
  };

  const drop = (from: number, over: number) => {
    if (over !== from) {
      setOrder(
        move(
          shown.map((x) => x.key),
          from,
          over,
        ),
      );
      haptic('commit');
    }
    dy.setValue(0);
    setDrag(null);
    onDragging(false);
  };

  return (
    <View className="pb-2">
      {shown.map((item, i) => {
        const dragging = drag?.from === i;
        // Lines between where the dragged one started and where it is make room for it.
        const shift =
          !drag || dragging
            ? 0
            : drag.from < i && i <= drag.over
              ? -ROW
              : drag.over <= i && i < drag.from
                ? ROW
                : 0;
        const [first, last] = bounds(i);
        const pan = Gesture.Pan()
          .runOnJS(true)
          .activateAfterLongPress(250)
          .onStart(() => {
            haptic('select');
            onDragging(true);
            setDrag({ from: i, over: i });
          })
          .onUpdate((e) => {
            dy.setValue(e.translationY);
            const over = Math.max(first, Math.min(last, Math.round(i + e.translationY / ROW)));
            setDrag((d) => (d && d.over !== over ? { ...d, over } : d));
          })
          .onEnd((e) =>
            drop(i, Math.max(first, Math.min(last, Math.round(i + e.translationY / ROW)))),
          )
          .onFinalize(() => {
            dy.setValue(0);
            setDrag(null);
            onDragging(false);
          });
        return (
          <GestureDetector key={item.key} gesture={pan}>
            <Moving shift={shift} active={drag !== null} lifted={dragging} dy={dy}>
              <Line
                item={item}
                done={ticked.includes(item.key)}
                lifted={dragging}
                divider={i > 0 && !dragging}
                onPress={() => {
                  haptic('select');
                  toggle(item.key);
                }}
              />
            </Moving>
          </GestureDetector>
        );
      })}
    </View>
  );
}

/**
 * A line's place while another is dragged: it glides out of the way (and back) as the dragged
 * line passes; the dragged one follows the finger. When the drag ends the list has its new
 * order, so every line snaps to rest at once.
 */
function Moving({
  shift,
  active,
  lifted,
  dy,
  children,
}: {
  shift: number;
  active: boolean;
  lifted: boolean;
  dy: Animated.Value;
  children: ReactNode;
}) {
  const [y] = useState(() => new Animated.Value(0));
  const still = useReducedMotion();
  useEffect(() => {
    if (!active || still) {
      y.setValue(active ? shift : 0);
      return;
    }
    const glide = Animated.spring(y, {
      toValue: shift,
      useNativeDriver: false,
      speed: 24,
      bounciness: 0,
    });
    glide.start();
    return () => glide.stop();
  }, [shift, active, still, y]);
  return (
    <Animated.View style={{ zIndex: lifted ? 1 : 0, transform: [{ translateY: lifted ? dy : y }] }}>
      {children}
    </Animated.View>
  );
}

/** One line: the box, the ingredient, its amount, and the drag grip. */
function Line({
  item,
  done,
  lifted,
  divider,
  onPress,
}: {
  item: Item;
  done: boolean;
  lifted: boolean;
  divider: boolean;
  onPress: () => void;
}) {
  const shadow = useCSSVariable('--shadow-float') as string | undefined;
  const qty = amount(item);
  const name = item.name.charAt(0).toUpperCase() + item.name.slice(1);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={`${qty ? `${qty} ` : ''}${item.name}`}
      accessibilityHint="Press and hold to drag it into place"
      onPress={onPress}
      style={[{ height: ROW }, lifted ? { boxShadow: shadow } : null]}
      className={`flex-row items-center gap-3 pr-3 pl-5 ${lifted ? 'bg-surface' : 'bg-background'}`}>
      {divider ? (
        <View className="absolute inset-x-0 top-0" pointerEvents="none">
          <Divider inset={54} strength="subtle" />
        </View>
      ) : null}
      <View
        className={`h-5.5 w-5.5 items-center justify-center rounded-sm border ${
          done ? 'border-action-subtle bg-action' : 'border-secondary-strong'
        }`}>
        {done ? <Icon icon={Check} size={16} tone="on-action" /> : null}
      </View>
      <Text
        tone={done ? 'subtle' : 'text'}
        numberOfLines={1}
        className={`flex-1 ${done ? 'line-through' : ''}`}>
        {name}
      </Text>
      {qty ? (
        <Text variant="label" tone={done ? 'subtle' : 'muted'}>
          {qty}
        </Text>
      ) : null}
      <Icon icon={GripVertical} size={20} tone="subtle" />
    </Pressable>
  );
}
