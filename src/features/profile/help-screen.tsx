import { openBrowserAsync } from 'expo-web-browser';
import { CircleHelp, FileText, ShieldCheck } from 'lucide-react-native';
import { Fragment } from 'react';
import { View } from 'react-native';

import { OPEN } from '../../../supabase/functions/_shared/text-page';
import { RowDivider, SettingsRow } from './settings-row';
import { SubPage } from './sub-page';

/** The website's pages, each once it's open (`OPEN` in `_shared/text-page.ts`). Apple looks for them in the app. */
const PAGES = [
  ['help', 'Help', CircleHelp],
  ['terms', 'Terms', FileText],
  ['privacy', 'Privacy', ShieldCheck],
] as const;
export const helpPages = PAGES.filter(([page]) => OPEN.includes(page));

/** /help-and-terms */
export function HelpScreen() {
  return (
    <SubPage>
      <View className="pt-2">
        {helpPages.map(([page, label, icon], i) => (
          <Fragment key={page}>
            {i ? <RowDivider /> : null}
            <SettingsRow
              icon={icon}
              label={label}
              onPress={() => void openBrowserAsync(`https://cookwithsalt.com/${page}`)}
            />
          </Fragment>
        ))}
      </View>
    </SubPage>
  );
}
