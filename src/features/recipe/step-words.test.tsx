/// <reference types="jest" />

import { fireEvent, render, screen } from '@testing-library/react-native';

import { closedAt, StepWords } from './step-words';

const word = (x: number, y: number, width = 40) => ({ x, y, width, height: 24 });

describe('where a step’s words stop while it’s closed', () => {
  it('ends the second line at the last whole word that leaves room for the …', () => {
    const words = [word(0, 0), word(40, 0), word(0, 24), word(40, 24), word(80, 24), word(0, 48)];
    expect(closedAt(words, 130, 10)).toEqual({ shown: 5, x: 120, y: 24 });
    expect(closedAt(words, 125, 10)).toEqual({ shown: 4, x: 80, y: 24 });
  });

  it('hides nothing when it all fits', () => {
    expect(closedAt([word(0, 0), word(0, 24)], 130, 10)).toBeNull();
  });
});

describe('a step’s words on a phone', () => {
  const box = (x: number, y: number, width: number, height = 24) => ({
    nativeEvent: { layout: { x, y, width, height } },
  });
  const hidden = { includeHiddenElements: true };

  it('are measured once when they all fit: the “…” never goes to nothing', async () => {
    await render(<StepWords text="Stir it" open={false} />);
    // Before that, one plain text; what's measured is unseen.
    expect(screen.getByText('Stir it', hidden)).toBeTruthy();
    const measure = async (text: string, at: ReturnType<typeof box>) => {
      let node = screen.getByText(text, hidden);
      while (!node.props.onLayout && node.parent) node = node.parent;
      await fireEvent(node, 'layout', at);
    };
    await measure('…', box(0, 0, 12));
    await measure('Stir\u00a0', box(0, 0, 40));
    await measure('it\u00a0', box(40, 0, 20));
    await measure('Stir it', box(0, 0, 300));
    expect(screen.queryByText('Stir it', hidden)).toBeNull();
    // Unseen now, but not out of the layout, which would measure it again as nothing.
    let node = screen.getByText('…', hidden) as ReturnType<typeof screen.getByText> | null;
    const styles: object[] = [];
    while (node) {
      styles.push(Object.assign({}, ...[node.props.style].flat(9).filter(Boolean)));
      node = node.parent;
    }
    expect(styles).not.toContainEqual(expect.objectContaining({ display: 'none' }));
    expect(styles).toContainEqual(expect.objectContaining({ opacity: 0 }));
  });
});
