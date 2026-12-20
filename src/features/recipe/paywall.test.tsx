import { fireEvent, render, screen } from '@testing-library/react-native';

import { SAMPLE_RECIPES } from '@/data/sample';

import { expectAccessiblePressables } from '../../../test/a11y';
import { Paywall } from './paywall';

describe('Paywall', () => {
  it('says the video is paid and offers to subscribe, with no play or replay', async () => {
    const creator = SAMPLE_RECIPES[0].creator;
    const onSubscribe = jest.fn();
    await render(<Paywall creator={creator} onSubscribe={onSubscribe} />);
    expect(screen.getByText('This video is paid')).toBeOnTheScreen();
    expect(screen.getByText('Subscribe to see more')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /play|again/i })).toBeNull();
    expectAccessiblePressables();
    await fireEvent.press(
      screen.getByRole('button', { name: `Subscribe · $${creator.price}/month` }),
    );
    expect(onSubscribe).toHaveBeenCalled();
  });
});
