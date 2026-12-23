// One-off: rehearses payouts in Stripe's sandbox through the demo-media function. Run by split-test.
const FN = 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/demo-media';
const me = await fetch(`${Deno.env.get('ACTIONS_ID_TOKEN_REQUEST_URL')}&audience=salt-demos`, {
  headers: { authorization: `Bearer ${Deno.env.get('ACTIONS_ID_TOKEN_REQUEST_TOKEN')}` },
});
const r = await fetch(`${FN}?do=try-payouts`, {
  method: 'POST',
  headers: { 'x-github': (await me.json()).value },
  body: '{}',
});
console.log(r.ok ? 'TRIED' : 'FAILED', r.status, await r.text());
