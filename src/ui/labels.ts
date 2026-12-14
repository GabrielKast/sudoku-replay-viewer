/** French labels shared by the UI components. */
import type { BranchOutcome, Step } from '../model/trace';

/** Short cell name, counted from 1: L1C3 is row 1, column 3. */
export function cellName({ row, col }: { row: number; col: number }): string {
  return `L${String(row + 1)}C${String(col + 1)}`;
}

/** Why a try failed, as the trace states it. */
export const OUTCOME_TEXT: Record<BranchOutcome, string> = {
  invalid: 'une case sans candidat',
  exhausted: 'toutes les valeurs essayées ensuite ont échoué',
  stopped: 'résolution interrompue',
};

/** One step in a few words, for the move list: "L3C4 ← 5", "L3C4 effacée", "L3C4 : candidats 2, 9". */
export function shortStep(step: Step): string {
  switch (step.type) {
    case 'assign':
      return `${cellName(step)} ← ${String(step.value)}`;
    case 'unassign':
      return `${cellName(step)} effacée`;
    case 'eliminateCandidate':
    case 'restoreCandidate':
      return `${cellName(step)} : ${step.type === 'restoreCandidate' ? 'rétablit, ' : ''}candidats ${
        step.candidates.length > 0 ? step.candidates.join(', ') : 'aucun'
      }`;
    case 'branch':
      return `${cellName(step.tried)} = ${String(step.tried.value)}`;
  }
}
