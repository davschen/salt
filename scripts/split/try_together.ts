// One small thing asked of Together AI, of each model their US address might have: does it answer, sees pictures, how fast.
import './together.ts';
import { used } from './together.ts';

const out = await new Deno.Command('ffmpeg', {
  args: ['-v', 'error', '-f', 'lavfi', '-i', 'color=c=red:s=64x64', '-frames:v', '1'].concat([
    ...['-f', 'mjpeg', '-'],
  ]),
}).output();
const jpeg = btoa(String.fromCharCode(...out.stdout));
for (const model of ['1017', '1214'].map((v) => `deepseek-ai/DeepSeek-V4.1-Flash-${v}`)) {
  const began = Date.now();
  const res = await fetch('https://us-api.together.ai/v1/chat/completions', {
    method: 'POST',
    body: JSON.stringify({
      ...{ model, temperature: 0, max_tokens: 50, reasoning: { enabled: false } },
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: 'What colour is this? Answer as {"colour": "..."}' },
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${jpeg}` } },
          ],
        },
      ],
    }),
  });
  const text = await res.text();
  console.log(
    model,
    res.status,
    `${Date.now() - began} ms`,
    text.slice(0, 900),
    res.headers.get('x-about-the-key') ?? '',
  );
}
console.log(used);
