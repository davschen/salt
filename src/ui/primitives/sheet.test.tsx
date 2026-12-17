/// <reference types="jest" />

import { render as rtlRender, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Sheet } from './sheet';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const render = (ui: ReactElement) =>
  rtlRender(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

describe('Sheet', () => {
  it('renders no children while closed', async () => {
    await render(
      <Sheet open={false} onClose={jest.fn()} label="Recipe comments">
        <Text>Comments</Text>
      </Sheet>,
    );
    expect(screen.queryByText('Comments')).toBeNull();
    expect(screen.queryByLabelText('Recipe comments')).toBeNull();
  });

  it('renders its children and label while open', async () => {
    await render(
      <Sheet open onClose={jest.fn()} label="Recipe comments">
        <Text>Comments</Text>
      </Sheet>,
    );
    expect(screen.getByText('Comments')).toBeOnTheScreen();
    expect(screen.getByLabelText('Recipe comments')).toBeOnTheScreen();
  });

  it('renders its children in tall size', async () => {
    await render(
      <Sheet open onClose={jest.fn()} label="Ingredients" size="tall">
        <Text>2 eggs</Text>
      </Sheet>,
    );
    expect(screen.getByText('2 eggs')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ingredients')).toBeOnTheScreen();
  });
});
