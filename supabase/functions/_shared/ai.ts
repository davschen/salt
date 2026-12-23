// The one place that knows which AI model salt uses and how to talk to it. Functions give it
// words and pictures and get text back; prompts and the checks on answers live with each function
// and don't depend on the provider. To move to another model, change this file only.
import type { Question } from './ask.ts';

export type { Question };

const PROVIDER = {
  url: 'https://api.anthropic.com/v1/messages',
  key: 'ANTHROPIC_API_KEY',
  model: 'claude-haiku-5-5',
};

export const hasAI = () => Boolean(Deno.env.get(PROVIDER.key));

async function send(
  { system, parts, maxTokens, timeout, think }: Question,
  stream: boolean,
): Promise<Response> {
  const body = JSON.stringify({
    model: PROVIDER.model,
    max_tokens: maxTokens,
    ...(think
      ? { thinking: { type: 'adaptive' }, output_config: { effort: 'low' } }
      : { thinking: { type: 'disabled' } }),
    stream,
    system,
    messages: [
      {
        role: 'user',
        content: parts.map((p) =>
          typeof p === 'string'
            ? { type: 'text', text: p }
            : { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: p.jpeg } },
        ),
      },
    ],
  });
  const ask = () =>
    fetch(PROVIDER.url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': Deno.env.get(PROVIDER.key)!,
        'anthropic-version': '2023-06-01',
      },
      signal: AbortSignal.timeout(timeout),
      body,
    });
  let answer = await ask();
  // Busy: once more in a moment.
  if (answer.status === 429 || answer.status >= 500) {
    await answer.body?.cancel();
    await new Promise((next) => setTimeout(next, 700));
    answer = await ask();
  }
  // Its error can repeat what was sent: only its kind is safe to log.
  if (!answer.ok) {
    const { error } = await answer.json().catch(() => ({}));
    throw new Error(`the model answered ${answer.status} ${error?.type ?? ''}`);
  }
  return answer;
}

/** The whole answer at once. */
export async function askAI(question: Question): Promise<string> {
  const { content } = await (await send(question, false)).json();
  return (content as { type: string; text?: string }[]).map((c) => c.text ?? '').join('');
}

/** The answer a line at a time, as it's written. */
export async function* streamLines(question: Question): AsyncGenerator<string> {
  const { body } = await send(question, true);
  let line = '';
  for await (const event of split(body!.pipeThrough(new TextDecoderStream()))) {
    if (!event.startsWith('data:')) continue;
    const { type, delta, error } = JSON.parse(event.slice(5));
    if (type === 'error') throw new Error(`the model stopped: ${error?.type ?? ''}`);
    if (type !== 'content_block_delta') continue;
    line += delta?.text ?? '';
    const whole = line.split('\n');
    line = whole.pop()!;
    yield* whole;
  }
  if (line) yield line;
}

async function* split(text: ReadableStream<string>): AsyncGenerator<string> {
  let rest = '';
  for await (const chunk of text) {
    const lines = (rest + chunk).split('\n');
    rest = lines.pop()!;
    for (const l of lines) yield l.trim();
  }
  if (rest) yield rest.trim();
}
