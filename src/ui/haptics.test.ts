import * as Haptics from 'expo-haptics';

import { haptic } from './haptics';

describe('haptic', () => {
  beforeEach(() => jest.clearAllMocks());

  it('maps each kind of action to its feel', () => {
    haptic('select');
    expect(Haptics.selectionAsync).toHaveBeenCalled();
    haptic('tap');
    expect(Haptics.impactAsync).toHaveBeenLastCalledWith('light');
    haptic('commit');
    expect(Haptics.impactAsync).toHaveBeenLastCalledWith('medium');
    haptic('warning');
    expect(Haptics.notificationAsync).toHaveBeenLastCalledWith('warning');
    haptic('success');
    expect(Haptics.notificationAsync).toHaveBeenLastCalledWith('success');
  });

  it('feels a like as one firm tap, then a quick soft flurry', () => {
    jest.useFakeTimers();
    haptic('like');
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenLastCalledWith('medium');
    jest.advanceTimersByTime(500);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(11);
    expect(Haptics.impactAsync).toHaveBeenLastCalledWith('soft');
    jest.useRealTimers();
  });
});
