import { fireEvent, render, screen } from '@testing-library/react-native';

import { expectAccessiblePressables } from '../../../test/a11y';
import { Paywall } from './paywall';

describe('Paywall', () => {
  it('says the video is paid and offers to subscribe, with no play or replay', async () => {
    const onSubscribe = jest.fn();
    await render(<Paywall creator="Maria's kitchen" price={5} onSubscribe={onSubscribe} />);
    expect(screen.getByText('Subscribe to see more')).toBeOnTheScreen();
    expect(
      screen.getByText("The full video is only available for paid subscribers of Maria's kitchen."),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /play|again/i })).toBeNull();
    expectAccessiblePressables();
    await fireEvent.press(screen.getByRole('button', { name: 'Subscribe · $5/month' }));
    expect(onSubscribe).toHaveBeenCalled();
  });
});
