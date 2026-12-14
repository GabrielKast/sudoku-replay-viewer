import type { Step } from '../model/trace';
import { stepCell } from '../replay/engine';
import { OUTCOME_TEXT } from './labels';
import type { CandidateChange } from '../replay/candidates';

interface Props {
  /** Position on the current line (the main line, or the variation the replay is in). */
  position: number;
  /** Number of steps of the current line. */
  last: number;
  /** Goes to a position on the current line. */
  onGoTo: (position: number) => void;
  step: Step | null;
  /** For candidate steps: digits removed or restored. */
  change: CandidateChange | null;
  /** At position 0 of the current line (inside a variation: its tried digit just placed). */
  atLineStart: boolean;
  /** For an assign marked attempt: values that failed in the same cell just before it. */
  failedBefore: readonly number[];
}

export function Controls({ position, last, onGoTo, step, change, atLineStart, failedBefore }: Props) {
  const atStart = position === 0;
  const atEnd = position === last;

  return (
    <div className="controls">
      <div className="buttons">
        <button onClick={() => onGoTo(0)} disabled={atStart} title="Début (Home)">
          ⏮ Début
        </button>
        <button onClick={() => onGoTo(position - 1)} disabled={atStart} title="Précédent (←)">
          ◀ Précédent
        </button>
        <button onClick={() => onGoTo(position + 1)} disabled={atEnd} title="Suivant (→)">
          Suivant ▶
        </button>
        <button onClick={() => onGoTo(last)} disabled={atEnd} title="Fin (End)">
          Fin ⏭
        </button>
      </div>


      <input
        type="range"
        min={0}
        max={last}
        value={position}
        onChange={(e) => onGoTo(Number(e.target.value))}
        aria-label="Aller à l'étape"
        disabled={last === 0}
      />

      <p className="progress" aria-live="polite">
        Étape {position} / {last}
      </p>
      <p className="step-info">
        {describeStep(step, change, atLineStart, failedBefore)}
      </p>
    </div>
  );
}

/** `atStart`: position 0 of the line, where a branch's step is the branch itself (its tried digit just placed). */
function describeStep(
  step: Step | null,
  change: CandidateChange | null,
  atStart: boolean,
  failedBefore: readonly number[],
): string {
  if (!step) return 'Grille initiale';
  const { row, col } = stepCell(step);
  const where = `Ligne ${String(row + 1)}, colonne ${String(col + 1)}`;
  if (atStart && step.type === 'branch') return `${where} ← ${String(step.tried.value)} (valeur essayée)`;
  switch (step.type) {
    case 'assign':
      return `${where} ← ${String(step.value)}${step.attempt ? attemptNote(failedBefore) : ''}`;
    case 'branch':
      return `Essai raté : ${where} = ${String(step.tried.value)} (${OUTCOME_TEXT[step.outcome]})`;
    case 'unassign':
      return step.candidates.length > 0
        ? `${where} effacée (candidats : ${step.candidates.join(', ')})`
        : `${where} effacée (aucun candidat)`;
    case 'eliminateCandidate':
      return `${where} : élimine ${list(change?.removed)} → candidats ${list(step.candidates)}`;
    case 'restoreCandidate':
      return `${where} : rétablit ${list(change?.added)} → candidats ${list(step.candidates)}`;
  }
}

function attemptNote(failed: readonly number[]): string {
  if (failed.length === 0) return ' (essai réussi)';
  return ` (essai réussi, après l'échec de ${failed.join(', ')})`;
}

function list(digits: readonly number[] | undefined): string {
  return digits && digits.length > 0 ? digits.join(', ') : 'aucun';
}
