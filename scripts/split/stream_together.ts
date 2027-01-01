// When do the pieces of a streamed answer arrive from Together AI? One small question, timed on our server, to tell a slow
// model from a slow way back. Costs a fraction of a cent.
import { timed } from './together.ts';

console.log(
  await timed({
    ...{ model: 'deepseek-ai/DeepSeek-V4.1-Flash-1017', temperature: 0, max_tokens: 900 },
    ...{ stream: true, reasoning: { enabled: false } },
    messages: [
      { role: 'user', content: 'Write 40 numbered lines, each a short step of cooking a risotto.' },
    ],
  }),
);
