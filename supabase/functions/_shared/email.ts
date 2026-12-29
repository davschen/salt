// How every email from Salt looks: one frame, one set of measures (prototypes/email). Plain TypeScript, tested by Jest.
// What Supabase itself sends (long codes, for an app from before) is supabase/templates/code.html, and a test holds it to `codeEmail`.

export const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

/** The wordmark over the words, ground and all: Gmail turns our colors round in the dark, but leaves pictures alone. */
export const HEAD_PATH = '/_/mail-1.png';

const FONT = "-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif";
/** For Apple Mail. Gmail makes its own dark version and doesn't read this. */
const DARK =
  '@media (prefers-color-scheme:dark){.page{background:#1a1613!important}.text{color:#f4ece0!important}.muted{color:#cfc6bb!important}.go{background:#e9dfd1!important;color:#2a211b!important}}';

/** The parts, each a line or a block of its own. What comes from people is escaped before it gets here, but for `line` and `small`. */
export const title = (words: string) =>
  `<p class="text" style="margin:0 0 16px;font-size:26px;line-height:32px;font-weight:600;color:#1f1a17">${escape(words)}</p>`;
export const line = (words: string) =>
  `<p class="text" style="margin:0 0 16px;font-size:17px;line-height:24px;color:#1f1a17">${escape(words)}</p>`;
/** HTML inside, for a link. Last, so nothing under it. */
export const small = (html: string) =>
  `<p class="muted" style="margin:0;font-size:15px;line-height:22px;color:#5a524c">${html}</p>`;
export const link = (words: string, url: string) =>
  `<a class="muted" href="${escape(url)}" style="color:#5a524c">${escape(words)}</a>`;
export const button = (words: string, url: string) =>
  `<p style="margin:0 0 24px"><a class="go" href="${escape(url)}" style="display:inline-block;background:#1a1613;color:#f4ece0;text-decoration:none;font-size:17px;line-height:24px;font-weight:500;padding:16px 28px;border-radius:999px">${escape(words)}</a></p>`;

/**
 * 5% on both sides, as in the picture, so the words start under the s at any width. Up and down 32 and 40; at most 480 wide.
 */
export const frame = (name: string, parts: string[]) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="format-detection" content="telephone=no">
<title>${escape(name)}</title>
<style>${DARK}</style>
</head>
<body class="page" style="margin:0;padding:0;background:#f4ece0">
<table role="presentation" class="page" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4ece0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;font-family:${FONT}">
<tr><td style="background:#1a1613;font-size:0;line-height:0"><img src="https://cookwithsalt.com${HEAD_PATH}" alt="Salt" width="100%" style="display:block;width:100%;height:auto;border:0"></td></tr>
<tr><td align="left" style="padding:32px 5% 40px">
${parts.join('\n')}
</td></tr>
</table>
</td></tr></table>
</body>
</html>
`;

export const CODE_SUBJECT = (code: string) => `Salt verification code: ${code}`;
/**
 * The sign-in code. Gmail offers to copy it when it finds one: "verification code" right before it, the code alone on its
 * line. The planner is trying whether the 15 is in its way (2026-12-29). 12 over and 14 under the code look the same, because the lines differ in height.
 */
export const codeEmail = (code: string) =>
  frame('Salt verification code', [
    '<p class="text" style="margin:0 0 12px;font-size:17px;line-height:24px;color:#1f1a17">Your verification code:</p>',
    `<p class="text" style="margin:0 0 14px;font-size:44px;line-height:52px;letter-spacing:1px;font-weight:600;-webkit-user-select:all;user-select:all;color:#1f1a17">${code}</p>`,
    small(
      'Enter it in the app. It expires in 15 minutes.<br>If you didn’t ask for it, ignore this email.',
    ),
  ]);
