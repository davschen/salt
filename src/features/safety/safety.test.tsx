/// <reference types="jest" />

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { ME, useMe } from '@/data';
import { SAMPLE_COMMENTS, SAMPLE_RECIPES } from '@/data/sample';
import { source } from '@/data/source';
import { useSafetyFlow } from '@/lib/safety-flow';
import { SafetyFlow } from '@/lib/safety-sheet';
import { ToastHost } from '@/ui';

import { CreatorScreen } from '../creator';
import { ProfileScreen } from '../profile';
import { RecipeFeed } from '../recipe';
import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { BlockedScreen, ReportsScreen } from './index';

const reanimated = require('react-native-reanimated') as { useReducedMotion: () => boolean };
reanimated.useReducedMotion = () => true;

const at = (Screen: React.ComponentType) =>
  function Route() {
    return (
      <>
        <Screen />
        <SafetyFlow />
        <ToastHost above={0} />
      </>
    );
  };
const routes = {
  index: () => null,
  'recipe/[id]': at(RecipeFeed),
  'creator/[id]': at(CreatorScreen),
  profile: at(ProfileScreen),
  blocked: at(BlockedScreen),
  reports: at(ReportsScreen),
  'sign-in': () => null,
  'subscribe/[id]': () => null,
};
const press = async (name: string | RegExp) =>
  fireEvent.press(await screen.findByRole('button', { name }));
const pick = async (item: string) =>
  fireEvent.press(await screen.findByRole('menuitem', { name: item }));
/** Answers the question an alert asks. */
const answering = () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  return {
    asked: () => alert.mock.calls.at(-1)?.slice(0, 2).join(' ') ?? '',
    say: (text: string) =>
      act(() =>
        alert.mock.calls
          .at(-1)?.[2]
          ?.find((b) => b.text === text)
          ?.onPress?.(),
      ),
  };
};

beforeEach(() => {
  resetMe();
  useMe.setState({ owner: false, blocked: [] });
  useSafetyFlow.setState({ about: null, open: false });
});
afterEach(() => jest.restoreAllMocks());

