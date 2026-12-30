/**
 * Candidates for display: the digits not yet used in a cell's row, column and 3×3 block.
 *
 * A cell shows only the candidates the trace gave it: an empty cell the trace has said
 * nothing about yet shows none (user decision), so the starting grid holds only its
 * given digits. The free digits are still used, as a deliberate exception to the spec's
 * "no candidate computation" rule decided by the user, by version 2 of the display (see
 * `MASK_CONFLICTING_CANDIDATES`). It reads the grid as shown; it never places a digit and
 * never changes the replay.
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
 * Feature switch, hard-coded. How a cell shows the candidate list the trace gave it:
 * - false (version 1, default): the trace's list as is, even if one of its digits is
 *   already placed in the cell's row, column or block. The trace must eliminate it.
 * - true (version 2): the trace's list minus digits already placed in the cell's row,
 *   column or block, so conflicting candidates are hidden and the trace only needs to
 *   carry real deductions (what `tools/norvig_trace.py --candidates` produces).
 * Cells the trace gave no list show no candidates in both versions.
 */
export const MASK_CONFLICTING_CANDIDATES = false;

/**
 * The candidates to show in a cell: none if it holds a digit; the trace's own list
 * when it gave one (even an empty list), filtered as set by `mask`; otherwise none.
 */
export function displayCandidates(
  grid: Grid,
  row: number,
  col: number,
  mask: boolean = MASK_CONFLICTING_CANDIDATES,
): readonly number[] {
  const cell: Cell | undefined = grid[row]?.[col];
  if (!cell || cell.value !== 0) return [];
  const listed = cell.candidates;
  if (!listed) return [];
  return mask ? freeDigits(grid, row, col).filter((d) => listed.includes(d)) : listed;
}

/** Digits a candidate step took away from, or gave back to, the cell it targets. */
export interface CandidateChange {
  readonly removed: readonly number[];
  readonly added: readonly number[];
}

/**
 * For an eliminateCandidate / restoreCandidate step, compares the cell's displayed
 * candidates before and after the step. Display only; null for other steps. A cell the
 * trace gave no list yet counts as having every digit (shown through `mask`), so its
 * first elimination shows what the step took away from 1 to 9.
 */
export function candidateChange(
  before: Grid,
  step: Step | null,
  mask: boolean = MASK_CONFLICTING_CANDIDATES,
): CandidateChange | null {
  if (!step || (step.type !== 'eliminateCandidate' && step.type !== 'restoreCandidate')) return null;
  const listed = before[step.row]?.[step.col]?.candidates ?? null;
  const previous = listed
    ? displayCandidates(before, step.row, step.col, mask)
    : mask
      ? freeDigits(before, step.row, step.col)
      : [...DIGITS];
  // The step places no digit, so the cell's free digits are the same before and after it.
  const after = mask
    ? freeDigits(before, step.row, step.col).filter((d) => step.candidates.includes(d))
    : step.candidates;
  return {
    removed: previous.filter((d) => !after.includes(d)),
    added: after.filter((d) => !previous.includes(d)),
  };
}
