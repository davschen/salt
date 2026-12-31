import { BlurView } from 'expo-blur';
import { GlassView } from 'expo-glass-effect';
import { StyleSheet, View } from 'react-native';

const TINTS = ['default','light','dark','extraLight','prominent','systemUltraThinMaterial','systemThinMaterial','systemChromeMaterial','systemUltraThinMaterialLight','systemUltraThinMaterialDark','systemChromeMaterialLight','systemChromeMaterialDark'] as const;
const Cell = ({ children }: { children: React.ReactNode }) => (
  <View className="bg-background" style={{ width: 100, height: 50, overflow: 'hidden' }}>
    <View style={{ position: 'absolute', right: 0, width: 30, top: 0, height: 25, backgroundColor: '#fff' }} />
    <View style={{ position: 'absolute', right: 0, width: 30, top: 25, height: 25, backgroundColor: '#000' }} />
    {children}
  </View>
);
export default function Tints() {
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: 130 }}>
      {TINTS.map((tint) => (
        <View key={tint} style={{ flexDirection: 'row' }}>
          {[10, 20, 30, 50].map((n) => (
            <Cell key={n}>
              <BlurView tint={tint} intensity={n} style={StyleSheet.absoluteFill} />
            </Cell>
          ))}
        </View>
      ))}
      <View style={{ flexDirection: 'row' }}>
        <Cell>{null}</Cell>
        <Cell><GlassView glassEffectStyle="clear" style={StyleSheet.absoluteFill} /></Cell>
        <Cell><GlassView glassEffectStyle="regular" style={StyleSheet.absoluteFill} /></Cell>
      </View>
    </View>
  );
}
