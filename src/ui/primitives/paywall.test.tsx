import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { expectAccessiblePressables } from '../../../test/a11y';
import { Paywall } from './paywall';

describe('Paywall', () => {
  it('says the video is paid and offers to subscribe, with no play or replay', async () => {
    const onSubscribe = jest.fn();
    const onPage = jest.fn();
    await render(
      <Paywall
        creator={{ name: "Maria's kitchen" }}
        price={5}
        onSubscribe={onSubscribe}
        onPage={onPage}
      />,
    );
    expect(screen.getByText('Subscribe for more')).toBeOnTheScreen();
    expect(
      screen.getByText("The full video is only available for paid subscribers of Maria's kitchen."),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /play|again/i })).toBeNull();
    expectAccessiblePressables();
    await fireEvent.press(screen.getByRole('button', { name: 'Subscribe · $5/month' }));
    expect(onSubscribe).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Go to page' }));
    expect(onPage).toHaveBeenCalled();
  });
});

describe('Paywall carried over from a Home card', () => {
  it('starts fully shown, with no fade in', async () => {
    await render(
      <Paywall
        already
        creator={{ name: 'Kenji' }}
        price={6}
        onSubscribe={() => {}}
        onPage={() => {}}
      />,
    );
    const words = screen.getByText('Subscribe for more');
    // The words' layer is fully opaque from the first frame.
    type Node = { props: { style?: unknown }; parent: Node | null };
    let node: Node | null = words as unknown as Node;
    let opacity: number | undefined;
    while (node && opacity === undefined) {
      const style = StyleSheet.flatten(node.props.style as never) as { opacity?: number } | null;
      if (typeof style?.opacity === 'number') opacity = style.opacity;
      node = node.parent;
    }
    expect(opacity).toBe(1);
  });
});
