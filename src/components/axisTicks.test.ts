import {describe, expect, it} from 'vitest';
import {axisTicks} from './axisTicks';

describe('axisTicks', () => {
  it('uses round, even steps that reach past the highest value', () => {
    expect(axisTicks(0, 160)).toEqual([0, 50, 100, 150, 200]);
    expect(axisTicks(0, 11_300)).toEqual([0, 5000, 10_000, 15_000]);
    expect(axisTicks(0, 100)).toEqual([0, 50, 100]);
  });

  it('never goes below whole numbers', () => {
    expect(axisTicks(0, 1)).toEqual([0, 1]);
    expect(axisTicks(0, 3)).toEqual([0, 1, 2, 3]);
  });

  it('can start above zero', () => {
    expect(axisTicks(71.4, 73.6)).toEqual([71, 72, 73, 74]);
    expect(axisTicks(59.5, 95.5)).toEqual([50, 60, 70, 80, 90, 100]);
  });

  it('still has room when every value is the same', () => {
    expect(axisTicks(69.5, 70.5)).toEqual([69, 70, 71]);
    expect(axisTicks(0, 0)).toEqual([0, 1]);
  });
});
