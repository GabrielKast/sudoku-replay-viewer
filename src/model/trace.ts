/**
 * Data model for a Sudoku resolution trace.
 *
 * This file only describes data. It contains no parsing and no replay logic.
 */

export const GRID_SIZE = 9;
export const SUPPORTED_VERSIONS = ['1.0'] as const;

/** A cell value: 0 means empty, 1–9 is a digit. */
export type CellValue = number;

/** 9×9 grid of cell values, indexed as grid[row][col]. */
export type Puzzle = readonly (readonly CellValue[])[];

/**
 * A resolution event. v1 only has assignments.
 *
 * Later versions may add other kinds (candidate elimination, contradiction,
 * backtrack). Add them as new members of this union, each with its own `type`.
 */
export interface AssignStep {
  readonly type: 'assign';
  readonly row: number;
  readonly col: number;
  readonly value: CellValue;
}

export type Step = AssignStep;

export interface Trace {
  readonly version: string;
  readonly puzzle: Puzzle;
  readonly steps: readonly Step[];
}
