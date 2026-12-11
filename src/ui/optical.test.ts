/// <reference types="jest" />

import { iconInset, opticalPadding, serifInset } from './optical';

describe('optical', () => {
  it('computes the icon inset from the icon size', () => {
    expect(iconInset(24)).toBe(2);
    expect(iconInset(16)).toBeCloseTo(1.333, 3);
  });

  it('subtracts the icon inset from the base padding', () => {
    expect(opticalPadding(20, 16)).toBeCloseTo(18.667, 3);
  });

  it('computes the serif alignment inset from the font size', () => {
    expect(serifInset(44)).toBeCloseTo(-1.98, 2);
  });
});
