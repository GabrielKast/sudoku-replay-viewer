/**
 * Data model for a Sudoku resolution trace.
 *
 * This file only describes data. It contains no parsing and no replay logic.
 */

export const GRID_SIZE = 9;
/** Oldest first. 1.0: assignments only. 1.1: adds "unassign". 1.2: adds candidate steps. */
export const SUPPORTED_VERSIONS = ['1.0', '1.1', '1.2'] as const;

/** A cell value: 0 means empty, 1–9 is a digit. */
export type CellValue = number;

/** 9×9 grid of cell values, indexed as grid[row][col]. */
export type Puzzle = readonly (readonly CellValue[])[];

/**
 * A resolution event, discriminated on `type`.
 *
 * Later versions may add other kinds (contradiction, …).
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

/**
 * Sets the candidates of an empty cell without placing a digit (v1.2).
 * `candidates` is the full list remaining after the step, not a difference:
 * "eliminateCandidate" when the solver narrows it, "restoreCandidate" when it
 * widens it again (typically on backtracking). Only valid on a cell that is
 * empty at that point of the replay.
 */
export interface CandidatesStep {
  readonly type: 'eliminateCandidate' | 'restoreCandidate';
  readonly row: number;
  readonly col: number;
  /** Distinct digits 1–9, sorted. May be empty. */
  readonly candidates: readonly CellValue[];
}

export type Step = AssignStep | UnassignStep | CandidatesStep;
export type StepType = Step['type'];

export interface Trace {
  readonly version: string;
  readonly puzzle: Puzzle;
  readonly steps: readonly Step[];
}
