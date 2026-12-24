import { describe, expect, it } from 'vitest';
import { calculateShuttleTotal } from './shuttle-pricing';

describe('calculateShuttleTotal', () => {
  it('multiplies the published shared shuttle rate by passenger count', () => {
    expect(calculateShuttleTotal(200, 1, 'shared')).toBe(200);
    expect(calculateShuttleTotal(200, 2, 'shared')).toBe(400);
    expect(calculateShuttleTotal(200, 8, 'shared')).toBe(1600);
  });

  it('keeps a private transfer priced per vehicle', () => {
    expect(calculateShuttleTotal(800, 4, 'private')).toBe(800);
  });

  it.each([null, undefined, 0, -1, NaN, Infinity])('requires a quote for unknown or invalid price %s', (price) => {
    expect(calculateShuttleTotal(price, 2, 'private')).toBeNull();
  });
});
