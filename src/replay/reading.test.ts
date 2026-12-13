import { describe, expect, it } from 'vitest';
import type { Step, Trace } from '../model/trace';
import { clampPath } from './engine';
import { afterBranch, pathKey, readingOrder } from './reading';

const emptyRow = () => [0, 0, 0, 0, 0, 0, 0, 0, 0];
const puzzle = [[5, 3, 0, 0, 7, 0, 0, 0, 0], ...Array.from({ length: 8 }, emptyRow)];
const branch = (row: number, col: number, value: number, steps: Step[]): Step => ({
  type: 'branch',
  tried: { row, col, value },
  outcome: 'invalid',
  steps,
});

// Same shape as the engine tests: two failed tries, the second holding two nested ones.
const t: Trace = {
  version: '1.3',
  puzzle,
  steps: [
    { type: 'assign', row: 0, col: 2, value: 4 },
    branch(0, 3, 6, [
      { type: 'assign', row: 0, col: 5, value: 1 },
      { type: 'eliminateCandidate', row: 0, col: 6, candidates: [] },
    ]),
    branch(0, 3, 2, [
      { type: 'assign', row: 0, col: 5, value: 8 },
      branch(0, 6, 1, [{ type: 'assign', row: 0, col: 7, value: 9 }]),
      branch(0, 6, 9, []),
    ]),
    { type: 'assign', row: 0, col: 3, value: 1, attempt: true },
    { type: 'assign', row: 0, col: 5, value: 2 },
  ],
};

describe('readingOrder', () => {
  const order = readingOrder(t);

  it('lists every position, entering each branch right after its step', () => {
    expect(order.paths.map(pathKey)).toEqual([
      '0', '1', '2', '2.0', '2.1', '2.2', '3', '3.0', '3.1', '3.2', '3.2.0', '3.2.1', '3.3', '3.3.0', '4', '5',
    ]);
  });

  it('lists only valid paths, each once', () => {
    for (const p of order.paths) expect(clampPath(t, p)).toEqual(p);
    expect(new Set(order.paths.map(pathKey)).size).toBe(order.paths.length);
  });

  it('finds the index of a path', () => {
    expect(order.indexOf([0])).toBe(0);
    expect(order.indexOf([3, 2, 1])).toBe(11);
    expect(order.indexOf([5])).toBe(15);
  });

  it('gives the stretch of each branch, with its depth', () => {
    expect(order.spans).toEqual([
      { start: 3, end: 5, depth: 1 },
      { start: 7, end: 13, depth: 1 },
      { start: 10, end: 11, depth: 2 },
      { start: 13, end: 13, depth: 2 },
    ]);
  });

  it('is a plain list for a trace without branches', () => {
    const flat = readingOrder({ ...t, steps: [t.steps[0]!, t.steps[3]!] });
    expect(flat.paths).toEqual([[0], [1], [2]]);
    expect(flat.spans).toEqual([]);
  });
});

describe('afterBranch', () => {
  const order = readingOrder(t);
  const after = (path: number[]) => {
    const i = afterBranch(order, path);
    return i === null ? null : pathKey(order.paths[i]!);
  };

  it('skips to the position after the innermost branch', () => {
    expect(after([2, 1])).toBe('3');
    expect(after([2, 0])).toBe('3');
    expect(after([3, 2, 0])).toBe('3.3');
    expect(after([3, 1])).toBe('4');
    expect(after([3, 3, 0])).toBe('4');
  });

  it('is null on the main line, or when nothing follows', () => {
    expect(after([4])).toBeNull();
    const last = readingOrder({ ...t, steps: [t.steps[1]!] });
    expect(afterBranch(last, [1, 2])).toBeNull();
  });
});
