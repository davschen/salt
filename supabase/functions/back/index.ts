// Stripe's pages (checkout, onboarding, billing) return here; this reopens the app.
// Only the app's own link schemes are followed, so it can't be used to redirect elsewhere.
const ALLOWED = /^(salt|exp|exps):\/\//;

export default {
  fetch(req: Request) {
    const to = new URL(req.url).searchParams.get('to') ?? '';
    if (ALLOWED.test(to)) return Response.redirect(to, 302);
    return new Response('All done. You can go back to Salt.', {
      headers: { 'content-type': 'text/plain' },
    });
  },
};
