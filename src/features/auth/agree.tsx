import { openBrowserAsync } from 'expo-web-browser';

import { Text } from '@/ui';

import { OPEN } from '../../../supabase/functions/_shared/text-page';

const page = (name: string) => () => void openBrowserAsync(`https://cookwithsalt.com/${name}`);

/** Under Continue, once both pages are open (`OPEN`): Apple wants a yes to the rules where people can post. */
export function Agree({ open = OPEN }: { open?: string[] }) {
  if (!open.includes('terms') || !open.includes('privacy')) return null;
  return (
    <Text variant="caption" tone="subtle" className="pt-3 text-center">
      {'By continuing you agree to\u00a0the '}
      <Text
        variant="caption"
        tone="muted"
        accessibilityRole="link"
        className="underline"
        onPress={page('terms')}>
        Terms
      </Text>
      {' and '}
      <Text
        variant="caption"
        tone="muted"
        accessibilityRole="link"
        className="underline"
        onPress={page('privacy')}>
        {'Privacy\u00a0Policy'}
      </Text>
    </Text>
  );
}
