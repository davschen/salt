import { Send } from 'lucide-react-native';
import { Fragment } from 'react';
import { View } from 'react-native';

import { errorText, logEvent, useCreator, useCreatorRecipes, useMe } from '@/data';
import { Avatar, Text, Toggle } from '@/ui';

import { RowDivider, Section, SettingsRow } from './settings-row';
import { SubPage } from './sub-page';

/**
 * /emails: which emails you get and send. Fans choose, per creator they subscribe to, whether
 * new recipes arrive by email; creators choose whether posting emails their subscribers.
 */
export function EmailsScreen() {
  const myId = useMe((m) => m.id);
  const subscriptions = useMe((m) => m.subscriptions);
  const setSettings = useMe((m) => m.setSettings);
  const { data: mine } = useCreator(myId);
  const { data: recipes = [] } = useCreatorRecipes(myId);

  return (
    <SubPage>
      {recipes.length ? (
        <Section title="Your recipes">
          <SettingsRow
            icon={Send}
            label="Email subscribers when I post"
            trailing={
              <Toggle
                label="Email subscribers when I post"
                value={mine?.emailOnPublish ?? true}
                onChange={(on) =>
                  void setSettings({ emailOnPublish: on }).catch((e: unknown) =>
                    logEvent('error', 'emails', errorText(e)),
                  )
                }
              />
            }
          />
        </Section>
      ) : null}

      <Section title="New recipes from">
        {subscriptions.length ? (
          subscriptions.map((id, i) => (
            <Fragment key={id}>
              {i ? <RowDivider /> : null}
              <CreatorRow id={id} />
            </Fragment>
          ))
        ) : (
          <Text tone="muted" className="px-5 pt-2">
            When you subscribe to a creator, you can get an email each time they post a recipe.
          </Text>
        )}
      </Section>
    </SubPage>
  );
}

/** A creator you subscribe to, with the switch for their new-recipe emails. */
function CreatorRow({ id }: { id: string }) {
  const { data: creator } = useCreator(id);
  const on = useMe((m) => !m.emailsOff.includes(id));
  const setRecipeEmails = useMe((m) => m.setRecipeEmails);
  const name = creator?.name ?? '';
  return (
    <View className="min-h-14 flex-row items-center gap-3 px-5">
      <Avatar name={name} photo={creator?.photo} size="sm" />
      <Text className="flex-1" numberOfLines={1}>
        {name}
      </Text>
      <Toggle
        label={`New recipes from ${name}`}
        value={on}
        onChange={(next) =>
          void setRecipeEmails(id, next).catch((e: unknown) =>
            logEvent('error', 'emails', errorText(e)),
          )
        }
      />
    </View>
  );
}
