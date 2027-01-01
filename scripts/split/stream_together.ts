// When do the lines of a streamed answer arrive from Together AI? One small question through our proxy, to tell
// a slow model from a slow first line. Costs a fraction of a cent.
import './together.ts';

const began = Date.now();
const res = await fetch('https://us-api.together.ai/v1/chat/completions', {
  method: 'POST',
  body: JSON.stringify({
    ...{ model: 'deepseek-ai/DeepSeek-V4.1-Flash-1017', temperature: 0, max_tokens: 900 },
    ...{ stream: true, reasoning: { enabled: false } },
    messages: [
      { role: 'user', content: 'Write 40 numbered lines, each a short step of cooking a risotto.' },
    ],
  }),
});
console.log(
  'status',
  res.status,
  res.headers.get('content-type'),
  'headers at',
  Date.now() - began,
);
let chunks = 0;
for await (const chunk of res.body!) {
  if (++chunks <= 5 || chunks % 50 === 0) console.log(chunks, Date.now() - began, chunk.length);
}
console.log('chunks', chunks, 'done at', Date.now() - began);
