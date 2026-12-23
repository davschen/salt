# Daily limits

What one account can have salt pay for in a day (UTC). The numbers are rows in `private.limits`;
the server functions count with `tooMuch` (`supabase/functions/_shared/limits.ts`).

| What | A day | Enough for | Most it could cost salt |
| --- | --- | --- | --- |
| `upload`: a video sent to Mux | 60 | 60 videos | nothing on the free plan (10 videos) |
| `hear`: a video's sound written out | 60 | 60 videos | $4.20 (20 minutes each at $0.21 an hour) |
| `look`: 15 seconds of pictures described | 600 | 60 videos of 2½ minutes | $6 |
| `split`: a video split into steps | 100 | 60 videos, some again | $2 |
| `recipe`: a pasted recipe read | 100 | | $1 |
| `rework`: a merge, a split, ingredients placed | 300 | 5 a video | $1.50 |
| `timing`: timers read | 300 | 5 a video | $4 |

So someone doing their worst, all day, costs salt about **$19 a day**. A normal one-minute video costs
about 2 to 3 cents. The AI's part is an estimate from its price ($0.30 and $1.20 a million tokens in and
out, read 2026-12-22) and the most each request can hold; sound is AssemblyAI's $0.21 an hour (November
2026). There's no limit yet over all accounts together: set a monthly cap at DeepSeek and AssemblyAI too.

Someone who reaches a limit reads one sentence, keeps their draft, and can write the steps themselves.
Look for `limits:` in the function logs.
