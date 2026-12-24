import { View } from 'react-native';

import { dayOf } from '@/data';
import { momentOn } from '@/lib/meals';
import { Button } from '@/ui';

import { QUARTER, type TimeButtonProps } from './time-button-types';

const timeOf = (at: number) => new Date(at).toTimeString().slice(0, 5);

/** The web preview: the browser's own field, lying unseen over ours. */
export function TimeButton({ mode, label, says, at, first, last, onPick }: TimeButtonProps) {
  const say = mode === 'date' ? (t: number) => dayOf(new Date(t)) : timeOf;
  const day = dayOf(new Date(at));
  return (
    <View>
      <View aria-hidden pointerEvents="none">
        <Button size="sm" variant="secondary" label={says} />
      </View>
      <input
        type={mode}
        aria-label={label}
        value={say(at)}
        min={say(first)}
        max={say(last)}
        step={mode === 'time' ? QUARTER * 60 : undefined}
        onClick={(e) => e.currentTarget.showPicker()}
        onChange={({ target: { value } }) => {
          if (!value) return;
          const [h, m] = (mode === 'time' ? value : timeOf(at)).split(':').map(Number);
          onPick(momentOn(mode === 'date' ? value : day, h * 60 + m));
        }}
        style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%' }}
      />
    </View>
  );
}
