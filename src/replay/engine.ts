/**
 * Replay engine: pure functions that turn a trace and a position into a grid.
 *
 * On a line of steps, position 0 is the grid at the start of the line and
 * position N (= steps.length) the grid after its last step. Since v1.3 a line
 * may hold branch steps (failed attempts), each with a line of its own, so a
 * position is a path: see `Path`. The state at a path is always rebuilt from
 * the initial puzzle, so navigation is deterministic and exactly reversible.
 * Nothing here knows about Sudoku rules or tries to solve anything.
 */
import type { BranchStep, Puzzle, Step, Trace } from '../model/trace';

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

/** Number of positions after the initial one on the main line, i.e. its last valid position. */
export function lastPosition(trace: Trace): number {
  return trace.steps.length;
}

/** Clamps any number to a valid position of the main line, in [0, steps.length]. */
export function clampPosition(trace: Trace, position: number): number {
  return clampIndex(position, lastPosition(trace));
}

/** The grid after applying the first `position` steps of the main line. */
export function gridAt(trace: Trace, position: number): Grid {
  return gridAtPath(trace, [position]);
}

/** The main-line step that produced the grid at `position`, or null at position 0. */
export function stepAt(trace: Trace, position: number): Step | null {
  return stepAtPath(trace, [position]);
}

/*
 * Positions in variations (v1.3).
 *
 * A Path is a list of numbers, one per line, from the main line down. Each
 * number means "after that many steps of this line". Every number but the
 * last must land on a branch step, which the next number then enters:
 * - [84]: main line after 84 steps (if step 84 is a branch, the grid is the
 *   one after step 83: a branch changes nothing on its line);
 * - [84, 0]: inside that branch, its tried digit placed, no inner step yet;
 * - [84, 12]: inside it, after 12 of its own steps;
 * - [84, 20, 3]: inside the branch that is step 20 of branch 84, after 3 steps.
 * In a page link it is written with dots: 84.12.
 */
export type Path = readonly number[];

function clampIndex(n: number, max: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(Math.max(Math.trunc(n), 0), max);
}

/** The step a line position ends on, if it is a branch. */
function branchAt(line: readonly Step[], position: number): BranchStep | null {
  const step = position > 0 ? line[position - 1] : undefined;
  return step?.type === 'branch' ? step : null;
}

/**
 * The nearest valid path: each number is clamped to its line, and the path
 * stops at the first number that does not land on a branch. An empty path is [0].
 */
export function clampPath(trace: Trace, path: Path): Path {
  const result: number[] = [];
  let line = trace.steps;
  for (const n of path.length > 0 ? path : [0]) {
    const p = clampIndex(n, line.length);
    result.push(p);
    if (result.length === path.length) break;
    const branch = branchAt(line, p);
    if (!branch) break;
    line = branch.steps;
  }
  return result;
}

/** The branches a (clamped) path has entered, outermost first. [] on the main line. */
export function branchesOn(trace: Trace, path: Path): BranchStep[] {
  const clamped = clampPath(trace, path);
  const branches: BranchStep[] = [];
  let line = trace.steps;
  for (const p of clamped.slice(0, -1)) {
    const branch = branchAt(line, p)!;
    branches.push(branch);
    line = branch.steps;
  }
  return branches;
}

/** The line of steps a (clamped) path's last number moves along. */
export function lineAt(trace: Trace, path: Path): readonly Step[] {
  return branchesOn(trace, path).at(-1)?.steps ?? trace.steps;
}

/** The grid at a (clamped) path: the puzzle, then each line's steps, with each entered branch's tried digit placed. */
export function gridAtPath(trace: Trace, path: Path): Grid {
  const clamped = clampPath(trace, path);
  let grid = initialGrid(trace.puzzle);
  let line = trace.steps;
  clamped.forEach((p, depth) => {
    for (let i = 0; i < p; i++) grid = applyStep(grid, line[i]!);
    if (depth === clamped.length - 1) return;
    const branch = branchAt(line, p)!;
    const { row, col, value } = branch.tried;
    grid = setCell(grid, row, col, { value, given: false, candidates: null });
    line = branch.steps;
  });
  return grid;
}

/**
 * The step that produced the grid at a (clamped) path: the last step played on
 * its line; at the start of a branch ([…, 0]), the branch itself (its tried
 * digit was just placed); null at the start of the main line.
 */
export function stepAtPath(trace: Trace, path: Path): Step | null {
  const clamped = clampPath(trace, path);
  const p = clamped.at(-1)!;
  if (p > 0) return lineAt(trace, clamped)[p - 1]!;
  return branchesOn(trace, clamped).at(-1) ?? null;
}

/** The path entering the branch a path ends on ([…, n, 0]), or null if it does not end on a branch. */
export function enterPath(trace: Trace, path: Path): Path | null {
  const clamped = clampPath(trace, path);
  return branchAt(lineAt(trace, clamped), clamped.at(-1)!) ? [...clamped, 0] : null;
}

/** The path leaving the current branch, back on the branch step in its line; null on the main line. */
export function exitPath(trace: Trace, path: Path): Path | null {
  const clamped = clampPath(trace, path);
  return clamped.length > 1 ? clamped.slice(0, -1) : null;
}
