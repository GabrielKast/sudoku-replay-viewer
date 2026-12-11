/**
 * Data model for a Sudoku resolution trace.
 *
 * This file only describes data. It contains no parsing and no replay logic.
 */

export const GRID_SIZE = 9;
/** 1.0: assignments only. 1.1: adds "unassign". */
export const SUPPORTED_VERSIONS = ['1.0', '1.1'] as const;

/** A cell value: 0 means empty, 1–9 is a digit. */
export type CellValue = number;

/** 9×9 grid of cell values, indexed as grid[row][col]. */
export type Puzzle = readonly (readonly CellValue[])[];

/**
 * A resolution event, discriminated on `type`.
 *
 * Later versions may add other kinds (candidate elimination, contradiction).
 * Add them as new members of the `Step` union, each with its own `type`.
 */

/** Puts a digit in an empty cell. */
export interface AssignStep {
  readonly type: 'assign';
  readonly row: number;
  readonly col: number;
  readonly value: CellValue;
}

/**
 * Empties a cell (solver backtracking) and shows the given candidates in it.
 * Candidates come from the trace as-is; the viewer never computes them.
 */
export interface UnassignStep {
  readonly type: 'unassign';
  readonly row: number;
  readonly col: number;
  /** Distinct digits 1–9, sorted. May be empty. */
  readonly candidates: readonly CellValue[];
}

export type Step = AssignStep | UnassignStep;

export interface Trace {
  readonly version: string;
  readonly puzzle: Puzzle;
  readonly steps: readonly Step[];
}
