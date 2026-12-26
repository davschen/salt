// Which copy of Salt this is, and whether Stripe's key belongs to it. Plain TypeScript, tested by Jest.

export type Copy = 'test' | 'real' | null;
export const copyOf = (said: string | undefined): Copy =>
  said === 'test' || said === 'real' ? said : null;

/** What's wrong with this key on this copy, in words; null when it's right. Never says the key. */
export function keyProblem(copy: Copy, key: string): string | null {
  if (!copy) return 'SALT_COPY has to be test or real';
  if (!key) return 'STRIPE_SECRET_KEY is missing';
  const kind = /^(?:sk|rk)_(test|live)_/.exec(key)?.[1];
  if (!kind) return "STRIPE_SECRET_KEY isn't a secret key";
  if ((kind === 'live') !== (copy === 'real'))
    return `STRIPE_SECRET_KEY is a ${kind} key, and this is the ${copy} copy`;
  return null;
}
