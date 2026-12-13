import type { BranchStep, TraceResult } from '../model/trace';
import type { Guess } from '../replay/attempts';
import { cellName, OUTCOME_TEXT } from './labels';

interface Props {
  /** Guesses in force at this position, outermost first (see guessesAt). */
  guesses: readonly Guess[];
  /** The failed try the replay is inside, or null on the main line. */
  inside: BranchStep | null;
  /** How the solve ended, shown at the last position of the main line; null elsewhere or if the trace does not say. */
  result: TraceResult | null;
  /** Number of failed tries in the whole trace. */
  failedCount: number;
}

/** Where the replay stands among the solver's attempts, under the grid. Display only. */
export function AttemptBanner({ guesses, inside, result, failedCount }: Props) {
  const depth = guesses.length > 0 ? ` · profondeur ${String(guesses.length)}` : '';
  return (
    <div className={inside ? 'banner failed' : 'banner'} aria-live="polite">
      <p className="banner-title">
        {inside ? (
          <>
            <strong>
              Essai raté : {cellName(inside.tried)} = {inside.tried.value}
            </strong>
            {` — ${OUTCOME_TEXT[inside.outcome]}${depth}`}
          </>
        ) : (
          `Ligne principale${depth}`
        )}
      </p>
      {guesses.length > 0 && (
        <p className="crumbs">
          Ligne principale
          {guesses.map((g, i) => (
            <span key={i}>
              {' › '}
              <span className={g.failed ? 'crumb-failed' : 'crumb-worked'}>
                {i === guesses.length - 1 ? <strong>{guessText(g)}</strong> : guessText(g)}
              </span>
            </span>
          ))}
        </p>
      )}
      {result && <p className="result">{resultText(result, failedCount)}</p>}
    </div>
  );
}

const guessText = (g: Guess) => `${cellName(g)} = ${String(g.value)}`;

function resultText(result: TraceResult, failed: number): string {
  const tries = failed === 0 ? 'sans essai raté' : failed === 1 ? '1 essai raté' : `${String(failed)} essais ratés`;
  switch (result) {
    case 'solved':
      return `Fin : résolu (${tries})`;
    case 'noSolution':
      return `Fin : pas de solution (${tries})`;
    case 'stopped':
      return `Fin : résolution arrêtée (${tries})`;
  }
}
