# Daily limits

What one account can have salt pay for in a day (UTC). The numbers are rows in `private.limits`;
the server functions count with `tooMuch` (`supabase/functions/_shared/limits.ts`).

| What | A day | Enough for | Most it could cost salt |
| --- | --- | --- | --- |
| `upload`: a video sent to Mux | 60 | 20 videos, and drafts opened again (each uploads its video again) | nothing on the free plan (10 videos) |
| `hear`: a video's sound written out | 20 | 20 videos | $0.70 (10 minutes each at $0.21 an hour) |
| `look`: 15 seconds of pictures described | 200 | 20 videos of 2½ minutes | $2 |
| `split`: a video split into steps | 35 | 20 videos, some again | $0.70 |
| `recipe`: a pasted recipe read | 35 | | $0.35 |
| `rework`: a merge, a split, ingredients placed | 100 | 5 a video | $0.50 |
| `cover`: the best shot picked, two questions a video | 80 | 40 videos | $0.40 |
| `photo`: a photo of what you made | 20 | | next to nothing |
| `cook`: a recipe marked as cooked | 50 | | nothing |
| `timing`: timers read | 150 | 7 a video | $2 |

The owner chose 20 videos a day (2026-12-23; it was 60). So someone doing their worst, all day, costs salt about
**$6 a day**. A normal one-minute video costs
about 2 to 3 cents. The AI's part is an estimate from its price ($0.30 and $1.20 a million tokens in and
out, read 2026-12-22) and the most each request can hold; sound is AssemblyAI's $0.21 an hour (November
2026). There's no limit yet over all accounts together: set a monthly cap at DeepSeek and AssemblyAI too.

Someone who reaches a limit reads one sentence, keeps their draft, and can write the steps themselves.
Look for `limits:` in the function logs.

A video can be 10 minutes at most (the owner, 2026-12-23), 10:05 to be kind: `supabase/functions/_shared/longest.ts`. The longest
one costs up to about 45 cents, nearly all of it for looking at its pictures, and five of those use up a day's `look`.
