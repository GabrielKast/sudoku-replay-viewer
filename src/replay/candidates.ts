/**
 * Candidates for display: the digits not yet used in a cell's row, column and 3×3 block.
 *
 * Deliberate exception to the spec's "no candidate computation" rule, decided by the
 * user: it only fills in empty cells the trace gave no candidates for. It reads the
 * grid as shown; it never places a digit and never changes the replay.
 */
import type { Step } from '../model/trace';
import type { Cell, Grid } from './engine';

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** Digits absent from the row, column and block of (row, col), in ascending order. */
export function freeDigits(grid: Grid, row: number, col: number): number[] {
  const used = new Set<number>();
  const top = row - (row % 3);
  const left = col - (col % 3);
  for (let i = 0; i < 9; i++) {
    used.add(grid[row]?.[i]?.value ?? 0);
    used.add(grid[i]?.[col]?.value ?? 0);
    used.add(grid[top + Math.floor(i / 3)]?.[left + (i % 3)]?.value ?? 0);
  }
  return DIGITS.filter((d) => !used.has(d));
}

/**
 * The candidates to show in a cell: none if it holds a digit; otherwise the free digits
 * of its row, column and block, narrowed to the trace's own list when it gave one
 * (even an empty list). A digit already placed in the cell's row, column or block is
 * never shown, so the trace only needs to carry real deductions.
 */
export function displayCandidates(grid: Grid, row: number, col: number): readonly number[] {
  const cell: Cell | undefined = grid[row]?.[col];
  if (!cell || cell.value !== 0) return [];
  const free = freeDigits(grid, row, col);
  const listed = cell.candidates;
  return listed ? free.filter((d) => listed.includes(d)) : free;
}

/** Digits a candidate step took away from, or gave back to, the cell it targets. */
export interface CandidateChange {
  readonly removed: readonly number[];
  readonly added: readonly number[];
}

/**
 * For an eliminateCandidate / restoreCandidate step, compares the cell's displayed
 * candidates before the step with the step's list. Display only; null for other steps.
 */
export function candidateChange(before: Grid, step: Step | null): CandidateChange | null {
  if (!step || (step.type !== 'eliminateCandidate' && step.type !== 'restoreCandidate')) return null;
  const previous = displayCandidates(before, step.row, step.col);
  // The step places no digit, so the cell's free digits are the same before and after it.
  const after = freeDigits(before, step.row, step.col).filter((d) => step.candidates.includes(d));
  return {
    removed: previous.filter((d) => !after.includes(d)),
    added: after.filter((d) => !previous.includes(d)),
  };
}
