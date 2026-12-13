import { Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { useMe } from '@/data';
import { TAB_BAR_CLEARANCE } from '@/lib/layout';
import { useSaveFlow } from '@/lib/save-flow';
import { Button, Checkbox, Divider, Icon, Sheet, Text } from '@/ui';

/**
 * Mounted once at the root: the "Saved to All" bar after saving, and the Save to folder drawer
 * (your folders as checkboxes, plus a field to make a new one). State: `@/lib/save-flow`.
 */
export function SaveFlow() {
  const insets = useSafeAreaInsets();
  const shadow = useCSSVariable('--shadow-overlay') as string | undefined;
  const { recipeId, bar, drawer, openDrawer, close } = useSaveFlow();

  // The bar goes away by itself after a few seconds.
  useEffect(() => {
    if (!bar) return;
    const t = setTimeout(() => useSaveFlow.setState({ bar: false }), 4000);
    return () => clearTimeout(t);
  }, [bar, recipeId]);

  return (
    <>
      {bar ? (
        <View
          pointerEvents="box-none"
          className="absolute inset-x-0 items-center px-5"
          style={{ bottom: insets.bottom + TAB_BAR_CLEARANCE }}>
          <View
            accessibilityLiveRegion="polite"
            className="w-full flex-row items-center justify-between rounded-full border border-secondary-subtle bg-secondary py-1.5 pr-1.5 pl-5"
            style={{ boxShadow: shadow }}>
            <Text variant="label">Saved to All</Text>
            <Button label="Add to folder" size="sm" onPress={() => openDrawer()} />
          </View>
        </View>
      ) : null}
      <Sheet open={drawer} onClose={close} label="Save to folder">
        {recipeId ? <FolderPicker recipeId={recipeId} /> : null}
      </Sheet>
    </>
  );
}

function FolderPicker({ recipeId }: { recipeId: string }) {
  const folders = useMe((m) => m.folders);
  const toggleInFolder = useMe((m) => m.toggleInFolder);
  const createFolder = useMe((m) => m.createFolder);
  const placeholder = useCSSVariable('--color-text-subtle') as string;
  const [name, setName] = useState('');
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    try {
      const id = await createFolder(name);
      toggleInFolder(id, recipeId);
      setName('');
      setWhy('');
    } catch {
      setWhy("Couldn't make the folder. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="gap-3 pt-1">
      <Text variant="heading" className="px-5">
        Save to folder
      </Text>
      <Text tone="muted" className="px-5">
        {"It's in All. Add it to folders too."}
      </Text>
      <View>
        <Divider />
        {folders.map((f) => (
          <View key={f.id}>
            <View className="px-5">
              <Checkbox
                label={f.name}
                checked={f.recipes.includes(recipeId)}
                onChange={() => toggleInFolder(f.id, recipeId)}
              />
            </View>
            <Divider />
          </View>
        ))}
        <View className="flex-row items-center gap-2 px-5 py-2">
          <Icon icon={Plus} size={20} tone="muted" />
          <TextInput
            value={name}
            onChangeText={(v) => {
              setName(v);
              setWhy('');
            }}
            onSubmitEditing={() => name.trim() && void create()}
            placeholder="New folder, like Weeknight dinners"
            placeholderTextColor={placeholder}
            maxLength={40}
            returnKeyType="done"
            accessibilityLabel="New folder name"
            className="flex-1 py-2 font-body text-body text-text"
          />
          <Button
            label="Create"
            size="sm"
            disabled={!name.trim()}
            loading={busy}
            onPressDisabled={() => setWhy('Name the folder first')}
            onPress={() => void create()}
          />
        </View>
        <Divider />
      </View>
      {why ? (
        <Text variant="label" tone="muted" className="px-5">
          {why}
        </Text>
      ) : null}
    </View>
  );
}