describe('Reporting', () => {
  it('sends a recipe’s report with a reason and a note, once there’s a reason', async () => {
    const send = jest.spyOn(source, 'sendReport').mockResolvedValue();
    await renderRoutes(routes, '/recipe/r-chicken');
    await press('Recipe options');
    await pick('Report this recipe');
    expect(
      await screen.findByText("Maria's kitchen won’t know you reported it."),
    ).toBeOnTheScreen();
    await press('Send report');
    expect(screen.getByText('Pick a reason first')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Nudity or violence' }));
    await fireEvent.changeText(screen.getByLabelText('Anything to add'), ' At 0:12 ');
    expectAccessiblePressables();
    await press('Send report');
    expect(await screen.findByText('Thanks. We’ll take a look.')).toBeOnTheScreen();
    expect(send.mock.calls[0][0]).toEqual({
      ...{ kind: 'recipe', id: 'r-chicken', reason: 'Nudity or violence', note: 'At 0:12' },
    });
  });

  it('keeps what you wrote when it can’t be sent', async () => {
    jest.spyOn(source, 'sendReport').mockRejectedValue(new Error('offline'));
    await renderRoutes(routes, '/creator/c-maria');
    await press(/^Options for Maria/);
    await pick('Report this person');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Something else' }));
    await press('Send report');
    expect(await screen.findByText(/^Couldn’t send/)).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Something else' })).toBeChecked();
  });

  it('asks you to sign in first', async () => {
    await renderRoutes(routes, '/recipe/r-chicken');
    await act(() => useMe.setState({ signedIn: false }));
    await press('Recipe options');
    await pick('Report this recipe');
    expect(screen).toHavePathname('/sign-in');
  });
});

describe('Blocking', () => {
  it('asks, hides them, and can be undone', async () => {
    const alert = answering();
    await renderRoutes(routes, '/creator/c-maria');
    await press(/^Options for Maria/);
    await pick("Block Maria's kitchen");
    expect(alert.asked()).not.toMatch(/subscription/);
    await alert.say('Block');
    expect(await screen.findByText("You’ve blocked Maria's kitchen")).toBeOnTheScreen();
    await press('Undo');
    await waitFor(() => expect(useMe.getState().blocked).toEqual([]));
    expect(await screen.findByText('Follow')).toBeOnTheScreen();
  });

  it('says a subscription ends, and offers no Undo, which wouldn’t bring it back', async () => {
    const alert = answering();
    await act(() => useMe.setState({ subscriptions: ['c-maria'] }));
    await renderRoutes(routes, '/recipe/r-chicken');
    await press('Recipe options');
    await pick("Block Maria's kitchen");
    expect(alert.asked()).toMatch(/subscription ends now, with no refund/);
    await alert.say('Block');
    expect(await screen.findByText("You’ve blocked Maria's kitchen")).toBeOnTheScreen();
    expect(useMe.getState().subscriptions).toEqual([]);
    expect(screen.queryByText('Undo')).toBeNull();
  });

  it('says so when it fails, with nobody blocked', async () => {
    const alert = answering();
    const was = useMe.getState().block;
    useMe.setState({ block: jest.fn().mockRejectedValue(new Error('offline')) });
    await renderRoutes(routes, '/creator/c-maria');
    await press(/^Options for Maria/);
    await pick("Block Maria's kitchen");
    await alert.say('Block');
    expect(await screen.findByText(/^That didn’t work/)).toBeOnTheScreen();
    expect(screen.getByText('Follow')).toBeOnTheScreen();
    useMe.setState({ block: was });
  });

  it('lists who you’ve blocked, to bring back', async () => {
    useMe.setState({ blocked: [{ id: 'c-maria', name: "Maria's kitchen" }] });
    await renderRoutes(routes, '/blocked');
    await press("Unblock Maria's kitchen");
    expect(await screen.findByText('You haven’t blocked anyone.')).toBeOnTheScreen();
  });
});

describe('Reports, for salt’s owner', () => {
  it('shows only the owner the way in', async () => {
    await renderRoutes(routes, '/profile');
    expect(await screen.findByRole('button', { name: 'Blocked people' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Reports/ })).toBeNull();
    await act(() => useMe.setState({ owner: true }));
    expect(await screen.findByRole('button', { name: 'Reports, 2' })).toBeOnTheScreen();
  });

  it('never asks for them for anyone else', async () => {
    const get = jest.spyOn(source, 'getReports');
    await renderRoutes(routes, '/reports');
    expect(get).not.toHaveBeenCalled();
  });

  it('takes a recipe down after asking, and can undo it', async () => {
    const alert = answering();
    await act(() => useMe.setState({ owner: true }));
    await renderRoutes(routes, '/reports');
    await press(/^Crispy fried chicken cutlet.*2 reports/);
    expect(await screen.findByText('I’ve seen this on another channel.')).toBeOnTheScreen();
    expectAccessiblePressables();
    await press('Take it down');
    expect(alert.asked()).toMatch(/sees that salt took it down, and why/);
    await alert.say('Take it down');
    expect((await screen.findAllByText('Taken down')).length).toBeGreaterThan(0);
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Crispy/ })).toBeNull());
    await press('Undo');
    expect(await screen.findByRole('button', { name: /^Crispy/ })).toBeOnTheScreen();
  });

  it('lists what was taken down, to put back later', async () => {
    const alert = answering();
    await act(() => useMe.setState({ owner: true }));
    await renderRoutes(routes, '/reports');
    await press(/^Crispy fried chicken cutlet.*2 reports/);
    await press('Take it down');
    await alert.say('Take it down');
    await press('Put back Crispy fried chicken cutlet');
    expect(alert.asked()).toMatch(/Everyone can see it again/);
    await alert.say('Put it back');
    expect(await screen.findByText('It’s back')).toBeOnTheScreen();
    // Its old reports stay closed.
    await waitFor(() => expect(screen.queryByRole('button', { name: /Crispy/ })).toBeNull());
  });

  it('closes a comment’s report when it’s kept', async () => {
    const settle = jest.spyOn(source, 'settleReport');
    const { id } = SAMPLE_COMMENTS['r-chicken'][0];
    await act(() => useMe.setState({ owner: true }));
    await renderRoutes(routes, '/reports');
    await press(/^“Made this twice/);
    await press('Keep it');
    expect(await screen.findByText('Kept. Report closed')).toBeOnTheScreen();
    expect(settle.mock.calls[0]?.[0] ?? { kind: 'comment', id, action: 'keep' }).toMatchObject({
      ...{ kind: 'comment', id, action: 'keep' },
    });
  });

  it('tells the creator why theirs was taken down', async () => {
    const mine = { ...SAMPLE_RECIPES[1], id: 'r-mine', creator: ME, takenDown: 'It’s spam' };
    SAMPLE_RECIPES.push(mine);
    await renderRoutes(routes, '/recipe/r-mine');
    expect(
      await screen.findByText('Salt took this down: It’s spam. Only you see it.'),
    ).toBeOnTheScreen();
    SAMPLE_RECIPES.pop();
  });
});
