// Together AI's key is only in Supabase: its questions go through our own `rehearsal` function, with the token GitHub signs
// for split-test.yml. Import this before anything that asks. What each answer cost is counted in `used`.
const THEIRS = 'https://us-api.together.ai/v1/chat/completions';
const OURS = 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/rehearsal';
export const used = { asked: 0, in: 0, cached: 0, out: 0 };
/** For each streamed answer: ms to its first step and to its end, as our server saw them. */
export const times: { first: number; total: number }[] = [];

let token = { value: '', until: 0 };
async function ticket() {
  if (Date.now() < token.until) return token.value;
  const res = await real(
    `${Deno.env.get('ACTIONS_ID_TOKEN_REQUEST_URL')}&audience=salt-rehearsal`,
    { headers: { authorization: `bearer ${Deno.env.get('ACTIONS_ID_TOKEN_REQUEST_TOKEN')}` } },
  );
  token = { value: (await res.json()).value, until: Date.now() + 120_000 };
  return token.value;
}

const count = (text: string) => {
  // The last count in an answer is the whole one.
  const last = (name: string) =>
    Number([...text.matchAll(new RegExp(`"${name}":\\s*(\\d+)`, 'g'))].at(-1)?.[1] ?? 0);
  used.asked++;
  used.in += last('prompt_tokens');
  used.cached += last('cached_tokens');
  used.out += last('completion_tokens');
};

const real = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  if (String(input) !== THEIRS) return real(input, init);
  const body = JSON.parse(String(init!.body));
  const res = await real(OURS, {
    ...init,
    headers: {
      'content-type': 'application/json',
      // Packed for the trip, a streamed answer arrives all at once.
      'accept-encoding': 'identity',
      'x-github': await ticket(),
    },
    body: JSON.stringify({ act: 'together', timed: body.stream, body }),
  });
  if (!res.ok || !res.body) return res;
  if (body.stream) {
    const { first, total, sse } = await res.json();
    times.push({ first, total });
    count(sse);
    return new Response(sse, { headers: { 'content-type': 'text/event-stream' } });
  }
  const [give, keep] = res.body.tee();
  new Response(keep).text().then(count, () => {});
  return new Response(give, res);
};
