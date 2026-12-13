/**
 * The solver's attempts as the trace states them: which guesses are in force at
 * a position, which tries failed before a guess, where the attempts are.
 * Display only: it reads the trace's structure (branch steps and assigns marked
 * `attempt`), never Sudoku rules, and never decides anything about the solve.
 */
import type { BranchOutcome, Step, Trace } from '../model/trace';
import { clampPath, type Path } from './engine';

/** A guess in force at a position: a main-line attempt that worked, or a failed try the replay is inside. */
export interface Guess {
  readonly row: number;
  readonly col: number;
  readonly value: number;
  /** The branch's outcome for a failed try; null for an attempt that worked. */
  readonly failed: BranchOutcome | null;
}

/**
 * The guesses in force at a (clamped) path, outermost first: on each line,
 * the assigns marked `attempt` already played, then the try of the branch the
 * path enters, if any. Its length is the depth of the position.
 */
export function guessesAt(trace: Trace, path: Path): Guess[] {
  const clamped = clampPath(trace, path);
  const guesses: Guess[] = [];
  let line = trace.steps;
  clamped.forEach((p, depth) => {
    const entering = depth < clamped.length - 1;
    // When entering, step p is the branch itself: only the steps before it count.
    const played = entering ? p - 1 : p;
    for (const step of line.slice(0, played)) {
      if (step.type === 'assign' && step.attempt) {
        guesses.push({ row: step.row, col: step.col, value: step.value, failed: null });
      }
    }
    const branch = line[p - 1];
    if (entering && branch?.type === 'branch') {
      guesses.push({ ...branch.tried, failed: branch.outcome });
      line = branch.steps;
    }
  });
  return guesses;
}

/**
 * Values that failed in the same cell just before step `index` of a line:
 * walks back over the branch steps right before it, keeping those that tried
 * that cell. For "L1C3 ← 9 (après l'échec de 6)".
 */
export function failedBefore(line: readonly Step[], index: number): number[] {
  const step = line[index];
  if (!step || step.type === 'branch') return [];
  const values: number[] = [];
  for (let i = index - 1; i >= 0; i--) {
    const previous = line[i]!;
    if (previous.type !== 'branch') break;
    if (previous.tried.row === step.row && previous.tried.col === step.col) values.unshift(previous.tried.value);
  }
  return values;
}

/** Number of branch steps (failed tries) in a line, nested ones included. */
export function countBranches(line: readonly Step[]): number {
  return line.reduce((n, s) => (s.type === 'branch' ? n + 1 + countBranches(s.steps) : n), 0);
}

/** Positions of a line whose step is an attempt (position p ends on step p). */
export function lineStops(line: readonly Step[]): number[] {
  return line.flatMap((s, i) => (isAttempt(s) ? [i + 1] : []));
}

/** The first stop after `position`, or null. Stops are in increasing order. */
export const nextStop = (stops: readonly number[], position: number): number | null =>
  stops.find((s) => s > position) ?? null;

/** The last stop before `position`, or null. Stops are in increasing order. */
export function previousStop(stops: readonly number[], position: number): number | null {
  let found: number | null = null;
  for (const s of stops) if (s < position) found = s;
  return found;
}

/** Whether a step is an attempt: a failed try (branch) or a guess that worked (assign marked `attempt`). */
export const isAttempt = (step: Step | undefined): boolean =>
  step?.type === 'branch' || (step?.type === 'assign' && step.attempt === true);
