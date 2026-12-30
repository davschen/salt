// The website's own files that are too big to go with a page, or that others fetch: web/site, put in the public bucket `site` by
// the deploy (scripts/site-files.mjs). A name holds the start of its file's hash (src/data/page.test.ts), so one never changes.
const env = (globalThis as { Deno?: { env: { get(name: string): string | undefined } } }).Deno?.env;

/** Where they are. Its videos come in parts, as an iPhone asks for them. */
export const FILES = `${env?.get('SUPABASE_URL') ?? 'https://test.supabase.co'}/storage/v1/object/public/site/`;

/** The steps of the front page's recipe, one looping clip each. */
export const CLIPS = [
  'step-1.b4bd177e.mp4',
  'step-2.e05767d0.mp4',
  'step-3.524701f9.mp4',
  'step-4.f33fab8a.mp4',
].map((name) => FILES + name);
/** Plays our streams where the browser can't: hls.js, light, Apache 2.0. */
export const HLS = `${FILES}hls-1.7.5.f7e2119b.js`;
/** Salt's icon, for Stripe's checkout. */
export const ICON = `${FILES}icon.3f63f583.png`;
