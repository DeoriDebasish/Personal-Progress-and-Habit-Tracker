import {describe, expect, it} from 'vitest';
import {weakness} from './lock';

describe('choosing a password', () => {
  it('takes a few words, in any language', () => {
    for (const good of ['paper planes at dawn', 'chai aur kitab', 'नीला आसमान और पतंग', 'Kestrel-Harbor-9']) {
      expect(weakness(good)).toBe('');
    }
  });

  it('turns down what is short or tried first by anyone who guesses', () => {
    for (const bad of ['', 'short', '   nine char   ', '9876543210', 'aaaaaaaaaaaa', 'MyPassword99', 'progress tracker', 'abcdefghijkl']) {
      expect(weakness(bad)).not.toBe('');
    }
  });
});
