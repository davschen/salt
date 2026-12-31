import MaskedViewBase from '@react-native-masked-view/masked-view';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, type ComponentType, type ReactElement } from 'react';
import { Appearance, StyleSheet, View, type ViewProps } from 'react-native';
import { useCSSVariable } from 'uniwind';

const MaskedView = MaskedViewBase as unknown as ComponentType<ViewProps & { maskElement: ReactElement }>;
const stops = [0, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] as const;
const BLUR = [1, 1, 0.98, 0.92, 0.76, 0.48, 0.17, 0];
const hex = (p: number) => Math.round(p * 255).toString(16).padStart(2, '0');
const ramp = (c: string, parts: number[]) => parts.map((p) => `${c}${hex(p)}`) as unknown as [string, string];

/** Columns: blur 10, blur 14, blur 20, colour alone. Left of each empty, right white then black. */
export default function Tints() {
  const color = useCSSVariable('--color-background') as string;
  const { app } = useLocalSearchParams<{ app?: 'light' | 'dark' }>();
  useEffect(() => {
    if (app) Appearance.setColorScheme(app);
  }, [app]);
  const light = [0.52, 0.5, 0.45, 0.37, 0.26, 0.13, 0.04, 0];
  const today = [0.94, 0.9, 0.82, 0.68, 0.48, 0.26, 0.08, 0];
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: 130 }}>
      {[light, today].map((parts, row) => (
        <View key={row} style={{ flexDirection: 'row', marginBottom: 20 }}>
          {[10, 14, 20, 0].map((n) => (
            <View key={n} className="bg-background" style={{ width: 100, height: 120 }}>
              <View style={{ position: 'absolute', right: 0, width: 40, top: 0, height: 40, backgroundColor: '#fff' }} />
              <View style={{ position: 'absolute', right: 0, width: 40, top: 40, height: 40, backgroundColor: '#000' }} />
              {n ? (
                <MaskedView
                  style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 100 }}
                  maskElement={<LinearGradient colors={ramp('#000000', BLUR)} locations={stops as never} style={{ flex: 1 }} />}>
                  <BlurView intensity={n} tint="default" style={StyleSheet.absoluteFill} />
                </MaskedView>
              ) : null}
              <LinearGradient colors={ramp(color, parts)} locations={stops as never} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 100 }} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
