// The nightly look at cookwithsalt.com: does everything on the front page come? Tested in src/data/page.test.ts.
import { SITE } from './page.ts';
import { HLS, ICON } from './site.ts';

const WEBSITE = `${SITE}/`;

/** Every file a page names, once each. */
export const named = (html: string, page = WEBSITE): string[] => [
  ...new Set(
    [...html.matchAll(/(?:\ssrc="|url\(["']?)([^"')]+)/g)]
      .map((m) => m[1].replaceAll('&amp;', '&'))
      .filter((u) => !u.startsWith('data:'))
      .map((u) => new URL(u, page).href),
  ),
];

/** What doesn't come, in words; empty when all does. A video has to come in parts, or an iPhone doesn't play it. */
export async function frontCheck(get: typeof fetch = fetch): Promise<string[]> {
  const page = await get(WEBSITE);
  if (!page.ok) return [`the page itself (${page.status})`];
  const html = await page.text();
  const files = [...named(html), HLS, ICON];
  const wrong = files.some((u) => u.endsWith('.mp4')) ? [] : ['cook mode has no videos'];
  for (const url of files) {
    const video = url.endsWith('.mp4');
    const res = await get(url, video ? { headers: { range: 'bytes=0-1' } } : undefined).catch(
      () => null,
    );
    await res?.body?.cancel();
    // Without its token: that's a key.
    if (video ? res?.status !== 206 : !res?.ok)
      wrong.push(`${url.split('?')[0]} (${res?.status ?? 'no answer'})`);
  }
  return wrong;
}
