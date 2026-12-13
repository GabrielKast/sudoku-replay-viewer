/** Test trace shared by the replay tests: two failed tries on the main line, the second holding two nested ones. */
import type { Step, Trace } from '../model/trace';

const emptyRow = () => [0, 0, 0, 0, 0, 0, 0, 0, 0];
const puzzle = [[5, 3, 0, 0, 7, 0, 0, 0, 0], ...Array.from({ length: 8 }, emptyRow)];
const branch = (row: number, col: number, value: number, steps: Step[]): Step => ({
  type: 'branch',
  tried: { row, col, value },
  outcome: 'invalid',
  steps,
});

export const t: Trace = {
  version: '1.3',
  puzzle,
  steps: [
    { type: 'assign', row: 0, col: 2, value: 4 },
    branch(0, 3, 6, [
      { type: 'assign', row: 0, col: 5, value: 1 },
      { type: 'eliminateCandidate', row: 0, col: 6, candidates: [] },
    ]),
    branch(0, 3, 2, [
      { type: 'assign', row: 0, col: 5, value: 8 },
      branch(0, 6, 1, [{ type: 'assign', row: 0, col: 7, value: 9 }]),
      branch(0, 6, 9, []),
    ]),
    { type: 'assign', row: 0, col: 3, value: 1, attempt: true },
    { type: 'assign', row: 0, col: 5, value: 2 },
  ],
};

