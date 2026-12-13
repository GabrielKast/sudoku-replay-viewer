/** French labels shared by the UI components. */
import type { BranchOutcome } from '../model/trace';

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
