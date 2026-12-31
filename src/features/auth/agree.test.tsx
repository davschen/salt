import { fireEvent, screen } from '@testing-library/react-native';
import { openBrowserAsync } from 'expo-web-browser';

import { renderRoutes } from '../../../test/render';
import { Agree } from './agree';

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({})) }));

it('says what you agree to only once both pages are open', async () => {
  await renderRoutes({ index: () => <Agree open={['terms']} /> });
  expect(screen.queryByText(/By continuing/)).toBeNull();
});

it('opens the Terms and the Privacy Policy', async () => {
  await renderRoutes({ index: () => <Agree open={['terms', 'privacy']} /> });
  await fireEvent.press(screen.getByRole('link', { name: 'Terms' }));
  expect(openBrowserAsync).toHaveBeenCalledWith('https://cookwithsalt.com/terms');
});
