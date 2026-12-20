import { fireEvent, render, screen } from '@testing-library/react-native';
import { Plus } from 'lucide-react-native';
import { StyleSheet } from 'react-native';

import { Button } from './button';
import { IconButton } from './icon-button';

const scaleOf = (label: string) => {
  const style = StyleSheet.flatten(screen.getByRole('button', { name: label }).props.style) as {
    transform?: { scale?: number }[];
  };
  return style.transform?.find((t) => t.scale !== undefined)?.scale;
};

describe('pressed state', () => {
  it('shrinks a button while it is held, and still calls its own press-in', async () => {
    const onPressIn = jest.fn();
    await render(<Button label="Save" onPress={() => {}} onPressIn={onPressIn} />);
    expect(scaleOf('Save')).toBe(1);
    await fireEvent(screen.getByRole('button', { name: 'Save' }), 'pressIn');
    expect(scaleOf('Save')).toBe(0.97);
    expect(onPressIn).toHaveBeenCalled();
    await fireEvent(screen.getByRole('button', { name: 'Save' }), 'pressOut');
    expect(scaleOf('Save')).toBe(1);
  });

  it('shrinks an icon button while it is held', async () => {
    await render(<IconButton icon={Plus} label="Add" onPress={() => {}} />);
    await fireEvent(screen.getByRole('button', { name: 'Add' }), 'pressIn');
    expect(scaleOf('Add')).toBe(0.97);
  });
});
