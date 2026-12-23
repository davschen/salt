# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e/budget.spec.ts >> package.json stays within the dependency budget
- Location: e2e/budget.spec.ts:29:1

# Error details

```
Error: 43 dependencies

expect(received).toBeLessThanOrEqual(expected)

Expected: <= 42
Received:    43
```

# Test source

```ts
  1  | /// <reference types="node" />
  2  | 
  3  | import { expect, test } from '@playwright/test';
  4  | import { readFileSync, readdirSync, statSync } from 'node:fs';
  5  | import { join } from 'node:path';
  6  | import { gzipSync } from 'node:zlib';
  7  | 
  8  | const ROOT = process.cwd();
  9  | const MAX_BUNDLE_BYTES = 1.1 * 1024 * 1024;
  10 | // 42 since 2026-12-19: the swipeable tab pager needs react-native-tab-view and its pager view.
  11 | const MAX_DEPENDENCIES = 42;
  12 | 
  13 | test('web bundle stays within the gzipped size budget', () => {
  14 |   const web = join(ROOT, 'dist', '_expo', 'static', 'js', 'web');
  15 |   const bundles = readdirSync(web).filter((name) => name.endsWith('.js'));
  16 |   expect(bundles.length, 'no web bundles found; run the web export first').toBeGreaterThan(0);
  17 | 
  18 |   const total = bundles.reduce((sum, name) => {
  19 |     const file = join(web, name);
  20 |     expect(statSync(file).isFile(), file).toBe(true);
  21 |     return sum + gzipSync(readFileSync(file)).length;
  22 |   }, 0);
  23 | 
  24 |   expect(total, `gzipped web JS is ${(total / 1024 / 1024).toFixed(2)} MB`).toBeLessThanOrEqual(
  25 |     MAX_BUNDLE_BYTES,
  26 |   );
  27 | });
  28 | 
  29 | test('package.json stays within the dependency budget', () => {
  30 |   const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
  31 |     dependencies?: Record<string, string>;
  32 |   };
  33 |   const count = Object.keys(pkg.dependencies ?? {}).length;
> 34 |   expect(count, `${count} dependencies`).toBeLessThanOrEqual(MAX_DEPENDENCIES);
     |                                          ^ Error: 43 dependencies
  35 | });
  36 | 
```