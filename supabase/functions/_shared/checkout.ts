// How Stripe's checkout looks and what a fan sees of it later. Plain TypeScript, tested by Jest.

/** Our colors and name on Stripe's page (docs/settings.md). */
export const LOOK = {
  ...{ background_color: '#F4ECE0', button_color: '#1A1613', border_style: 'rounded' as const },
  ...{ display_name: 'Salt', font_family: 'inter' as const },
  icon: {
    type: 'url' as const,
    url: 'https://cdn.jsdelivr.net/gh/davschen/salt@6512ca6e6a58/assets/images/icon.png',
  },
};

/** Nothing that pays later or takes days: somebody who pays is in. Apple Pay and Google Pay are cards. */
export const WAYS = ['card' as const, 'link' as const];
/** How long a checkout stays open, in seconds. Stripe's shortest is 30 minutes; a little more, for the way there. */
export const OPEN_FOR = 31 * 60;

/**
 * What's on the fan's card statement: "SALT MARIA", 5 to 22 letters, so that nobody disputes a payment they don't
 * recognize. A name without Latin letters: COOKWITHSALT.
 */
export function onStatement(name: string): string {
  const plain = name
    .normalize('NFD')
    .replace(/[^A-Za-z0-9 .-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!/[A-Za-z]/.test(plain)) return 'COOKWITHSALT';
  return `SALT ${plain}`.toUpperCase().slice(0, 22).trim();
}
