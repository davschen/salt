import { View } from 'react-native';

import { dayOf } from '@/data';
import { momentOn } from '@/lib/meals';

import { QUARTER, type PickOverProps } from './pick-over-types';

const timeOf = (at: number) => new Date(at).toTimeString().slice(0, 5);

/** The web preview: the browser's own field, lying unseen over ours. */
export function PickOver({ mode, label, at, first, last, onPick, children }: PickOverProps) {
  const say = mode === 'date' ? (t: number) => dayOf(new Date(t)) : timeOf;
  const day = dayOf(new Date(at));
  return (
    <View>
      <View aria-hidden pointerEvents="none">
        {children}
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
