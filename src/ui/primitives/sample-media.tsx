import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';
import { useCSSVariable } from 'uniwind';

/**
 * Stand-in for a recipe video until real video exists: a warm gradient with a plate. The hue
 * nudges the plate so neighbouring clips don't look identical. Used by Home and recipe creation;
 * remove with the sample data. Fills its parent (absolute).
 */
export function SampleMedia({ hue }: { hue: number }) {
  const light = useCSSVariable('--color-sample-light') as string;
  const mid = useCSSVariable('--color-sample-mid') as string;
  const deep = useCSSVariable('--color-sample-deep') as string;
  const dark = useCSSVariable('--color-sample-dark') as string;
  return (
    <LinearGradient
      colors={[deep, dark]}
      start={{ x: 0.3, y: 0 }}
      end={{ x: 0.7, y: 1 }}
      style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
      <View
        className="aspect-square w-[56%] overflow-hidden rounded-full"
        style={{ transform: [{ translateY: -16 }, { translateX: hue / 2 }] }}>
        <LinearGradient
          colors={[light, mid, dark]}
          locations={[0, 0.55, 1]}
          start={{ x: 0.3, y: 0.2 }}
          end={{ x: 0.9, y: 1 }}
          style={{ flex: 1 }}
        />
      </View>
    </LinearGradient>
  );
}

/** Stand-in for a cook's photo: the warm gradient on its own, for small thumbnails. */
export function SamplePhoto() {
  const mid = useCSSVariable('--color-sample-mid') as string;
  const dark = useCSSVariable('--color-sample-dark') as string;
  return (
    <LinearGradient
      colors={[mid, dark]}
      start={{ x: 0.2, y: 0 }}
      end={{ x: 0.8, y: 1 }}
      style={{ flex: 1 }}
    />
  );
}
