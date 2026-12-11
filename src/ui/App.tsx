import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadTraceFromText } from '../model/loadTrace';
import type { Trace } from '../model/trace';
import { clampPosition, gridAt, lastPosition, stepAt } from '../replay/engine';
import { Controls } from './Controls';
import { SudokuGrid } from './SudokuGrid';
import { TraceLoader } from './TraceLoader';

export function App() {
  const [trace, setTrace] = useState<Trace | null>(null);
  const [source, setSource] = useState<string>('');
  const [errors, setErrors] = useState<readonly string[]>([]);
  const [position, setPosition] = useState(0);

  const load = useCallback((text: string, name: string) => {
    const result = loadTraceFromText(text);
    if (result.ok) {
      setTrace(result.trace);
      setSource(name);
      setErrors([]);
      setPosition(0);
    } else {
      setErrors(result.errors);
    }
  }, []);

  const goTo = useCallback(
    (p: number) => {
      if (trace) setPosition(clampPosition(trace, p));
    },
    [trace],
  );

  // Keyboard navigation: ← → step, Home/End jump.
  useEffect(() => {
    if (!trace) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement && e.target.type !== 'range') return;
      const actions: Record<string, () => void> = {
        ArrowLeft: () => goTo(position - 1),
        ArrowRight: () => goTo(position + 1),
        Home: () => goTo(0),
        End: () => goTo(lastPosition(trace)),
      };
      const action = actions[e.key];
      if (action) {
        e.preventDefault();
        action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [trace, position, goTo]);

  const grid = useMemo(() => (trace ? gridAt(trace, position) : null), [trace, position]);
  const current = trace ? stepAt(trace, position) : null;

  return (
    <main className="app">
      <header>
        <h1>Sudoku Replay Viewer</h1>
        <TraceLoader onLoad={load} onError={(e) => setErrors([e])} currentSource={source} />
        {errors.length > 0 && (
          <div className="errors" role="alert">
            <strong>Fichier refusé :</strong>
            <ul>
              {errors.slice(0, 10).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
              {errors.length > 10 && <li>… et {errors.length - 10} autres erreurs.</li>}
            </ul>
          </div>
        )}
      </header>

      {trace && grid ? (
        <section className="viewer">
          <SudokuGrid grid={grid} highlight={current} />
          <Controls position={position} last={lastPosition(trace)} step={current} onGoTo={goTo} />
        </section>
      ) : (
        <p className="empty">Chargez un fichier de trace JSON pour commencer.</p>
      )}
    </main>
  );
}
