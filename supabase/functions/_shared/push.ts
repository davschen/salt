// What a phone says about news. Pure, so it's tested with the app (src/data/push.test.ts).

/** News waiting to be sent, as `claim_news` gives it. */
export type Waiting = {
  person: string;
  kind: 'recipe' | 'reply' | 'comment' | 'subscriber' | 'payout' | 'payoutNeeds';
  name: string | null;
  title: string | null;
  recipeId: string | null;
  commentId: string | null;
  /** Null for a creator's answer that's for subscribers. */
  text: string | null;
  /** The number of the step a comment is on. */
  step: number | null;
  /** In dollars. */
  amount: number | null;
  tokens: string[] | null;
};
export type Message = {
  to: string;
  title: string;
  body: string;
  sound: 'default';
  data: { kind: Waiting['kind']; recipeId?: string; commentId?: string };
};

const short = (s: string) => (s.length > 140 ? `${s.slice(0, 139)}…` : s);
const listed = (names: string[]) => {
  const some = names.slice(0, 3);
  const more = names.length - some.length;
  const all = more ? [...some, `${more} more`] : some;
  return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0];
};
/** "Ana asked about step 3", or wrote. */
const asks = (text: string | null | undefined) => Boolean(text?.includes('?'));
const dollars = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

function words(n: Waiting, names: string[]): [title: string, body: string] {
  switch (n.kind) {
    case 'recipe':
      return [n.name ?? 'salt', `New recipe: ${n.title}`];
    case 'reply':
      return n.text === null
        ? [`${n.name} answered you`, `Subscribe to read it: ${n.title}`]
        : [`${n.name} replied to you`, short(n.text)];
    case 'comment': {
      const about = n.step ? `step ${n.step}` : 'your recipe';
      return [`${n.name} ${asks(n.text) ? 'asked' : 'wrote'} about ${about}`, short(n.text ?? '')];
    }
    case 'subscriber':
      return names.length > 1
        ? [`${names.length} new subscribers`, listed(names)]
        : ['New subscriber', `${n.name} subscribed to you`];
    case 'payout':
      return [`${dollars(n.amount ?? 0)} is on its way to your bank`, 'It usually takes 2 days.'];
    case 'payoutNeeds':
      return [
        'Stripe needs a bit more from you',
        'Add it in Earnings to keep your payouts coming.',
      ];
  }
}

/** One message for each phone; someone's new subscribers come as one. */
export function messages(waiting: Waiting[]): Message[] {
  const fans = new Map<string, string[]>();
  for (const n of waiting)
    if (n.kind === 'subscriber')
      fans.set(n.person, [...(fans.get(n.person) ?? []), n.name ?? 'Someone']);
  const told = new Set<string>();
  return waiting.flatMap((n) => {
    if (n.kind === 'subscriber') {
      if (told.has(n.person)) return [];
      told.add(n.person);
    }
    const [title, body] = words(n, fans.get(n.person) ?? []);
    const data = {
      kind: n.kind,
      ...(n.recipeId && { recipeId: n.recipeId }),
      ...(n.commentId && { commentId: n.commentId }),
    };
    return (n.tokens ?? []).map((to) => ({ to, title, body, sound: 'default' as const, data }));
  });
}
