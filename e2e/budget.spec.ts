/// <reference types="node" />

import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const ROOT = process.cwd();
const MAX_BUNDLE_BYTES = 1.1 * 1024 * 1024;
// 43 since 2026-12-19: the swipeable tab pager needs react-native-tab-view and its pager view.
// 44 since 2026-12-20: expo-haptics, for the feel of each kind of tap.
// 43 again: expo-device was unused.
// 45 since 2026-12-22: expo-audio and expo-notifications, for cook timers.
// 46: expo-image-manipulator, to get a video's frames off the phone for the splitter.
// 47: expo-clipboard, for "Paste recipe" (owner's approved prototype, 2026-12-23).
// 51: expo-network, so a new recipe waits for the connection instead of failing (2026-12-26).
const MAX_DEPENDENCIES = 51;

test('web bundle stays within the gzipped size budget', () => {
  const web = join(ROOT, 'dist', '_expo', 'static', 'js', 'web');
  const bundles = readdirSync(web).filter((name) => name.endsWith('.js'));
  expect(bundles.length, 'no web bundles found; run the web export first').toBeGreaterThan(0);

  const total = bundles.reduce((sum, name) => {
    const file = join(web, name);
    expect(statSync(file).isFile(), file).toBe(true);
    return sum + gzipSync(readFileSync(file)).length;
  }, 0);

  expect(total, `gzipped web JS is ${(total / 1024 / 1024).toFixed(2)} MB`).toBeLessThanOrEqual(
    MAX_BUNDLE_BYTES,
  );
});

test('package.json stays within the dependency budget', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
  };
  const count = Object.keys(pkg.dependencies ?? {}).length;
  expect(count, `${count} dependencies`).toBeLessThanOrEqual(MAX_DEPENDENCIES);
});
