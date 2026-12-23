/// <reference types="jest" />
import { render, screen } from '@testing-library/react-native';

import { HeartBurst } from './heart-burst';

describe('HeartBurst', () => {
  it('draws nothing until fired, then a burst of hearts', async () => {
    const view = await render(<HeartBurst fire={0} />);
    expect(JSON.stringify(screen.toJSON())).not.toContain('Animated');
    const before = JSON.stringify(screen.toJSON()).length;
    await view.rerender(<HeartBurst fire={1} />);
    expect(JSON.stringify(screen.toJSON()).length).toBeGreaterThan(before + 200);
  });
});
