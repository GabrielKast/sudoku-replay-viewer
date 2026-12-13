import type { BranchOutcome, Step } from '../model/trace';
import { stepCell } from '../replay/engine';
import type { CandidateChange } from '../replay/candidates';

interface Props {
  position: number;
  last: number;
  step: Step | null;
  /** For candidate steps: digits removed or restored. */
  change: CandidateChange | null;
  onGoTo: (position: number) => void;
}

export function Controls({ position, last, step, change, onGoTo }: Props) {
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
        {describeStep(step, change)}
      </p>
    </div>
  );
}

function describeStep(step: Step | null, change: CandidateChange | null): string {
  if (!step) return 'Grille initiale';
  const { row, col } = stepCell(step);
  const where = `Ligne ${String(row + 1)}, colonne ${String(col + 1)}`;
  switch (step.type) {
    case 'assign':
      return `${where} ← ${String(step.value)}${step.attempt ? ' (essai)' : ''}`;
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

const OUTCOME_TEXT: Record<BranchOutcome, string> = {
  invalid: 'une case sans candidat',
  exhausted: 'toutes les valeurs essayées ensuite ont échoué',
  stopped: 'résolution interrompue',
};

function list(digits: readonly number[] | undefined): string {
  return digits && digits.length > 0 ? digits.join(', ') : 'aucun';
}
