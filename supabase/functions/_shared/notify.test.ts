import { webcrypto } from 'node:crypto';

import { batches, readUnsubscribeToken, recipeEmail, recipients, unsubscribeToken } from './notify';

if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });

describe('recipients', () => {
  it('emails every subscriber except those who turned the creator off, once each', () => {
    expect(recipients(['ann', 'bo', 'cy', 'ann'], ['bo'])).toEqual(['ann', 'cy']);
  });
});

it('sends in batches of 100', () => {
  const list = Array.from({ length: 250 }, (_, i) => i);
  expect(batches(list).map((b) => b.length)).toEqual([100, 100, 50]);
});

describe('recipeEmail', () => {
  const email = recipeEmail({
    title: 'Pork <b>belly</b>',
    creator: 'Maria & co',
    cover: 'https://image.example/c.jpg',
    open: 'salt://recipe/r1',
    unsubscribe: 'https://x/unsubscribe?t=abc',
  });

  it('has the title, cover, creator, an Open in salt link and an unsubscribe link', () => {
    expect(email.subject).toBe('Maria & co posted: Pork <b>belly</b>');
    expect(email.html).toContain('Pork &lt;b&gt;belly&lt;/b&gt;');
    expect(email.html).toContain('Maria &amp; co');
    expect(email.html).toContain('src="https://image.example/c.jpg"');
    expect(email.html).toContain('href="salt://recipe/r1"');
    expect(email.html).toContain('Open in salt');
    expect(email.html).toContain('href="https://x/unsubscribe?t=abc"');
    expect(email.text).toContain('Open in salt: salt://recipe/r1');
  });
});

describe('unsubscribe tokens', () => {
  it('round-trip, and refuse a changed person, creator or signature', async () => {
    const token = await unsubscribeToken('s3cret', 'ann', 'maria');
    expect(await readUnsubscribeToken('s3cret', token)).toEqual({
      person: 'ann',
      creator: 'maria',
    });
    const [, , sig] = token.split('.');
    expect(await readUnsubscribeToken('s3cret', `bo.maria.${sig}`)).toBeNull();
    expect(await readUnsubscribeToken('s3cret', `ann.theo.${sig}`)).toBeNull();
    expect(await readUnsubscribeToken('other', token)).toBeNull();
    expect(await readUnsubscribeToken('s3cret', 'junk')).toBeNull();
  });
});
