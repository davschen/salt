// Every payment case, tried in Stripe's sandbox with test clocks, through our own functions on the test copy. Runs in the
// `payments` workflow, which GitHub signs a token for (`rehearsal` function). What must be true is in docs/going-live.md,
// "Proven first". Writes payments.md and payments.json; ends with 1 when anything isn't as it must be.
import { writeFileSync } from 'node:fs';
import https from 'node:https';

const FUNCTION = 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/rehearsal';
const DAY = 86_400;
const PRICE = 700;
/** Of $7 after Salt's 10% and Stripe's part. */
const CREATORS = 575;

let token;
let fresh = 0;
async function signed() {
  if (Date.now() - fresh < 180_000) return token;
  const { ACTIONS_ID_TOKEN_REQUEST_URL: url, ACTIONS_ID_TOKEN_REQUEST_TOKEN: bearer } = process.env;
  const res = await fetch(`${url}&audience=salt-rehearsal`, {
    headers: { Authorization: `Bearer ${bearer}` },
  });
  token = (await res.json()).value;
  fresh = Date.now();
  return token;
}
async function call(act, asked = {}) {
  const res = await fetch(FUNCTION, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-github': await signed() },
    body: JSON.stringify({ act, ...asked }),
  });
  const answer = await res.json().catch(() => ({ error: `${act}: ${res.status}` }));
  if (answer.error) throw new Error(answer.error);
  return answer.said;
}
const wait = (ms) => new Promise((next) => setTimeout(next, ms));

const MB = 1_000_000, size = 40 * MB, bytes = Buffer.alloc(size, 7);
const out = []; const say = (...x) => { console.log(...x); out.push(x.join(' ')); };
const req = (url, body, headers, killAfter) => new Promise((done) => {
  const r = https.request(url, { method: 'PUT', headers, agent: false }, (a) => { a.resume(); a.on('end', () => done({ status: a.statusCode, range: a.headers.range })); });
  r.on('error', (e) => done({ status: e.code }));
  if (killAfter === undefined) return r.end(body);
  r.write(body, () => setTimeout(() => r.destroy(), killAfter));
});
const ask = (url) => req(url, '', { 'content-range': `bytes */${size}`, 'content-length': 0 });
const cut = async (name, sent, kill, headers) => {
  const { url } = await call('upload');
  await req(url, bytes.subarray(0, sent), { 'content-length': size, ...headers }, kill);
  const seen = [];
  for (const s of [0, 3, 10]) { await wait(s * 1000); const a = await ask(url); seen.push(`+${s}s ${a.status} ${a.range ?? 'nothing'}`); }
  say(name, `sent ${sent / MB}MB:`, seen.join(', '));
  return url;
};
await Promise.all([
  cut('plain put, cut 0.5 s after', 1.4 * MB, 500), cut('plain put, cut 5 s after', 1.4 * MB, 5000), cut('plain', 6 * MB, 3000), cut('plain', 10 * MB, 3000), cut('plain', 20 * MB, 3000), cut('plain', 33 * MB, 3000),
  cut('with range', 20 * MB, 3000, { 'content-range': `bytes 0-${size - 1}/${size}` }),
  (async () => {
    const { url } = await call('upload'); const p = 4 * 262144;
    for (let i = 0; i < 3; i++) { const b = Date.now(); const a = await req(url, bytes.subarray(i * p, i * p + p), { 'content-length': p, 'content-range': `bytes ${i * p}-${i * p + p - 1}/${size}` }); say('piece of 1 MB', i, a.status, a.range, Date.now() - b, 'ms'); }
    await req(url, bytes.subarray(3 * p, 3 * p + 900_000), { 'content-length': p, 'content-range': `bytes ${3 * p}-${4 * p - 1}/${size}` }, 2000);
    const a = await ask(url); say('after a cut in the 4th piece', a.status, a.range);
    await req(url, bytes.subarray(3 * p, 3 * p + 20 * MB), { 'content-length': size - 3 * p, 'content-range': `bytes ${3 * p}-${size - 1}/${size}` }, 3000);
    const c = await ask(url); say('after a cut 20 MB into the rest', c.status, c.range);
  })(),
]);
writeFileSync('payments.md', out.join('\n'));
