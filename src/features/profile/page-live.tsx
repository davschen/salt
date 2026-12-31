import { Check, Copy, Share } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { useOnTabs } from '@/lib/layout';
import { copyPage, sharePage, useMyPage, usePageLive } from '@/lib/link';
import { LinkRow } from '@/lib/link-row';
import { Sentences } from '@/lib/sentences';
import { Button, Divider, Sheet, Text } from '@/ui';

/**
 * "Your page is live", once, after the first recipe is posted: the link for their bio. Mounted at the root; it waits
 * until they're on one of the main pages.
 */
export function PageLive() {
  const wants = usePageLive((s) => s.open);
  const tabs = useOnTabs();
  const page = useMyPage();
  return (
    <Sheet
      open={wants && tabs && page !== null}
      onClose={() => usePageLive.setState({ open: false })}
      label="Your page is live">
      {page ? (
        <View className="pt-2">
          <View className="gap-3 px-5 pb-6">
            <Text variant="title" numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">
              Your page is live
            </Text>
            <Sentences tone="muted">
              {['Put this link in your bio.', 'It opens your recipes, no app needed.']}
            </Sentences>
          </View>
          <Divider />
          <LinkRow />
          <Divider />
          <View className="gap-2 px-5 pt-6">
            <CopyLink page={page} />
            <Button
              size="lg"
              variant="secondary"
              label="Share"
              icon={Share}
              onPress={() => sharePage(page)}
            />
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

/** Says it on itself for two seconds. */
function CopyLink({ page }: { page: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);
  return (
    <Button
      size="lg"
      label={copied ? 'Copied' : 'Copy link'}
      icon={copied ? Check : Copy}
      haptic={null}
      onPress={() => void copyPage(page, false).then(() => setCopied(true))}
    />
  );
}
