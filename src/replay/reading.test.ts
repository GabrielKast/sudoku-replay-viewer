import { describe, expect, it } from 'vitest';
import { clampPath } from './engine';
import { afterBranch, pathKey, readingOrder } from './reading';
import { t } from './variations.fixture';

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

  it('lists the positions of attempts: branch steps and assigns marked attempt', () => {
    expect(order.stops.map((i) => pathKey(order.paths[i]!))).toEqual(['2', '3', '3.2', '3.3', '4']);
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
