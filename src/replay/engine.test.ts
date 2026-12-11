import { describe, expect, it } from 'vitest';
import type { Trace } from '../model/trace';
import { applyStep, clampPosition, gridAt, initialGrid, stepAt } from './engine';

const emptyRow = () => [0, 0, 0, 0, 0, 0, 0, 0, 0];

const trace: Trace = {
  version: '1.0',
  puzzle: [[5, 3, 0, 0, 7, 0, 0, 0, 0], ...Array.from({ length: 8 }, emptyRow)],
  steps: [
    { type: 'assign', row: 0, col: 2, value: 4 },
    { type: 'assign', row: 0, col: 3, value: 6 },
    { type: 'assign', row: 4, col: 4, value: 9 },
  ],
};

const values = (t: Trace, n: number) => gridAt(t, n).map((row) => row.map((c) => c.value));

describe('initialGrid', () => {
  it('marks non-zero cells as given', () => {
    const g = initialGrid(trace.puzzle);
    expect(g[0]![0]).toEqual({ value: 5, given: true, candidates: null });
    expect(g[0]![2]).toEqual({ value: 0, given: false, candidates: null });
  });
});

describe('applyStep', () => {
  it('does not mutate its input', () => {
    const g = initialGrid(trace.puzzle);
    const before = JSON.stringify(g);
    applyStep(g, trace.steps[0]!);
    expect(JSON.stringify(g)).toBe(before);
  });

  it('sets the target cell as a non-given value', () => {
    const g = applyStep(initialGrid(trace.puzzle), trace.steps[0]!);
    expect(g[0]![2]).toEqual({ value: 4, given: false, candidates: null });
  });
});

describe('gridAt', () => {
  it('returns the initial puzzle at position 0', () => {
    expect(values(trace, 0)).toEqual(trace.puzzle);
  });

  it('applies exactly the first n steps', () => {
    expect(values(trace, 1)[0]).toEqual([5, 3, 4, 0, 7, 0, 0, 0, 0]);
    expect(values(trace, 2)[0]).toEqual([5, 3, 4, 6, 7, 0, 0, 0, 0]);
    expect(values(trace, 2)[4]![4]).toBe(0);
    expect(values(trace, 3)[4]![4]).toBe(9);
  });

  it('is deterministic', () => {
    for (let n = 0; n <= 3; n++) expect(gridAt(trace, n)).toEqual(gridAt(trace, n));
  });

  it('going forward then back restores the exact previous state', () => {
    for (let n = 0; n < 3; n++) {
      const before = gridAt(trace, n);
      gridAt(trace, n + 1);
      expect(gridAt(trace, n)).toEqual(before);
    }
  });

  it('later steps may overwrite earlier assignments', () => {
    const t: Trace = {
      ...trace,
      steps: [...trace.steps, { type: 'assign', row: 0, col: 2, value: 8 }],
    };
    expect(values(t, 4)[0]![2]).toBe(8);
    expect(values(t, 3)[0]![2]).toBe(4);
  });
});

describe('unassign', () => {
  const t: Trace = {
    ...trace,
    version: '1.1',
    steps: [
      { type: 'assign', row: 0, col: 2, value: 4 },
      { type: 'assign', row: 0, col: 3, value: 6 },
      { type: 'unassign', row: 0, col: 3, candidates: [2, 6, 8] },
      { type: 'unassign', row: 0, col: 2, candidates: [1, 2, 4] },
      { type: 'assign', row: 0, col: 2, value: 1 },
    ],
  };
  const cell = (n: number, c: number) => gridAt(t, n)[0]![c];

  it('empties the cell and shows the given candidates', () => {
    expect(cell(3, 3)).toEqual({ value: 0, given: false, candidates: [2, 6, 8] });
    expect(cell(3, 2)).toEqual({ value: 4, given: false, candidates: null });
    expect(cell(4, 2)).toEqual({ value: 0, given: false, candidates: [1, 2, 4] });
  });

  it('a later assign replaces the candidates with the value', () => {
    expect(cell(5, 2)).toEqual({ value: 1, given: false, candidates: null });
  });

  it('navigation across a backtrack is exactly reversible', () => {
    for (let n = 0; n <= 5; n++) {
      const before = gridAt(t, n);
      gridAt(t, n + 1);
      expect(gridAt(t, n)).toEqual(before);
    }
    expect(gridAt(t, 1)).toEqual(gridAt({ ...t, steps: t.steps.slice(0, 1) }, 1));
  });
});

describe('candidate steps', () => {
  const t: Trace = {
    ...trace,
    version: '1.2',
    steps: [
      { type: 'eliminateCandidate', row: 0, col: 2, candidates: [1, 2, 4] },
      { type: 'eliminateCandidate', row: 0, col: 2, candidates: [4] },
      { type: 'restoreCandidate', row: 0, col: 2, candidates: [1, 2, 4] },
      { type: 'assign', row: 0, col: 2, value: 4 },
    ],
  };
  const cell = (n: number) => gridAt(t, n)[0]![2];

  it('sets the candidates without placing a digit', () => {
    expect(cell(0)).toEqual({ value: 0, given: false, candidates: null });
    expect(cell(1)).toEqual({ value: 0, given: false, candidates: [1, 2, 4] });
    expect(cell(2)).toEqual({ value: 0, given: false, candidates: [4] });
    expect(cell(3)).toEqual({ value: 0, given: false, candidates: [1, 2, 4] });
  });

  it('an assign clears them', () => {
    expect(cell(4)).toEqual({ value: 4, given: false, candidates: null });
  });

  it('is exactly reversible', () => {
    for (let n = 0; n < 4; n++) {
      const before = gridAt(t, n);
      gridAt(t, n + 1);
      expect(gridAt(t, n)).toEqual(before);
    }
  });
});

describe('position helpers', () => {
  it('clamps out-of-range positions', () => {
    expect(clampPosition(trace, -5)).toBe(0);
    expect(clampPosition(trace, 99)).toBe(3);
    expect(clampPosition(trace, NaN)).toBe(0);
  });

  it('stepAt returns the step that produced the position', () => {
    expect(stepAt(trace, 0)).toBeNull();
    expect(stepAt(trace, 2)).toEqual(trace.steps[1]);
  });
});
