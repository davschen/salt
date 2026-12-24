/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { useDraft } from './draft-store';
import { ThumbnailScreen } from './thumbnail-screen';

const press = (role: 'button' | 'radio' | 'switch', name: string | RegExp) =>
  fireEvent.press(screen.getByRole(role, { name }));
const draft = () => useDraft.getState();
const open = async (is: Partial<ReturnType<typeof draft>>) => {
  draft().reset();
  draft().start({ duration: 200 });
  useDraft.setState({ auto: 'done', ...is });
  await renderRoutes({ index: ThumbnailScreen });
};

beforeEach(resetMe);

it('starts on Salt’s best pick, and takes another', async () => {
  await open({ coverAt: 120, coverPicks: [120, 80, 40, 10] });
  expectAccessiblePressables();
  expect(screen.getByRole('radio', { name: 'Suggestion 1, at 2:00' })).toBeChecked();
  await press('radio', 'Suggestion 3, at 0:40');
  // Nothing changes before you say so.
  expect(draft().coverAt).toBe(120);
  await press('button', 'Use this one');
  expect(draft()).toMatchObject({ coverAt: 40, coverChosen: true, coverMine: false });
});

it('goes to the strip from where you were, and back to the pick you had', async () => {
  await open({ coverAt: 120, coverPicks: [120, 80] });
  await press('radio', 'Suggestion 2, at 1:20');
  await fireEvent(screen.getByRole('switch'), 'valueChange', false);
  const moment = screen.getByLabelText('Moment');
  expect(moment.props.accessibilityValue).toEqual({ text: '1:20' });
  await fireEvent(moment, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
  await fireEvent(moment, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
  expect(screen.getByLabelText('The thumbnail, at 1:21')).toBeTruthy();
  await fireEvent(screen.getByRole('switch'), 'valueChange', true);
  expect(screen.getByLabelText('The thumbnail, at 1:20')).toBeTruthy();
  await fireEvent(screen.getByRole('switch'), 'valueChange', false);
  await press('button', 'Use this one');
  expect(draft()).toMatchObject({ coverAt: 80, coverMine: true });
});

it('opens on your own moment again', async () => {
  await open({ coverAt: 33.4, coverMine: true, coverChosen: true, coverPicks: [120] });
  expect(screen.getByRole('switch')).not.toBeChecked();
  expect(screen.getByLabelText('The thumbnail, at 0:33')).toBeTruthy();
});

it('has only the strip without picks, and waits for them while Salt is looking', async () => {
  await open({ coverPicks: [] });
  expect(screen.queryByRole('switch')).toBeNull();
  expect(screen.getByLabelText('Moment')).toBeTruthy();
  await act(() => useDraft.setState({ coverPicks: undefined, auto: 'working' }));
  expect(screen.getByRole('switch')).toBeChecked();
  expect(screen.getByRole('button', { name: 'Use this one' })).toBeDisabled();
});
