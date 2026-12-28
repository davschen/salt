import { Send } from 'lucide-react-native';
import { Fragment } from 'react';
import { View } from 'react-native';

import { errorText, logEvent, useCreator, useCreatorRecipes, useMe, type NewsKind } from '@/data';
import { Avatar, Text, toast, Toggle } from '@/ui';

import { RowDivider, Section, SettingsRow } from './settings-row';
import { SubPage } from './sub-page';

const NEWS: { title: string; kinds: [NewsKind, string][] }[] = [
  {
    title: 'From others',
    kinds: [
      ['recipe', 'New recipes from people you follow'],
      ['reply', 'Replies to your comments'],
    ],
  },
  {
    title: 'Your recipes',
    kinds: [
      ['comment', 'Comments'],
      ['subscriber', 'New subscribers'],
      ['payout', 'Payouts'],
    ],
  },
];

/** A switch that couldn't be saved goes back by itself; this says why. */
const failed = (area: string) => (e: unknown) => {
  logEvent('error', area, errorText(e));
  toast('That didn’t work. Check your connection and try again');
};

/**
 * /notification-settings and /emails: which news and emails you get, and whether posting emails your subscribers.
 * Everything is on until you turn it off.
 */
export function WhatYouGetScreen() {
  const myId = useMe((m) => m.id);
  const newsOff = useMe((m) => m.newsOff);
  const setNews = useMe((m) => m.setNews);
  const subscriptions = useMe((m) => m.subscriptions);
  const setSettings = useMe((m) => m.setSettings);
  const { data: mine } = useCreator(myId);
  const { data: recipes = [] } = useCreatorRecipes(myId);

  return (
    <SubPage>
      <Text variant="subheading" accessibilityRole="header" className="px-5 pt-5">
        Notifications
      </Text>
      {NEWS.map(({ title, kinds }, i) => (
        <Section key={title} title={title} first={!i}>
          {kinds.map(([kind, label], n) => (
            <Fragment key={kind}>
              {n ? <RowDivider /> : null}
              <View className="min-h-14 flex-row items-center gap-3.5 px-5">
                <Text className="flex-1">{label}</Text>
                <Toggle
                  label={label}
                  value={!newsOff.includes(kind)}
                  onChange={(on) => void setNews(kind, on).catch(failed('news'))}
                />
              </View>
            </Fragment>
          ))}
        </Section>
      ))}
      <Text variant="caption" tone="subtle" className="px-5 pt-1">
        To mute one person, use ⋯ on their page.
      </Text>

      <Text variant="subheading" accessibilityRole="header" className="px-5 pt-9">
        Emails
      </Text>
      {recipes.length ? (
        <Section title="Your recipes" first>
          <SettingsRow
            icon={Send}
            label="Email subscribers when I post"
            trailing={
              <Toggle
                label="Email subscribers when I post"
                value={mine?.emailOnPublish ?? true}
                onChange={(on) => void setSettings({ emailOnPublish: on }).catch(failed('emails'))}
              />
            }
          />
        </Section>
      ) : null}
      <Section title="New recipes from" first={!recipes.length}>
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
        onChange={(next) => void setRecipeEmails(id, next).catch(failed('emails'))}
      />
    </View>
  );
}
