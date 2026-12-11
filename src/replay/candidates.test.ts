import { describe, expect, it } from 'vitest';
import type { Trace } from '../model/trace';
import { displayCandidates, freeDigits } from './candidates';
import { gridAt, initialGrid } from './engine';

// Classic puzzle from the spec.
const puzzle = [
  [5, 3, 0, 0, 7, 0, 0, 0, 0],
  [6, 0, 0, 1, 9, 5, 0, 0, 0],
  [0, 9, 8, 0, 0, 0, 0, 6, 0],
  [8, 0, 0, 0, 6, 0, 0, 0, 3],
  [4, 0, 0, 8, 0, 3, 0, 0, 1],
  [7, 0, 0, 0, 2, 0, 0, 0, 6],
  [0, 6, 0, 0, 0, 0, 2, 8, 0],
  [0, 0, 0, 4, 1, 9, 0, 0, 5],
  [0, 0, 0, 0, 8, 0, 0, 7, 9],
];

describe('freeDigits', () => {
  const grid = initialGrid(puzzle);

  it('excludes digits of the row, column and block', () => {
    // (0,2): row has 5,3,7; column has 8; block has 5,3,6,9,8.
    expect(freeDigits(grid, 0, 2)).toEqual([1, 2, 4]);
    // (4,4): row 4,8,3,1; column 7,9,6,2,1,8; block 8,6,3,2.
    expect(freeDigits(grid, 4, 4)).toEqual([5]);
  });

  it('gives all digits on an empty grid', () => {
    const empty = initialGrid(Array.from({ length: 9 }, () => Array<number>(9).fill(0)));
    expect(freeDigits(empty, 4, 4)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});

describe('displayCandidates', () => {
  const trace: Trace = {
    version: '1.1',
    puzzle,
    steps: [
      { type: 'assign', row: 0, col: 2, value: 4 },
      { type: 'unassign', row: 0, col: 2, candidates: [1, 4, 9] },
    ],
  };

  it('shows nothing in a filled cell', () => {
    expect(displayCandidates(gridAt(trace, 0), 0, 0)).toEqual([]);
    expect(displayCandidates(gridAt(trace, 1), 0, 2)).toEqual([]);
  });

  it('follows digits placed by earlier steps', () => {
    // (0,5): row 5,3,7; column 5,3,9; block 7,1,9,5. Once (0,2) holds 4, 4 is no longer free.
    expect(displayCandidates(gridAt(trace, 0), 0, 5)).toEqual([2, 4, 6, 8]);
    expect(displayCandidates(gridAt(trace, 1), 0, 5)).toEqual([2, 6, 8]);
  });

  it("prefers the trace's own candidates", () => {
    expect(displayCandidates(gridAt(trace, 2), 0, 2)).toEqual([1, 4, 9]);
  });
});
