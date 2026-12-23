import { newStep } from '@/lib/steps';

import * as tightening from '../../../supabase/functions/_shared/tighten';
import { useDraft } from './draft-store';
import { exactCuts } from './exact-cuts';
import * as reading from './read-frames';

const starts = () => useDraft.getState().steps.map((s) => s.start);

beforeEach(() => {
  jest
    .spyOn(reading, 'withPictures')
    .mockImplementation(async (_u, _w, work) => work(async () => []));
  useDraft.getState().start({ uri: 'file:///a.mp4', duration: 60, hue: 0 });
  useDraft.setState({ steps: [0, 10, 20, 30, 40].map((at) => newStep(at)) });
});
afterEach(() => {
  jest.restoreAllMocks();
  useDraft.getState().reset();
});

it('moves starts to the exact moment, except those you changed or watched meanwhile', async () => {
  jest.spyOn(tightening, 'tighten').mockImplementation(async () => {
    const { steps, describe } = useDraft.getState();
    describe(steps[2].id, 'Mine.');
    useDraft.setState({ opened: [steps[3].id] });
    return [0, 9.62, 19.5, 29.5, 40.3];
  });
  await exactCuts('file:///a.mp4', [], [], []);
  expect(starts()).toEqual([0, 9.62, 20, 30, 40.3]);
});

it('moves nothing once you’ve previewed, or closed it', async () => {
  const tighten = jest.spyOn(tightening, 'tighten').mockResolvedValue([0, 9.5, 19.5, 29.5, 39.5]);
  useDraft.setState({ opened: 'all' });
  await exactCuts('file:///a.mp4', [], [], []);
  expect(starts()).toEqual([0, 10, 20, 30, 40]);
  tighten.mockImplementation(async () => {
    useDraft.getState().reset();
    return [0, 9.5, 19.5, 29.5, 39.5];
  });
  await exactCuts('file:///a.mp4', [], [], []);
  expect(starts()).toEqual([]);
});

it('leaves them all when the pictures can’t be read', async () => {
  jest.spyOn(reading, 'withPictures').mockRejectedValue(new Error('no'));
  await exactCuts('file:///a.mp4', [], [], []);
  expect(starts()).toEqual([0, 10, 20, 30, 40]);
});
