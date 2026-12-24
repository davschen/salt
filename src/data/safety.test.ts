/// <reference types="jest" />
import { useMe } from './me';
import * as sample from './recipes';
import { ME, SAMPLE_COMMENTS, SAMPLE_RECIPES } from './sample';

const now = async <T>(work: Promise<T>) => {
  const done = work.catch((e: Error) => e as never);
  await jest.advanceTimersByTimeAsync(500);
  return done;
};
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const theirs = SAMPLE_RECIPES.find((r) => r.creator.id !== ME.id)!;
const everywhere = async () => {
  const feed = await now(sample.getFeed());
  const found = await now(sample.search(theirs.title));
  const posted = await now(sample.getCreatorRecipes(theirs.creator.id));
  return [...feed.picks, ...feed.latest, ...found.recipes, ...posted.recipes].some(
    (r) => r.id === theirs.id,
  );
};

describe('reporting and blocking, in the sample', () => {
  it('hides someone you blocked everywhere, ends what you paid them, and brings them back', async () => {
    const { id, name } = theirs.creator;
    useMe.setState({ subscriptions: [id], following: [id] });
    await useMe.getState().block({ id, name });
    expect(useMe.getState()).toMatchObject({
      ...{ blocked: [{ id, name }], subscriptions: [], following: [] },
    });
    expect(await everywhere()).toBe(false);
    expect(await now(sample.getCreator(id))).toBeInstanceOf(Error);
    await useMe.getState().unblock(id);
    expect(await everywhere()).toBe(true);
    expect(useMe.getState().subscriptions).toEqual([]);
  });

  it('gathers reports by what they’re about, takes it down and undoes it', async () => {
    const about = { kind: 'recipe' as const, id: theirs.id };
    await now(sample.sendReport({ ...about, reason: 'It’s spam', note: 'Look' }));
    const [first] = await now(sample.getReports());
    expect(first).toMatchObject({ ...about, title: theirs.title, recipeId: theirs.id });
    expect(first.reports[0]).toMatchObject({ reason: 'It’s spam', note: 'Look' });
    await now(sample.settleReport({ ...about, action: 'takeDown' }));
    expect((await now(sample.getReports())).some((r) => r.id === theirs.id)).toBe(false);
    expect(await everywhere()).toBe(false);
    await now(sample.settleReport({ ...about, action: 'undo' }));
    expect((await now(sample.getReports()))[0].id).toBe(theirs.id);
    expect(await everywhere()).toBe(true);
  });

  it('lists what was taken down, and brings it back without opening its reports', async () => {
    const about = { kind: 'recipe' as const, id: theirs.id };
    await now(sample.sendReport({ ...about, reason: 'It’s spam', note: '' }));
    await now(sample.settleReport({ ...about, action: 'takeDown' }));
    expect(await now(sample.getTakenDown())).toMatchObject([{ ...about, title: theirs.title }]);
    await now(sample.settleReport({ ...about, action: 'restore' }));
    expect(await now(sample.getTakenDown())).toEqual([]);
    expect(await everywhere()).toBe(true);
    expect((await now(sample.getReports())).some((r) => r.id === theirs.id)).toBe(false);
  });

  it('takes a comment down', async () => {
    const [on, list] = Object.entries(SAMPLE_COMMENTS).find(([, l]) =>
      l.some((c) => c.userId !== ME.id),
    )!;
    const { id } = list.find((c) => c.userId !== ME.id)!;
    const there = async () => (await now(sample.getComments(on))).some((c) => c.id === id);
    await now(sample.settleReport({ kind: 'comment', id, action: 'takeDown' }));
    expect(await there()).toBe(false);
    await now(sample.settleReport({ kind: 'comment', id, action: 'undo' }));
    expect(await there()).toBe(true);
  });
});

describe('news, in the sample', () => {
  it('leaves out a kind or a person you turned off, and forgets the dot once seen', async () => {
    const kinds = async () => (await now(sample.getNews())).news.map((n) => n.kind);
    expect(await kinds()).toEqual(['recipe', 'reply', 'subscriber', 'payout']);
    const [first] = (await now(sample.getNews())).news;
    await useMe.getState().setNews('payout', false);
    await useMe.getState().setQuiet(first.person!.id, true);
    expect(await kinds()).toEqual(['reply', 'subscriber']);
    expect(await now(sample.hasNews())).toBe(true);
    await now(sample.markNewsSeen());
    expect(await now(sample.hasNews())).toBe(false);
  });

  it('keeps replies one level deep', async () => {
    const [recipeId, [first]] = Object.entries(SAMPLE_COMMENTS).find(([, l]) => l.length)!;
    const reply = (replyTo: string) =>
      now(sample.addComment({ recipeId, name: 'You', text: 'Hi', replyTo }));
    await reply(first.id);
    await reply(SAMPLE_COMMENTS[recipeId].at(-1)!.id);
    expect(SAMPLE_COMMENTS[recipeId].slice(-2).map((c) => c.replyTo)).toEqual([first.id, first.id]);
  });
});

it('keeps a creator’s answer on a paid recipe for who subscribes', async () => {
  useMe.setState({ subscriptions: [] });
  expect(await now(sample.getComments('r-cake'))).toMatchObject([
    { step: 1, text: expect.stringContaining('?') },
    { step: 1, text: '', locked: true },
  ]);
  useMe.setState({ subscriptions: ['c-ana'] });
  expect((await now(sample.getComments('r-cake')))[1]).toMatchObject({
    text: expect.stringMatching(/hand/),
  });
});
