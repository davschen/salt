// The one place that knows which AI model salt uses and how to talk to it. Functions give it
// words and pictures and get text back; prompts and the checks on answers live with each function
// and don't depend on the provider. To move to another model, change this file only.
import type { Question } from './ask.ts';

export type { Question };

/* eslint-disable @typescript-eslint/no-explicit-any -- answers as each provider shapes them */
type Provider = {
  url: string;
  key: string;
  headers: (key: string) => Record<string, string>;
  body: (question: Question, stream: boolean) => unknown;
  /** The words in a whole answer, and in one event of a streamed one. */
  whole: (answer: any) => string;
  part: (event: any) => string;
};

/** The newest their pages say runs at the US address (2026-12-26). 1214 is there too, but not said to be in the US. */
const TOGETHER_MODEL = Deno.env.get('TOGETHER_MODEL') ?? 'deepseek-ai/DeepSeek-V4.1-Flash-1017';

/** What DeepSeek's model is asked, whoever runs it. */
const forDeepSeek = (
  { system, parts, maxTokens, json }: Question,
  model: string,
  stream: boolean,
) => ({
  ...{ model, temperature: 0, max_tokens: maxTokens, stream },
  ...(json && { response_format: { type: 'json_object' } }),
  messages: [
    { role: 'system', content: system },
    {
      role: 'user',
      content: parts.map((p) =>
        typeof p === 'string'
          ? { type: 'text', text: p }
          : { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${p.jpeg}` } },
      ),
    },
  ],
});

const PROVIDERS: Record<string, Provider> = {
  deepseek: {
    url: 'https://api.deepseek.com/chat/completions',
    key: 'DEEPSEEK_API_KEY',
    headers: (key) => ({ authorization: `Bearer ${key}` }),
    body: (question, stream) => ({
      ...forDeepSeek(question, 'deepseek-flash', stream),
      thinking: { type: question.think ? 'enabled' : 'disabled' },
    }),
    whole: (answer) => answer.choices?.[0]?.message?.content ?? '',
    part: (event) => event.choices?.[0]?.delta?.content ?? '',
  },
  // The same model at a company in the US, only ever at its US address: what's sent stays there, and none of it is kept
  // (their "zero data retention", on by default; look at the account's setting when the key is made).
  together: {
    url: 'https://us-api.together.ai/v1/chat/completions',
    key: 'TOGETHER_API_KEY',
    headers: (key) => ({ authorization: `Bearer ${key}` }),
    body: (question, stream) => ({
      ...forDeepSeek(question, TOGETHER_MODEL, stream),
      reasoning: { enabled: Boolean(question.think) },
    }),
    whole: (answer) => answer.choices?.[0]?.message?.content ?? '',
    part: (event) => event.choices?.[0]?.delta?.content ?? '',
  },
  haiku: {
    url: 'https://api.anthropic.com/v1/messages',
    key: 'ANTHROPIC_API_KEY',
    headers: (key) => ({ 'x-api-key': key, 'anthropic-version': '2023-06-01' }),
    body: ({ system, parts, maxTokens, think }, stream) => ({
      ...{ model: 'claude-haiku-5-5', max_tokens: maxTokens, stream, system },
      thinking: { type: think ? 'adaptive' : 'disabled' },
      ...(think && { output_config: { effort: 'low' } }),
      messages: [
        {
          role: 'user',
          content: parts.map((p) =>
            typeof p === 'string'
              ? { type: 'text', text: p }
              : {
                  type: 'image',
                  source: { type: 'base64', media_type: 'image/jpeg', data: p.jpeg },
                },
          ),
        },
      ],
    }),
    whole: ({ content }) => content.map((c: { text?: string }) => c.text ?? '').join(''),
    part: (event) => event.delta?.text ?? '',
  },
};
/** Which one salt uses. How each scores: docs/split-video-results.md. */
const PROVIDER = PROVIDERS[Deno.env.get('AI_PROVIDER') ?? 'deepseek'];

export const hasAI = () => Boolean(Deno.env.get(PROVIDER.key));

async function send(question: Question, stream: boolean): Promise<Response> {
  const ask = () =>
    fetch(PROVIDER.url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...PROVIDER.headers(Deno.env.get(PROVIDER.key)!),
      },
      signal: AbortSignal.timeout(question.timeout),
      body: JSON.stringify(PROVIDER.body(question, stream)),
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
  return PROVIDER.whole(await (await send(question, false)).json());
}

/** The answer a line at a time, as it's written. */
export async function* streamLines(question: Question): AsyncGenerator<string> {
  const { body } = await send(question, true);
  let line = '';
  for await (const event of split(body!.pipeThrough(new TextDecoderStream()))) {
    const data = event.replace(/^data:\s*/, '');
    if (!event.startsWith('data:') || data === '[DONE]') continue;
    const said = JSON.parse(data);
    if (said.error) throw new Error(`the model stopped: ${said.error.type ?? ''}`);
    line += PROVIDER.part(said);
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
