import { describe, expect, it } from 'vitest';
import type { Trace } from '../model/trace';
import { candidateChange, displayCandidates, freeDigits, MASK_CONFLICTING_CANDIDATES } from './candidates';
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

  it('shows nothing in an empty cell the trace gave no list, at the start or later', () => {
    expect(displayCandidates(gridAt(trace, 0), 0, 5)).toEqual([]);
    expect(displayCandidates(gridAt(trace, 1), 0, 5)).toEqual([]);
    expect(displayCandidates(gridAt(trace, 0), 0, 5, true)).toEqual([]);
  });

  // Free digits of (0,2) are 1, 2, 4; the trace says 1, 4, 9; 9 conflicts with a placed digit.
  it("version 1 (default): shows the trace's own candidates as is", () => {
    expect(displayCandidates(gridAt(trace, 2), 0, 2)).toEqual([1, 4, 9]);
    expect(displayCandidates(gridAt(trace, 2), 0, 2, false)).toEqual([1, 4, 9]);
  });

  it("version 2: hides the trace's candidates that conflict with a placed digit", () => {
    expect(displayCandidates(gridAt(trace, 2), 0, 2, true)).toEqual([1, 4]);
  });
});

describe('explicit candidates', () => {
  const trace: Trace = {
    version: '1.2',
    puzzle,
    steps: [
      { type: 'eliminateCandidate', row: 0, col: 2, candidates: [2] },
      { type: 'eliminateCandidate', row: 0, col: 2, candidates: [] },
      { type: 'restoreCandidate', row: 0, col: 2, candidates: [1, 2, 4] },
    ],
  };

  it('an empty list from the trace shows no candidates, not the computed ones', () => {
    expect(displayCandidates(gridAt(trace, 2), 0, 2)).toEqual([]);
  });

  it('candidateChange reports removed digits, against 1 to 9 on first elimination', () => {
    expect(candidateChange(gridAt(trace, 0), trace.steps[0]!)).toEqual({ removed: [1, 3, 4, 5, 6, 7, 8, 9], added: [] });
    // Version 2: against the free digits of (0,2), which are 1, 2, 4.
    expect(candidateChange(gridAt(trace, 0), trace.steps[0]!, true)).toEqual({ removed: [1, 4], added: [] });
    expect(candidateChange(gridAt(trace, 1), trace.steps[1]!)).toEqual({ removed: [2], added: [] });
  });

  it('candidateChange reports restored digits', () => {
    expect(candidateChange(gridAt(trace, 2), trace.steps[2]!)).toEqual({ removed: [], added: [1, 2, 4] });
  });

  it('candidateChange: version 1 reports every restored digit, version 2 only the shown ones', () => {
    // 9 is already in the block of (0,2): version 2 hides it, so it is not "added" there.
    const step = { type: 'restoreCandidate' as const, row: 0, col: 2, candidates: [1, 2, 4, 9] };
    expect(candidateChange(gridAt(trace, 2), step, false)).toEqual({ removed: [], added: [1, 2, 4, 9] });
    expect(candidateChange(gridAt(trace, 2), step, true)).toEqual({ removed: [], added: [1, 2, 4] });
  });

  it('the switch is off by default (version 1)', () => {
    expect(MASK_CONFLICTING_CANDIDATES).toBe(false);
  });

  it('candidateChange is null for other steps', () => {
    expect(candidateChange(gridAt(trace, 0), { type: 'assign', row: 0, col: 2, value: 4 })).toBeNull();
    expect(candidateChange(gridAt(trace, 0), null)).toBeNull();
  });
});
