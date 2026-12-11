import type { Step } from '../model/trace';

interface Props {
  position: number;
  last: number;
  step: Step | null;
  onGoTo: (position: number) => void;
}

export function Controls({ position, last, step, onGoTo }: Props) {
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
        {step
          ? `Ligne ${step.row + 1}, colonne ${step.col + 1} ← ${step.value}`
          : 'Grille initiale'}
      </p>
    </div>
  );
}
