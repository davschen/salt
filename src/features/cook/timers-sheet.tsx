import { Pause, Play } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import type { CookTimer } from '@/lib/cooks';
import { addMinute, left, pauseTimer, resumeTimer, timeLeft } from '@/lib/timers';
import { Button, Divider, IconButton, Sheet, Text } from '@/ui';

import { useNow } from './timer-pill';

/** Every timer of this cook, soonest first: pause, a minute more, or go to its step. */
export function TimersSheet({
  recipeId,
  timers,
  stepName,
  open,
  onClose,
  onStep,
}: {
  recipeId: string;
  timers: CookTimer[];
  /** A step's name from its chapter position. */
  stepName: (step: number) => string;
  open: boolean;
  onClose: () => void;
  onStep: (step: number) => void;
}) {
  const now = useNow(open);
  return (
    <Sheet open={open} onClose={onClose} label="Timers">
      <Text variant="heading" className="px-5 pt-1 pb-3">
        Timers
      </Text>
      {timers.map((t, i) => {
        const done = left(t, now) <= 0;
        const paused = t.paused !== undefined;
        return (
          <View key={t.id}>
            <Divider rows={i > 0} />
            <View className="flex-row items-center gap-2 pr-5">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${t.label}, ${stepName(t.step)}`}
                accessibilityHint="Goes to that step"
                onPress={() => onStep(t.step)}
                className="min-h-18 flex-1 justify-center gap-0.5 py-3 pl-5">
                <Text variant="label" tone="muted">
                  {`${t.label} · ${stepName(t.step)}`}
                </Text>
                <Text variant="stat" className="tabular-nums">
                  {done ? 'Done' : timeLeft(t, now)}
                </Text>
              </Pressable>
              {done ? null : (
                <IconButton
                  icon={paused ? Play : Pause}
                  label={paused ? `Resume ${t.label}` : `Pause ${t.label}`}
                  variant="secondary"
                  onPress={() => (paused ? resumeTimer : pauseTimer)(recipeId, t.id)}
                />
              )}
              <Button
                size="sm"
                variant="secondary"
                label="+1 min"
                accessibilityHint={`Adds a minute to ${t.label}`}
                onPress={() => addMinute(recipeId, t.id)}
              />
            </View>
          </View>
        );
      })}
    </Sheet>
  );
}

/** Soonest first; paused ones, which end when you say, after the rest. */
export const bySoonest = (timers: CookTimer[]) =>
  [...timers].sort(
    (a, b) =>
      Number(a.paused !== undefined) - Number(b.paused !== undefined) || a.endsAt - b.endsAt,
  );
