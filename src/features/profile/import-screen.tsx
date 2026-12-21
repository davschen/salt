import { File } from 'expo-file-system';
import { useState } from 'react';
import { View } from 'react-native';

import { dateOf, errorText, importSubstack, logEvent, type ImportResult } from '@/data';
import { Button, Divider, Text } from '@/ui';

import { SubPage } from './sub-page';

/** Opens the system file picker for a CSV; its text, or null if cancelled. */
export async function pickCsv(): Promise<string | null> {
  const picked = await File.pickFileAsync({
    mimeTypes: ['text/csv', 'text/comma-separated-values', 'public.comma-separated-values-text'],
  });
  if (picked.canceled) return null;
  return picked.result.text();
}

const longDate = (iso: string) =>
  dateOf(iso.slice(0, 10)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

/**
 * /import: Import paying fans. A creator uploads their Substack paid subscriber list; those fans
 * get this creator's recipes on salt free for 90 days, so nobody pays twice while they move over.
 */
export function ImportScreen() {
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);

  const upload = async () => {
    setWhy('');
    try {
      const csv = await pickCsv();
      if (csv === null) return;
      setBusy(true);
      setResult(await importSubstack(csv));
    } catch (e) {
      logEvent('error', 'import', errorText(e));
      setWhy(e instanceof Error && e.message ? e.message : "Couldn't import that file.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SubPage>
      <View className="gap-5 px-5 pt-5">
        <Text tone="muted">
          {
            "Your paying Substack fans get your recipes on salt free for 90 days. Upload your paid subscriber list from Substack's settings, and upload it again each month."
          }
        </Text>
        <View className="gap-2">
          <Button
            label="Upload Substack list"
            size="lg"
            loading={busy}
            onPress={() => void upload()}
          />
          {why ? (
            <Text variant="label" tone="muted" className="text-center">
              {why}
            </Text>
          ) : null}
        </View>

        {result ? (
          <View className="overflow-hidden rounded-lg border border-surface-subtle bg-surface">
            <Count label="Paying subscribers found" n={result.paid} />
            <Divider strength="subtle" />
            <Count label="Already on salt" n={result.matched} />
            <Divider strength="subtle" />
            <Count label="Added" n={result.added} />
            <Divider strength="subtle" />
            <Count label="Removed" n={result.removed} />
            <Divider strength="subtle" />
            <Text tone="muted" className="px-4 py-3">
              {`Free on salt until ${longDate(result.expiresAt)}.`}
            </Text>
          </View>
        ) : null}
      </View>
    </SubPage>
  );
}

function Count({ label, n }: { label: string; n: number }) {
  return (
    <View className="min-h-12 flex-row items-center justify-between px-4">
      <Text>{label}</Text>
      <Text variant="body-strong">{n}</Text>
    </View>
  );
}
