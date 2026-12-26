// The app's icon, opening screen and favicon, from the wordmark's drawing: node scripts/icons.mjs (needs Chrome, CHROME_PATH).
// Cream on the dark mode background, 7.2% of its width to the right and 9% of its height up (docs/design-system.md, 11).
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

const drawn = /DRAWN =\s*'([^']+)'/.exec(
  readFileSync('supabase/functions/_shared/wordmark.ts', 'utf8'),
)[1];
const [W, H] = [1023.8, 760];
/** The wordmark, `wide` of a square of `size`. */
const svg = (size, wide, color, ground = '') => {
  const w = size * wide;
  const h = (w * H) / W;
  const [x, y] = [(size - w) / 2 + 0.072 * w, (size - h) / 2 - 0.09 * h];
  const k = w / W;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${ground && `<rect width="${size}" height="${size}" fill="${ground}"/>`}<path transform="translate(${(x - 28 * k).toFixed(3)} ${(y + 740 * k).toFixed(3)}) scale(${k.toFixed(6)})" fill="${color}" d="${drawn}"/></svg>`;
};
const [CREAM, DARK] = ['#F4ECE0', '#1A1613'];
writeFileSync('assets/salt.icon/Assets/wordmark.svg', svg(1024, 0.7, CREAM));

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const draw = async (name, size, ...how) => {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>*{margin:0}svg{display:block}</style>${svg(size, ...how)}`);
  await page.screenshot({ path: `assets/images/${name}.png`, omitBackground: true });
  await page.close();
};
await draw('icon', 1024, 0.7, CREAM, DARK);
await draw('favicon', 48, 0.8, CREAM, DARK);
// Android cuts its icon out of the middle two thirds: 70% of what's left, inside the circle that always shows.
await draw('android-icon-foreground', 1024, 0.467, CREAM);
await draw('android-icon-monochrome', 1024, 0.467, '#FFFFFF');
await draw('android-icon-background', 1024, 0, DARK, DARK);
// Shown 200 wide (app.json), so the wordmark is 150.
await draw('splash-icon', 800, 0.75, CREAM);
await browser.close();
