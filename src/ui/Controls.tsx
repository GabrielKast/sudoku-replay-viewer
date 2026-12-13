import type { BranchOutcome, BranchStep, Step } from '../model/trace';
import { stepCell } from '../replay/engine';
import type { CandidateChange } from '../replay/candidates';

interface Props {
  /** Position on the current line (the main line, or the branch the replay is in). */
  position: number;
  /** Number of steps of the current line. */
  last: number;
  step: Step | null;
  /** For candidate steps: digits removed or restored. */
  change: CandidateChange | null;
  /** Goes to a position on the current line. */
  onGoTo: (position: number) => void;
  /** The branches the replay is in, outermost first. */
  branches: readonly BranchStep[];
  /** Enter / leave controls, for traces with branches (null otherwise); a null action is disabled. */
  variations: { onEnter: (() => void) | null; onExit: (() => void) | null } | null;
}

export function Controls({ position, last, step, change, onGoTo, branches, variations }: Props) {
  const inside = branches.at(-1);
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

      {variations && (
        <div className="buttons">
          <button onClick={variations.onEnter ?? undefined} disabled={!variations.onEnter} title="Entrer dans l'essai (↓)">
            ↳ Entrer dans l'essai
          </button>
          <button onClick={variations.onExit ?? undefined} disabled={!variations.onExit} title="Sortir de l'essai (↑)">
            ↰ Sortir de l'essai
          </button>
        </div>
      )}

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
        {inside && ` dans l'essai ${cellName(inside.tried)} = ${String(inside.tried.value)}`}
        {branches.length > 1 && ` (profondeur ${String(branches.length)})`}
      </p>
      <p className="step-info">
        {describeStep(step, change, position === 0)}
      </p>
    </div>
  );
}

/** Short cell name, counted from 1: L1C3 is row 1, column 3. */
function cellName({ row, col }: { row: number; col: number }): string {
  return `L${String(row + 1)}C${String(col + 1)}`;
}

/** `atStart`: position 0 of the line, where a branch's step is the branch itself (its tried digit just placed). */
function describeStep(step: Step | null, change: CandidateChange | null, atStart: boolean): string {
  if (!step) return 'Grille initiale';
  const { row, col } = stepCell(step);
  const where = `Ligne ${String(row + 1)}, colonne ${String(col + 1)}`;
  if (atStart && step.type === 'branch') return `${where} ← ${String(step.tried.value)} (valeur essayée)`;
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
