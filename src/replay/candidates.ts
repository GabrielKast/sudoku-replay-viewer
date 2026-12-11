/**
 * Candidates for display: the digits not yet used in a cell's row, column and 3×3 block.
 *
 * Deliberate exception to the spec's "no candidate computation" rule, decided by the
 * user: it only fills in empty cells the trace gave no candidates for. It reads the
 * grid as shown; it never places a digit and never changes the replay.
 */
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
 * The candidates to show in a cell: none if it holds a digit, the trace's own
 * candidates if it has some, otherwise the free digits of its row, column and block.
 */
export function displayCandidates(grid: Grid, row: number, col: number): readonly number[] {
  const cell: Cell | undefined = grid[row]?.[col];
  if (!cell || cell.value !== 0) return [];
  return cell.candidates.length > 0 ? cell.candidates : freeDigits(grid, row, col);
}
