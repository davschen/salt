import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { Bookmark, House, UserRound, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/ui';

/** Space a screen leaves at the bottom so its content can scroll clear of the tab bar. */
export const TAB_BAR_CLEARANCE = 96;

type TabButtonProps = TabTriggerSlotProps & { icon: LucideIcon; label: string };

/** One tab: 64×48 pill; selected sits on the secondary fill with its icon tinted. */
function TabButton({ icon, label, isFocused, ref: _ref, ...rest }: TabButtonProps) {
  // TabTrigger passes a ref for View; the Pressable doesn't need it.
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      className={`h-12 w-16 rounded-full ${isFocused ? 'bg-secondary' : ''}`}
      {...rest}>
      {/* TabTrigger adds its own row layout to the pressable, so center inside a plain View. */}
      <View className="flex-1 items-center justify-center">
        <Icon
          icon={icon}
          size={24}
          tone={isFocused ? 'text' : 'subtle'}
          filled={isFocused ? 'tint' : false}
        />
      </View>
    </Pressable>
  );
}

/**
 * The app's tabs with the floating pill tab bar (Home prototype): a surface pill with a float
 * shadow, centered 16 above the safe area, over the screen content.
 */
export function PillTabs() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs className="flex-1 bg-background">
      <TabSlot style={{ flex: 1 }} />
      {/* TabList must be a direct child of Tabs, so it carries the positioning itself. */}
      <TabList asChild>
        <View
          className="absolute flex-row gap-1 self-center rounded-full border border-surface-subtle bg-surface p-1.5 shadow-float"
          style={{ bottom: insets.bottom + 16 }}>
          <TabTrigger name="index" href="/" asChild>
            <TabButton icon={House} label="Home" />
          </TabTrigger>
          <TabTrigger name="saves" href="/saves" asChild>
            <TabButton icon={Bookmark} label="Saves" />
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <TabButton icon={UserRound} label="Profile" />
          </TabTrigger>
        </View>
      </TabList>
    </Tabs>
  );
}
