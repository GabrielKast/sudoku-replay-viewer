import { describe, expect, it } from 'vitest';
import type { Step, Trace } from '../model/trace';
import {
  applyStep,
  branchesOn,
  clampPath,
  clampPosition,
  enterPath,
  exitPath,
  gridAt,
  gridAtPath,
  initialGrid,
  lineAt,
  stepAt,
  stepAtPath,
  type Path,
} from './engine';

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

describe('variations (v1.3)', () => {
  // Row 0 of the puzzle: 5 3 . . 7 . . . .
  const firstTry: Step = {
    type: 'branch',
    tried: { row: 0, col: 3, value: 6 },
    outcome: 'invalid',
    steps: [
      { type: 'assign', row: 0, col: 5, value: 1 },
      { type: 'eliminateCandidate', row: 0, col: 6, candidates: [] },
    ],
  };
  const inner: Step = {
    type: 'branch',
    tried: { row: 0, col: 6, value: 1 },
    outcome: 'invalid',
    steps: [{ type: 'assign', row: 0, col: 7, value: 9 }],
  };
  const secondTry: Step = {
    type: 'branch',
    tried: { row: 0, col: 3, value: 2 },
    outcome: 'exhausted',
    steps: [
      { type: 'assign', row: 0, col: 5, value: 8 },
      inner,
      { type: 'branch', tried: { row: 0, col: 6, value: 9 }, outcome: 'invalid', steps: [] },
    ],
  };
  const t: Trace = {
    ...trace,
    version: '1.3',
    steps: [
      { type: 'assign', row: 0, col: 2, value: 4 },
      firstTry,
      secondTry,
      { type: 'assign', row: 0, col: 3, value: 1, attempt: true },
      { type: 'assign', row: 0, col: 5, value: 2 },
    ],
  };
  const row0 = (path: Path) => gridAtPath(t, path)[0]!.map((c) => c.value);

  it('a branch changes nothing on its line', () => {
    expect(gridAt(t, 2)).toEqual(gridAt(t, 1));
    expect(gridAt(t, 3)).toEqual(gridAt(t, 1));
    expect(row0([5])).toEqual([5, 3, 4, 1, 7, 2, 0, 0, 0]);
  });

  it('entering a branch places its tried digit, then plays its own steps', () => {
    expect(row0([2, 0])).toEqual([5, 3, 4, 6, 7, 0, 0, 0, 0]);
    expect(row0([2, 1])).toEqual([5, 3, 4, 6, 7, 1, 0, 0, 0]);
    expect(gridAtPath(t, [2, 2])[0]![6]).toEqual({ value: 0, given: false, candidates: [] });
    expect(gridAtPath(t, [2, 0])[0]![3]).toEqual({ value: 6, given: false, candidates: null });
  });

  it('nested branches start from their parent branch', () => {
    expect(row0([3, 1])).toEqual([5, 3, 4, 2, 7, 8, 0, 0, 0]);
    expect(row0([3, 2, 0])).toEqual([5, 3, 4, 2, 7, 8, 1, 0, 0]);
    expect(row0([3, 2, 1])).toEqual([5, 3, 4, 2, 7, 8, 1, 9, 0]);
    expect(row0([3, 3, 0])).toEqual([5, 3, 4, 2, 7, 8, 9, 0, 0]);
    // Back on the branch's own line, the nested branch left nothing behind.
    expect(row0([3, 2])).toEqual(row0([3, 1]));
  });

  it('clamps paths to the nearest valid position', () => {
    expect(clampPath(t, [])).toEqual([0]);
    expect(clampPath(t, [-1])).toEqual([0]);
    expect(clampPath(t, [NaN])).toEqual([0]);
    expect(clampPath(t, [99])).toEqual([5]);
    expect(clampPath(t, [2.7])).toEqual([2]);
    expect(clampPath(t, [1, 4])).toEqual([1]); // step 1 is not a branch
    expect(clampPath(t, [0, 1])).toEqual([0]);
    expect(clampPath(t, [2, 99])).toEqual([2, 2]);
    expect(clampPath(t, [3, 3, 5])).toEqual([3, 3, 0]);
    expect(clampPath(t, [3, 1, 1])).toEqual([3, 1]);
    expect(gridAtPath(t, [1, 4])).toEqual(gridAt(t, 1));
  });

  it('stepAtPath gives the step that produced the grid, or the branch just entered', () => {
    expect(stepAtPath(t, [0])).toBeNull();
    expect(stepAtPath(t, [2])).toBe(firstTry);
    expect(stepAt(t, 2)).toBe(firstTry);
    expect(stepAtPath(t, [2, 0])).toBe(firstTry);
    expect(stepAtPath(t, [2, 1])).toEqual({ type: 'assign', row: 0, col: 5, value: 1 });
    expect(stepAtPath(t, [3, 2, 0])).toBe(inner);
  });

  it('branchesOn and lineAt follow the path', () => {
    expect(branchesOn(t, [4])).toEqual([]);
    expect(lineAt(t, [4])).toBe(t.steps);
    expect(branchesOn(t, [3, 2, 1])).toEqual([secondTry, inner]);
    expect(lineAt(t, [3, 2, 1])).toBe(inner.steps);
  });

  it('enters and leaves branches', () => {
    expect(enterPath(t, [2])).toEqual([2, 0]);
    expect(enterPath(t, [3, 2])).toEqual([3, 2, 0]);
    expect(enterPath(t, [1])).toBeNull();
    expect(enterPath(t, [2, 0])).toBeNull();
    expect(exitPath(t, [3, 2, 1])).toEqual([3, 2]);
    expect(exitPath(t, [2, 0])).toEqual([2]);
    expect(exitPath(t, [4])).toBeNull();
  });

  /** Every valid path of the trace, depth first. */
  const allPaths = (line: readonly Step[], prefix: number[] = []): Path[] =>
    Array.from({ length: line.length + 1 }, (_, p) => {
      const step = line[p - 1];
      const here = [...prefix, p];
      return step?.type === 'branch' ? [here, ...allPaths(step.steps, here)] : [here];
    }).flat();

  it('every path is valid, deterministic and exactly reversible', () => {
    const paths = allPaths(t.steps);
    expect(paths).toHaveLength(6 + 3 + 4 + 2 + 1);
    const grids = paths.map((p) => gridAtPath(t, p));
    paths.forEach((p, i) => {
      expect(clampPath(t, p)).toEqual(p);
      // Visiting every other path first changes nothing.
      paths.forEach((q) => gridAtPath(t, q));
      expect(gridAtPath(t, p)).toEqual(grids[i]);
    });
  });
});
