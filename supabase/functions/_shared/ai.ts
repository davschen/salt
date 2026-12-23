// The one place that knows which AI model salt uses and how to talk to it. Functions give it
// words and pictures and get text back; prompts and the checks on answers live with each function
// and don't depend on the provider. To move to another model, change this file only.

const PROVIDER = {
  url: 'https://api.deepseek.com/chat/completions',
  key: 'DEEPSEEK_API_KEY',
  model: 'deepseek-flash',
};

/** Something to show the model: words, or a JPEG as base64. */
export type Part = string | { jpeg: string };

export type Question = {
  /** What it's for and how to answer. Never holds anything a person wrote. */
  system: string;
  parts: Part[];
  maxTokens: number;
  /** Milliseconds, for the whole answer. */
  timeout: number;
  /** The answer is one JSON object. */
  json?: boolean;
};

export const hasAI = () => Boolean(Deno.env.get(PROVIDER.key));

async function send({ system, parts, maxTokens, timeout, json }: Question, stream: boolean) {
  const answer = await fetch(PROVIDER.url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${Deno.env.get(PROVIDER.key)}`,
    },
    signal: AbortSignal.timeout(timeout),
    body: JSON.stringify({
      model: PROVIDER.model,
      thinking: { type: 'disabled' },
      temperature: 0,
      max_tokens: maxTokens,
      stream,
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
    }),
  });
  // Its error can repeat what was sent: only the number is safe to log.
  if (!answer.ok) throw new Error(`the model answered ${answer.status}`);
  return answer;
}

/** The whole answer at once. */
export async function askAI(question: Question): Promise<string> {
  const said = await (await send(question, false)).json();
  return String(said.choices?.[0]?.message?.content ?? '');
}

/** The answer a line at a time, as it's written. */
export async function* streamLines(question: Question): AsyncGenerator<string> {
  const { body } = await send(question, true);
  let line = '';
  for await (const event of split(body!.pipeThrough(new TextDecoderStream()))) {
    const data = event.replace(/^data:\s*/, '');
    if (!event.startsWith('data:') || data === '[DONE]') continue;
    line += JSON.parse(data).choices?.[0]?.delta?.content ?? '';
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
