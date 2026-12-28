// What somebody reads after subscribing on the web: on the page and in the one email. Plain TypeScript, tested by Jest.
import { escape, SALT_EMAIL } from './notify.ts';

export type Said = 'in' | 'already' | 'trial' | 'self' | 'gone';
const MANAGE = 'cookwithsalt.com/subscriptions';
export const money = (cents: number) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
/** "d•••6@gmail.com": enough to know which address it was, not enough to learn it. */
export function halfHidden(email: string) {
  const at = email.lastIndexOf('@');
  const name = email.slice(0, at);
  return `${name[0] ?? ''}•••${name.length > 2 ? name.at(-1) : ''}${email.slice(at)}`;
}
export const whose = (name: string) => `${name}’${/s$/i.test(name) ? '' : 's'}`;

export type Joined = {
  verdict: Said;
  email: string;
  creator: string;
  /** Their page, "maria". */
  link: string;
  cents: number;
  /** It began with free days, so nothing was charged. */
  free: boolean;
};

/** The heading and what's under it, with `{email}` where the address goes, and where to go next. */
export function joinedWords(j: Omit<Joined, 'email'>): {
  title: string;
  text: string;
  again?: string;
} {
  const name = j.creator || 'this creator';
  const back = j.free ? 'nothing was charged' : 'what you just paid goes back to your card';
  switch (j.verdict) {
    case 'in':
      return {
        title: 'You’re in',
        text: `${whose(name)} recipes are waiting in Salt. Sign in there with {email}, the address you paid with.`,
      };
    case 'already':
      return {
        title: 'You already subscribe',
        text: `{email} subscribes to ${name} already, and that goes on. The second one is ended, and ${back}.`,
      };
    case 'trial':
      return {
        title: 'You had the free trial',
        text: `{email} has had the free days with ${name} before, so this one is ended and nothing was charged. You can subscribe for ${money(j.cents)} a month.`,
        // The page by itself would offer the free days again.
        again: `${j.link}#now`,
      };
    case 'self':
      return {
        title: 'That’s your own page',
        text: `{email} is ${name}. This one is ended, and ${back}.`,
      };
    case 'gone':
      return {
        title: 'That didn’t work out',
        text: `{email} can’t subscribe to ${name}. This one is ended, and ${back}.`,
      };
  }
}

const mailOf = (title: string, lines: string[], button?: { label: string; url: string }) => {
  const p = 'margin:0 0 16px;font-size:16px;line-height:1.5';
  const html = `<!doctype html><html><body style="margin:0;background:#f4ece0;font-family:-apple-system,Helvetica,Arial,sans-serif;color:#231f1c">
<div style="max-width:480px;margin:0 auto;padding:32px 20px">
<h1 style="margin:0 0 20px;font-size:26px;line-height:1.2;font-weight:600">${escape(title)}</h1>
${button ? `<p style="margin:0 0 24px"><a href="${escape(button.url)}" style="display:inline-block;background:#231f1c;color:#fbf6ee;text-decoration:none;font-weight:600;padding:14px 24px;border-radius:999px">${escape(button.label)}</a></p>\n` : ''}${lines.map((line) => `<p style="${p}">${escape(line)}</p>`).join('\n')}
</div></body></html>`;
  const text = `${[...(button ? [`${button.label}: ${button.url}`] : []), ...lines].join('\n\n')}\n`;
  return { html, text };
};

/** The link to somebody's subscriptions. */
export const manageEmail = (url: string) => ({
  subject: 'Your subscriptions on Salt',
  ...mailOf(
    'Your subscriptions',
    [
      'You can cancel there, or change your card. The link works once, for an hour.',
      `You didn’t ask for this? Then somebody typed your address by mistake, and there’s nothing to do. Questions: ${SALT_EMAIL}`,
    ],
    { label: 'Open my subscriptions', url },
  ),
});

/** The same in an email, to the whole address. */
export function joinedEmail(j: Joined) {
  const { title, text, again } = joinedWords(j);
  const subject =
    j.verdict === 'in'
      ? `You subscribe to ${j.creator || 'a creator'} on Salt`
      : `${title}: ${j.creator}`;
  const words = text.replace('{email}', j.email);
  const next = again ? `Subscribe: https://cookwithsalt.com/${again}` : '';
  const price = `${money(j.cents)} every month`;
  const terms =
    j.verdict === 'in'
      ? `${j.free ? `It’s free at first, then ${price}` : `It costs ${price}`}, and it renews by itself until you cancel. Cancel in Salt or at ${MANAGE}.`
      : '';
  const rest = [words, terms, next, `Questions: ${SALT_EMAIL}`].filter(Boolean);
  return { subject, ...mailOf(title, rest) };
}
