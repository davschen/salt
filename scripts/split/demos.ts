// One-off: takes the old demo recipes away through the demo-media function. Run by split-test.
const FN = 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/demo-media';
const me = await fetch(`${Deno.env.get('ACTIONS_ID_TOKEN_REQUEST_URL')}&audience=salt-demos`, {
  headers: { authorization: `Bearer ${Deno.env.get('ACTIONS_ID_TOKEN_REQUEST_TOKEN')}` },
});
const r = await fetch(`${FN}?do=remove-old`, {
  method: 'POST',
  headers: { 'x-github': (await me.json()).value },
  body: '{}',
});
console.log(r.ok ? 'REMOVED' : 'FAILED', r.status, await r.text());
