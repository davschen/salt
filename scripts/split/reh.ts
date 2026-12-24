const me = await fetch(`${Deno.env.get('ACTIONS_ID_TOKEN_REQUEST_URL')}&audience=salt-rehearsal`, { headers: { authorization: `Bearer ${Deno.env.get('ACTIONS_ID_TOKEN_REQUEST_TOKEN')}` } });
const r = await fetch('https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/payout-rehearsal?do=try-payouts', { method: 'POST', headers: { 'x-github': (await me.json()).value }, body: '{}' });
console.log('TRIED', r.status, await r.text());
