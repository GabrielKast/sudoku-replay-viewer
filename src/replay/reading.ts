/**
 * Reading order: every position of a trace, main line and branches, in the
 * order the "Tout dérouler" mode plays them. Pure; it only walks the trace's
 * structure and never looks at Sudoku rules.
 *
 * On reaching a branch step [p], the order shows it, then enters it ([p, 0],
 * [p, 1], …, nested branches the same way), and once the branch is done goes
 * on with [p + 1] on the line that holds it:
 *   … [83] [84] [84, 0] [84, 1] … [84, 51] [85] …
 */
import type { Step, Trace } from '../model/trace';
import { isAttempt } from './attempts';
import type { Path } from './engine';

/** A stretch of the reading order spent inside one branch, from its [..., 0] to its last position. */
export interface BranchSpan {
  readonly start: number;
  readonly end: number;
  /** 1 for a branch of the main line, 2 for a branch inside it, and so on. */
  readonly depth: number;
}

export interface ReadingOrder {
  /** Every valid path, in reading order. paths[0] is [0]. */
  readonly paths: readonly Path[];
  /** Index of a valid (clamped) path in `paths`. */
  indexOf(path: Path): number;
  /** One span per branch, in order of their start. */
  readonly spans: readonly BranchSpan[];
  /** Indices of the positions whose step is an attempt (a branch step, or an assign marked `attempt`). */
  readonly stops: readonly number[];
}

/** Text key of a path, e.g. "84.12". */
export const pathKey = (path: Path): string => path.join('.');

export function readingOrder(trace: Trace): ReadingOrder {
  const paths: Path[] = [];
  const spans: BranchSpan[] = [];
  const stops: number[] = [];

  const walk = (line: readonly Step[], prefix: readonly number[]) => {
    for (let p = 0; p <= line.length; p++) {
      const here = [...prefix, p];
      paths.push(here);
      const step = line[p - 1];
      if (isAttempt(step)) stops.push(paths.length - 1);
      if (step?.type === 'branch') {
        const start = paths.length;
        walk(step.steps, here);
        spans.push({ start, end: paths.length - 1, depth: here.length });
      }
    }
  };
  walk(trace.steps, []);
  spans.sort((a, b) => a.start - b.start);

  const index = new Map(paths.map((p, i) => [pathKey(p), i]));
  return {
    paths,
    spans,
    stops,
    indexOf: (path) => index.get(pathKey(path)) ?? 0,
  };
}

/**
 * The first position after the innermost branch `path` is in, i.e. where
 * reading goes on once that branch is skipped. Null on the main line, or when
 * nothing follows the branch.
 */
export function afterBranch(order: ReadingOrder, path: Path): number | null {
  if (path.length < 2) return null;
  const i = order.indexOf(path);
  // The innermost branch holding the path: the one at its depth that contains its index.
  const span = order.spans.find((s) => s.depth === path.length - 1 && s.start <= i && i <= s.end);
  if (!span || span.end + 1 >= order.paths.length) return null;
  return span.end + 1;
}
