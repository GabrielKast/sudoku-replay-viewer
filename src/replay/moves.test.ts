import { describe, expect, it } from 'vitest';
import type { Step } from '../model/trace';
import { moveRows, rowCellsAt, rowIndexAt, summarize } from './moves';
import { t } from './variations.fixture';

const A = (col: number, wave?: number, attempt?: true): Step => ({
  type: 'assign',
  row: 1,
  col,
  value: 1,
  ...(wave !== undefined && { wave }),
  ...(attempt && { attempt }),
});
const e = (col: number, wave?: number): Step => ({
  type: 'eliminateCandidate',
  row: 2,
  col,
  candidates: [1, 2],
  ...(wave !== undefined && { wave }),
});
const branch: Step = { type: 'branch', tried: { row: 0, col: 2, value: 6 }, outcome: 'invalid', steps: [] };

describe('moveRows with waves', () => {
  // Like diabolical.json: wave 1 only eliminations, then placements, a failed try, the attempt alone in its wave.
  const line = [e(0, 1), e(1, 1), e(2, 1), A(0, 2), A(1, 2), e(3, 3), branch, A(2, 4, true), A(3, 5), e(4, 5), A(4, 5)];
  const rows = moveRows(line);

  it('gives one row per wave, placements and eliminations together', () => {
    expect(rows).toEqual([
      { kind: 'wave', wave: 1, first: 1, last: 3 },
      { kind: 'wave', wave: 2, first: 4, last: 5 },
      { kind: 'wave', wave: 3, first: 6, last: 6 },
      { kind: 'branch', first: 7, last: 7 },
      { kind: 'attempt', first: 8, last: 8 },
      { kind: 'wave', wave: 5, first: 9, last: 11 },
    ]);
  });

  it('summarizes a wave', () => {
    const s = summarize(line, rows[5]!);
    expect(s.cells).toEqual([A(3, 5), A(4, 5)]);
    expect(s.eliminations).toBe(1);
    expect(s.restorations).toBe(0);
  });

  it('finds the row holding a position', () => {
    expect(rowIndexAt(rows, 0)).toBe(-1);
    expect(rowIndexAt(rows, 2)).toBe(0);
    expect(rowIndexAt(rows, 7)).toBe(3);
    expect(rowIndexAt(rows, 10)).toBe(5);
    expect(rowIndexAt(rows, 12)).toBe(-1);
  });

  it('gives the cells of a whole wave at its end only', () => {
    expect(rowCellsAt(line, 5)).toEqual([
      { row: 1, col: 0 },
      { row: 1, col: 1 },
    ]);
    expect(rowCellsAt(line, 4)).toEqual([]); // inside the wave
    expect(rowCellsAt(line, 6)).toEqual([]); // a wave of one step
    expect(rowCellsAt(line, 7)).toEqual([]); // a branch
  });

  it('never merges equal wave numbers that are not consecutive', () => {
    expect(moveRows([A(0, 1), branch, A(1, 1)]).map((r) => r.kind)).toEqual(['wave', 'branch', 'wave']);
  });
});

describe('moveRows without waves (fallback)', () => {
  it('gives each placement its own row and groups consecutive candidate steps apart', () => {
    expect(moveRows([e(0), e(1), A(0), A(1), e(2), branch, A(2, undefined, true)])).toEqual([
      { kind: 'candidates', first: 1, last: 2 },
      { kind: 'step', first: 3, last: 3 },
      { kind: 'step', first: 4, last: 4 },
      { kind: 'candidates', first: 5, last: 5 },
      { kind: 'branch', first: 6, last: 6 },
      { kind: 'attempt', first: 7, last: 7 },
    ]);
  });

  it('covers every position of a line exactly once', () => {
    for (const line of [t.steps, (t.steps[2] as Extract<Step, { type: 'branch' }>).steps]) {
      const covered = moveRows(line).flatMap((r) => Array.from({ length: r.last - r.first + 1 }, (_, i) => r.first + i));
      expect(covered).toEqual(Array.from({ length: line.length }, (_, i) => i + 1));
    }
  });

  it('is empty for an empty line', () => {
    expect(moveRows([])).toEqual([]);
  });
});
