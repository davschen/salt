/// <reference types="node" />

import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
// 43 since 2026-12-19: the swipeable tab pager needs react-native-tab-view and its pager view.
// 44 since 2026-12-20: expo-haptics, for the feel of each kind of tap.
// 43 again: expo-device was unused.
// 45 since 2026-12-22: expo-audio and expo-notifications, for cook timers.
// 46: expo-image-manipulator, to get a video's frames off the phone for the splitter.
// 47: expo-clipboard, for "Paste recipe" (owner's approved prototype, 2026-12-23).
// 51: expo-network, so a new recipe waits for the connection instead of failing (2026-12-26).
// 52: masked-view (in Expo Go), so that the blur at the top of every page thins out (owner, 2026-12-30).
const MAX_DEPENDENCIES = 52;

test('package.json stays within the dependency budget', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
  };
  const count = Object.keys(pkg.dependencies ?? {}).length;
  expect(count, `${count} dependencies`).toBeLessThanOrEqual(MAX_DEPENDENCIES);
});
