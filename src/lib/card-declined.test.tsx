import { act, fireEvent, screen } from '@testing-library/react-native';

import { useMe } from '@/data';

import { renderRoutes, resetMe } from '../../test/render';
import { CardDeclined } from './card-declined';

beforeEach(resetMe);
const Page = () => <CardDeclined creator={{ id: 'c-maria', name: 'Maria' }} />;

it('says that the card was declined until it’s paid', async () => {
  await renderRoutes({ index: Page });
  expect(screen.queryByText(/Your card didn’t go through/)).toBeNull();
  await act(() => useMe.setState({ declined: ['c-maria'] }));
  expect(screen.getByText(/Your card didn’t go through/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Change card' }));
  expect(screen.queryByText(/Your card didn’t go through/)).toBeNull();
});

it('stays when Stripe’s page was closed, or can’t be reached', async () => {
  const { changeCard } = useMe.getState();
  await act(() =>
    useMe.setState({ declined: ['c-maria'], changeCard: () => Promise.reject(new Error('no')) }),
  );
  await renderRoutes({ index: Page });
  await fireEvent.press(screen.getByRole('button', { name: 'Change card' }));
  expect(screen.getByRole('button', { name: 'Change card' })).not.toBeBusy();
  expect(screen.getByText(/Your card didn’t go through/)).toBeOnTheScreen();
  await act(() => useMe.setState({ changeCard }));
});

it('doesn’t promise recipes to keep when the free trial ended unpaid', async () => {
  await act(() => useMe.setState({ declined: ['c-maria'], unpaid: ['c-maria'] }));
  await renderRoutes({ index: Page });
  expect(screen.getByText(/Change it to open the recipes/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Change card' }));
  expect(useMe.getState().unpaid).toEqual([]);
  expect(screen.queryByText(/Your card/)).toBeNull();
});
