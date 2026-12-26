import { Fragment, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { errorText, logEvent, useMe, useSendReport } from '@/data';
import { askToBlock, useSafetyFlow, type About } from './safety-flow';
import { Button, Divider, haptic, Sheet, Text } from '@/ui';

import { REASONS } from './safety-reasons';

/** The report sheet, for whatever's ⋯ asked for it: at the root, and in cook mode, which covers that. */
export function SafetyFlow() {
  const { about, open, close } = useSafetyFlow();
  if (!about) return null;
  return (
    <Sheet open={open} onClose={close} label="Report">
      {open ? <Report key={`${about.kind}-${about.id}`} about={about} onDone={close} /> : null}
    </Sheet>
  );
}

function Report({ about, onDone }: { about: About; onDone: () => void }) {
  const { kind, id, who } = about;
  const send = useSendReport();
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [why, setWhy] = useState('');
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;
  const blocked = useMe((m) => m.blocked.some((b) => b.id === who.id));

  if (send.isSuccess)
    return (
      <View className="gap-3 px-5 pt-1">
        <View className="gap-1">
          <Text variant="subheading">Thanks. We’ll take a look.</Text>
          <Text tone="muted">
            {`If it breaks Salt’s rules, it comes down.${who.id && !blocked ? ` You can also stop seeing ${who.name}.` : ''}`}
          </Text>
        </View>
        <View className="gap-2.5 pt-1">
          <Button size="lg" label="Done" onPress={onDone} />
          {who.id && !blocked ? (
            <Button
              size="lg"
              variant="danger"
              label={`Block ${who.name}`}
              onPress={() => askToBlock({ id: who.id!, name: who.name }, onDone)}
            />
          ) : null}
        </View>
      </View>
    );

  return (
    <View className="gap-3 pt-1">
      <View className="gap-1 px-5">
        <Text variant="subheading">
          {`What’s wrong with this ${kind === 'person' ? 'account' : kind}?`}
        </Text>
        <Text tone="muted">{`${who.name} won’t know you reported it.`}</Text>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Reason">
        {REASONS[kind].map((r, i) => (
          <Fragment key={r}>
            {i ? <View className="mx-5 h-px bg-surface-subtle" /> : null}
            <Pressable
              accessibilityRole="radio"
              accessibilityLabel={r}
              accessibilityState={{ checked: reason === r }}
              onPress={() => {
                haptic('select');
                setReason(r);
                setWhy('');
              }}
              className="min-h-12 flex-row items-center gap-3 px-5">
              <Text className="flex-1">{r}</Text>
              <View
                className={`h-5.5 w-5.5 items-center justify-center rounded-full border ${
                  reason === r ? 'border-action-subtle bg-action' : 'border-surface-strong'
                }`}>
                {reason === r ? <View className="h-2 w-2 rounded-full bg-on-action" /> : null}
              </View>
            </Pressable>
          </Fragment>
        ))}
        <Divider />
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Anything to add? (optional)"
          placeholderTextColor={placeholder}
          maxLength={300}
          multiline
          accessibilityLabel="Anything to add"
          className="min-h-16 px-5 py-3 font-body text-body text-text"
        />
      </View>
      <View className="gap-2 px-5">
        {why ? (
          <Text variant="label" tone="muted" className="text-center">
            {why}
          </Text>
        ) : null}
        <Button
          size="lg"
          label="Send report"
          disabled={!reason}
          loading={send.isPending}
          onPressDisabled={() => setWhy('Pick a reason first')}
          onPress={() =>
            send.mutate(
              { kind, id, reason, note: note.trim() },
              {
                onError: (e) => {
                  logEvent('error', 'safety', `report failed: ${errorText(e)}`);
                  setWhy('Couldn’t send. Check your connection and try again.');
                },
              },
            )
          }
        />
      </View>
    </View>
  );
}
