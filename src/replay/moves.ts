/**
 * The move list: one line of steps cut into rows, like the moves of a chess
 * game. Display only: rows are read from the trace's own structure (branch
 * steps, assigns marked `attempt`, and the solver's `wave` numbers); nothing
 * here guesses which steps belong together.
 *
 * Positions follow the engine: on a line, position p is the grid after step p
 * (steps are numbered from 1). A row covers the positions `first`..`last`;
 * clicking it shows the grid at `last`, i.e. with the whole row applied.
 */
import type { Step } from '../model/trace';

export type MoveRow =
  /** Consecutive steps of the line with the same `wave`: one moment of the solver. */
  | { readonly kind: 'wave'; readonly wave: number; readonly first: number; readonly last: number }
  /** Without `wave`: consecutive candidate steps, grouped on their own (never under a placement). */
  | { readonly kind: 'candidates'; readonly first: number; readonly last: number }
  /** Without `wave`: one assign or unassign. */
  | { readonly kind: 'step'; readonly first: number; readonly last: number }
  /** An assign marked `attempt` (a guess that worked): always its own row. */
  | { readonly kind: 'attempt'; readonly first: number; readonly last: number }
  /** A failed try (branch step): its own line can be unfolded. */
  | { readonly kind: 'branch'; readonly first: number; readonly last: number };

export type MoveRowKind = MoveRow['kind'];

const isCandidateStep = (s: Step) => s.type === 'eliminateCandidate' || s.type === 'restoreCandidate';

/** Cuts a line into rows, in order. Every position from 1 to steps.length is in exactly one row. */
export function moveRows(line: readonly Step[]): MoveRow[] {
  const rows: MoveRow[] = [];
  line.forEach((step, i) => {
    const p = i + 1;
    const previous = rows.at(-1);
    const extends_ = previous !== undefined && previous.last === p - 1;
    if (step.type === 'branch') {
      rows.push({ kind: 'branch', first: p, last: p });
    } else if (step.type === 'assign' && step.attempt) {
      rows.push({ kind: 'attempt', first: p, last: p });
    } else if (step.wave !== undefined) {
      if (extends_ && previous.kind === 'wave' && previous.wave === step.wave) {
        rows[rows.length - 1] = { ...previous, last: p };
      } else {
        rows.push({ kind: 'wave', wave: step.wave, first: p, last: p });
      }
    } else if (isCandidateStep(step)) {
      if (extends_ && previous.kind === 'candidates') rows[rows.length - 1] = { ...previous, last: p };
      else rows.push({ kind: 'candidates', first: p, last: p });
    } else {
      rows.push({ kind: 'step', first: p, last: p });
    }
  });
  return rows;
}

/** Index of the row holding `position` (1 or more), or -1 (position 0, or out of range). */
export function rowIndexAt(rows: readonly MoveRow[], position: number): number {
  return rows.findIndex((r) => r.first <= position && position <= r.last);
}

/**
 * The cells a whole row changed, when `position` is the end of a row of several
 * steps (a wave or a run of candidate steps shown as one move); [] otherwise.
 */
export function rowCellsAt(line: readonly Step[], position: number): { row: number; col: number }[] {
  const rows = moveRows(line);
  const row = rows[rowIndexAt(rows, position)];
  if (!row || row.last !== position || row.first === row.last) return [];
  return line.slice(row.first - 1, row.last).flatMap((s) => (s.type === 'branch' ? [] : [{ row: s.row, col: s.col }]));
}

/** What a group of steps did, for its one-line summary. */
export interface RowSummary {
  /** Assign and unassign steps, in order. */
  readonly cells: readonly Step[];
  readonly eliminations: number;
  readonly restorations: number;
}

/** Summary of the steps first..last of a line. */
export function summarize(line: readonly Step[], row: MoveRow): RowSummary {
  const steps = line.slice(row.first - 1, row.last);
  return {
    cells: steps.filter((s) => s.type === 'assign' || s.type === 'unassign'),
    eliminations: steps.filter((s) => s.type === 'eliminateCandidate').length,
    restorations: steps.filter((s) => s.type === 'restoreCandidate').length,
  };
}
