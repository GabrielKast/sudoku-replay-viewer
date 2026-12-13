import { describe, expect, it } from 'vitest';
import { countBranches, failedBefore, guessesAt, lineStops, nextStop, previousStop } from './attempts';
import { t } from './variations.fixture';

describe('guessesAt', () => {
  it('is empty before any attempt', () => {
    expect(guessesAt(t, [0])).toEqual([]);
    expect(guessesAt(t, [3])).toEqual([]); // on the branch step: not entered yet
  });

  it('lists the failed tries the position is inside, outermost first', () => {
    expect(guessesAt(t, [2, 0])).toEqual([{ row: 0, col: 3, value: 6, failed: 'invalid' }]);
    expect(guessesAt(t, [3, 2, 1])).toEqual([
      { row: 0, col: 3, value: 2, failed: 'invalid' },
      { row: 0, col: 6, value: 1, failed: 'invalid' },
    ]);
  });

  it('keeps main-line attempts that worked once played', () => {
    expect(guessesAt(t, [4])).toEqual([{ row: 0, col: 3, value: 1, failed: null }]);
    expect(guessesAt(t, [5])).toEqual([{ row: 0, col: 3, value: 1, failed: null }]);
  });
});

describe('failedBefore', () => {
  it('gives the values that failed in the same cell right before an attempt', () => {
    expect(failedBefore(t.steps, 3)).toEqual([6, 2]);
  });

  it('is empty for other steps', () => {
    expect(failedBefore(t.steps, 0)).toEqual([]);
    expect(failedBefore(t.steps, 4)).toEqual([]);
    expect(failedBefore(t.steps, 2)).toEqual([]); // a branch itself
  });
});

describe('attempt counts and stops', () => {
  it('counts failed tries, nested ones included', () => {
    expect(countBranches(t.steps)).toBe(4);
  });

  it('lists the positions of a line that end on an attempt', () => {
    expect(lineStops(t.steps)).toEqual([2, 3, 4]);
  });

  it('finds the next and previous stop', () => {
    expect(nextStop([2, 6, 9], 6)).toBe(9);
    expect(nextStop([2, 6, 9], 0)).toBe(2);
    expect(nextStop([2, 6, 9], 9)).toBeNull();
    expect(previousStop([2, 6, 9], 6)).toBe(2);
    expect(previousStop([2, 6, 9], 2)).toBeNull();
  });
});
