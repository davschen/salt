// cookwithsalt.com, a Cloudflare Worker. It only passes on what the `page` server function answers
// (supabase/functions/page), so this is put in Cloudflare once and the pages change with every push. Which copy of Salt
// answers is the Worker's setting `PAGES`; without it the test copy (docs/settings.md).
const TEST = 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/page';

export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'GET' && request.method !== 'HEAD')
      return new Response('Not here', { status: 405 });
    const url = new URL(request.url);
    if (url.hostname.startsWith('www.'))
      return Response.redirect(`https://${url.hostname.slice(4)}${url.pathname}`, 301);

    // What follows a "?" changes nothing, so it can't ask the server again and again.
    const key = new Request(url.origin + url.pathname);
    let answer = await caches.default.match(key);
    if (!answer) {
      const from = await fetch(
        `${env?.PAGES || TEST}?path=${encodeURIComponent(url.pathname)}`,
      ).catch(() => null);
      if (!from?.ok)
        return new Response('Something went wrong. Try again in a minute.', { status: 503 });
      const { status, headers, body, base64 } = await from.json();
      const bytes = base64 ? Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)) : body;
      answer = new Response(bytes, { status, headers });
      if (status < 500) ctx.waitUntil(caches.default.put(key, answer.clone()));
    }
    return request.method === 'HEAD' ? new Response(null, answer) : answer;
  },
};
