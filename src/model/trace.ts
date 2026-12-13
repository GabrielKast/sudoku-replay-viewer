/**
 * Data model for a Sudoku resolution trace.
 *
 * This file only describes data. It contains no parsing and no replay logic.
 */

export const GRID_SIZE = 9;
/**
 * Oldest first. 1.0: assignments only. 1.1: adds "unassign". 1.2: adds candidate steps.
 * 1.3: adds "branch" steps (failed attempts, as nested variations), "attempt", "wave" and "result".
 */
export const SUPPORTED_VERSIONS = ['1.0', '1.1', '1.2', '1.3'] as const;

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

/** Optional label of the steps that act on one cell (v1.3). Display only. */
export interface Waved {
  /** Wave number, 1 or more, counted along the step's line; it restarts at 1 in each branch. */
  readonly wave?: number;
}

/** Puts a digit in an empty cell. */
export interface AssignStep extends Waved {
  readonly type: 'assign';
  readonly row: number;
  readonly col: number;
  readonly value: CellValue;
  /** v1.3: the digit is a guess that worked (an attempt on the main line), not a deduction. Display only. */
  readonly attempt?: true;
}

/**
 * Empties a cell (solver backtracking) and shows the given candidates in it.
 * Candidates come from the trace as-is; the viewer never computes them.
 */
export interface UnassignStep extends Waved {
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
export interface CandidatesStep extends Waved {
  readonly type: 'eliminateCandidate' | 'restoreCandidate';
  readonly row: number;
  readonly col: number;
  /** Distinct digits 1–9, sorted. May be empty. */
  readonly candidates: readonly CellValue[];
}

/** The cell and digit a branch tries. */
export interface Attempt {
  readonly row: number;
  readonly col: number;
  readonly value: CellValue;
}

/**
 * Why a branch failed. "invalid": a cell was left with no candidate. "exhausted":
 * it reached calm and every value tried inside it failed. "stopped": the solve
 * ended inside it (limit reached or interrupted). Display only: never checked.
 */
export type BranchOutcome = 'invalid' | 'exhausted' | 'stopped';

/**
 * A failed attempt (v1.3), as a variation hanging off its line. It counts as one
 * step of that line but changes nothing on it: the next step of the line applies
 * to the grid before the branch. Its own `steps` start from that grid with
 * `tried` placed (the tried digit is not repeated as an assign), and may hold
 * nested branches. In JSON, `tried` is the field "try".
 */
export interface BranchStep {
  readonly type: 'branch';
  readonly tried: Attempt;
  readonly outcome: BranchOutcome;
  readonly steps: readonly Step[];
}

/** Steps that act on one cell. */
export type CellStep = AssignStep | UnassignStep | CandidatesStep;
export type Step = CellStep | BranchStep;
export type StepType = Step['type'];

/** How the whole solve ended (v1.3, optional). Display only. */
export type TraceResult = 'solved' | 'noSolution' | 'stopped';

export interface Trace {
  readonly version: string;
  readonly puzzle: Puzzle;
  /** The main line: the winning path, with failed attempts as branch steps. */
  readonly steps: readonly Step[];
  readonly result?: TraceResult;
}
