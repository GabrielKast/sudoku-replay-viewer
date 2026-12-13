/**
 * Replay engine: pure functions that turn a trace and a position into a grid.
 *
 * Position 0 is the initial puzzle; position N (= steps.length) is the final grid.
 * The state at position n is always rebuilt from the initial puzzle plus
 * steps[0..n-1], so navigation is deterministic and exactly reversible.
 * Nothing here knows about Sudoku rules or tries to solve anything.
 */
import type { Puzzle, Step, Trace } from '../model/trace';

export interface Cell {
  readonly value: number; // 0 = empty
  readonly given: boolean; // part of the initial puzzle
  /**
   * Candidates given by the trace (unassign and candidate steps); [] means "none left".
   * null means the trace said nothing about this cell's candidates.
   */
  readonly candidates: readonly number[] | null;
}

export type Grid = readonly (readonly Cell[])[];

export function initialGrid(puzzle: Puzzle): Grid {
  return puzzle.map((row) => row.map((value) => ({ value, given: value !== 0, candidates: null })));
}

/** Returns a new grid with one step applied. The input grid is not modified. */
export function applyStep(grid: Grid, step: Step): Grid {
  switch (step.type) {
    case 'assign':
      return setCell(grid, step.row, step.col, {
        value: step.value,
        given: false,
        candidates: null,
      });
    case 'unassign':
    case 'eliminateCandidate':
    case 'restoreCandidate':
      return setCell(grid, step.row, step.col, {
        value: 0,
        given: false,
        candidates: step.candidates,
      });
    case 'branch':
      // A failed attempt changes nothing on the line that holds it.
      return grid;
  }
}

/** The cell a step is about: its own cell, or the cell a branch tries. */
export function stepCell(step: Step): { readonly row: number; readonly col: number } {
  return step.type === 'branch' ? step.tried : step;
}

function setCell(grid: Grid, row: number, col: number, cell: Cell): Grid {
  return grid.map((cells, r) => (r !== row ? cells : cells.map((old, c) => (c === col ? cell : old))));
}

/** Number of positions after the initial one, i.e. the last valid position. */
export function lastPosition(trace: Trace): number {
  return trace.steps.length;
}

/** Clamps any number to a valid position in [0, steps.length]. */
export function clampPosition(trace: Trace, position: number): number {
  if (!Number.isFinite(position)) return 0;
  return Math.min(Math.max(Math.trunc(position), 0), lastPosition(trace));
}

/** The grid after applying the first `position` steps. */
export function gridAt(trace: Trace, position: number): Grid {
  const n = clampPosition(trace, position);
  let grid = initialGrid(trace.puzzle);
  for (let i = 0; i < n; i++) {
    grid = applyStep(grid, trace.steps[i]!);
  }
  return grid;
}

/** The step that produced the grid at `position`, or null at position 0. */
export function stepAt(trace: Trace, position: number): Step | null {
  const n = clampPosition(trace, position);
  return n === 0 ? null : trace.steps[n - 1]!;
}
