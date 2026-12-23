// The one place that knows who writes out speech for salt, and how to ask them. To move to another
// service, change this file only: sound goes in, words with their times come out.
import type { Word } from './split-video.ts';

const PROVIDER = {
  url: 'https://sync.assemblyai.com/v1/transcribe',
  key: 'ASSEMBLYAI_API_KEY',
  model: 'universal-3-6-pro',
};

/** The most it takes in one go. */
export const MAX_SECONDS = 20 * 60;

export const canHear = () => Boolean(Deno.env.get(PROVIDER.key));

/** Every word said in an .aac file. The answer comes in the reply: nothing is left there to fetch. */
export async function writeOut(aac: Blob): Promise<Word[]> {
  const ask = async () => {
    const form = new FormData();
    form.append(
      'config',
      new Blob([JSON.stringify({ timestamps: true })], { type: 'application/json' }),
    );
    form.append('audio', aac, 'sound.aac');
    return await fetch(PROVIDER.url, {
      method: 'POST',
      headers: {
        authorization: Deno.env.get(PROVIDER.key)!,
        'x-aai-model': PROVIDER.model,
      },
      body: form,
      signal: AbortSignal.timeout(35_000),
    });
  };
  let answer = await ask();
  // Busy, or just waking up.
  if (answer.status === 429 || answer.status === 503) {
    await new Promise((next) => setTimeout(next, 1000));
    answer = await ask();
  }
  if (!answer.ok) {
    // Its error says what's wrong with the file or the key, never what was said.
    const { title, detail } = await answer.json().catch(() => ({}));
    throw new Error(`the transcriber answered ${answer.status} ${title ?? ''} ${detail ?? ''}`);
  }
  const { words } = (await answer.json()) as {
    words?: { text: string; start?: number; end?: number }[];
  };
  return (words ?? []).flatMap(({ text, start, end }) =>
    start === undefined || end === undefined
      ? []
      : [{ text, start: start / 1000, end: end / 1000 }],
  );
}
