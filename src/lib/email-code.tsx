import { TextInput, View, type TextInputProps } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { errorText } from '@/data';
import { Divider, Text } from '@/ui';

/** How long the emailed code is. All of it there, it goes on by itself. */
export const CODE = 8;
export const WRONG = 'That code is wrong or too old. Check it, or send a new one';
export const offline = (e: unknown) => /network|fetch/i.test(errorText(e));
export const OFFLINE = 'Couldn’t reach Salt. Check your connection and try again';
/** One was sent less than a minute ago. */
export const tooSoon = (e: unknown) =>
  /rate_limit/.test((e as { code?: string } | null)?.code ?? '');

/** One field between two lines, ready to type. */
export function LineField({ label, ...input }: { label: string } & TextInputProps) {
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;
  return (
    <View className="-mx-5">
      <Divider />
      <View className="gap-1 px-5 pt-3">
        <Text variant="label" tone="muted">
          {label}
        </Text>
        <TextInput
          autoFocus
          accessibilityLabel={label}
          placeholderTextColor={placeholder}
          returnKeyType="go"
          submitBehavior="submit"
          // 44 of its own with the text in the middle, 12 of it the space above and below: only as high as its
          // letters, iOS put them too low while the page was still coming in, and cut them (2026-12-27).
          className="-mt-3 min-h-11 font-body text-field text-text"
          {...input}
        />
      </View>
      <Divider />
    </View>
  );
}
