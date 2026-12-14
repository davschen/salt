import { NativeTabs } from 'expo-router/native-tabs';
import { useCSSVariable } from 'uniwind';

/**
 * The app's tabs on the platform's own tab bar (Liquid Glass on iOS 26, Material on Android).
 * Icon-only as before: the hidden labels are what screen readers say. Selected icons are filled
 * and in `text`; the others in `text-subtle`.
 */
export function AppTabs() {
  const text = useCSSVariable('--color-text') as string;
  const subtle = useCSSVariable('--color-text-subtle') as string;
  return (
    <NativeTabs tintColor={text} iconColor={{ default: subtle, selected: text }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
        <NativeTabs.Trigger.Label hidden>Home</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="saves">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'bookmark', selected: 'bookmark.fill' }}
          md="bookmark"
        />
        <NativeTabs.Trigger.Label hidden>Saves</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} md="person" />
        <NativeTabs.Trigger.Label hidden>Profile</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
