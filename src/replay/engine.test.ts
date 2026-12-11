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
    expect(g[0]![0]).toEqual({ value: 5, given: true });
    expect(g[0]![2]).toEqual({ value: 0, given: false });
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
    expect(g[0]![2]).toEqual({ value: 4, given: false });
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
