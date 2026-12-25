import { Check } from 'lucide-react-native';
import { View } from 'react-native';
import { useCSSVariable } from 'uniwind';

/**
 * Over the picture of a step that's done: dimmed, with a check in its middle. The row says ", done". Only dimmed
 * without the `check`: a plan that waits for a new time.
 */
export function StepTick({ check = true }: { check?: boolean }) {
  const ink = useCSSVariable('--color-on-action') as string;
  return (
    <View
      pointerEvents="none"
      aria-hidden
      className="absolute inset-0 items-center justify-center bg-background/55">
      {check ? (
        <View className="h-6 w-6 items-center justify-center rounded-full bg-action">
          <Check size={14} color={ink} strokeWidth={3} />
        </View>
      ) : null}
    </View>
  );
}
