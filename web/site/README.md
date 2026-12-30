The website's own files. The deploy puts them in the public bucket `site` (`scripts/site-files.mjs`), and
`supabase/functions/_shared/site.ts` says what each is for. A changed file gets a new name: the start of its SHA-256 is in it.
hls.js is by its authors, Apache 2.0 (github.com/video-dev/hls.js).
