import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadTraceFromText } from '../model/loadTrace';
import type { Trace } from '../model/trace';
import { resolveTraceUrl, traceParam, withTraceParam } from '../model/traceUrl';
import { clampPosition, gridAt, lastPosition, stepAt } from '../replay/engine';
import { Controls } from './Controls';
import { fetchText } from './fetchText';
import { SudokuGrid } from './SudokuGrid';
import { TraceLoader } from './TraceLoader';

export function App() {
  const [trace, setTrace] = useState<Trace | null>(null);
  const [source, setSource] = useState<string>('');
  const [errors, setErrors] = useState<readonly string[]>([]);
  const [position, setPosition] = useState(0);
  const [showCandidates, setShowCandidates] = useState(true);

  // Address from the page link (?trace=…), read once when the page opens.
  const [initialAddress] = useState(() => traceParam(window.location.search));
  const [loading, setLoading] = useState(initialAddress !== null);
  // Each load gets a number; a slow download is ignored if another load started after it.
  const lastRequest = useRef(0);

  /** Validates and shows a trace. Returns whether it was accepted. */
  const load = useCallback((text: string, name: string): boolean => {
    const result = loadTraceFromText(text);
    if (result.ok) {
      setTrace(result.trace);
      setSource(name);
      setErrors([]);
      setPosition(0);
    } else {
      setErrors(result.errors);
    }
    return result.ok;
  }, []);

  const loadFile = useCallback(
    (text: string, fileName: string) => {
      lastRequest.current++;
      setLoading(false);
      // The page link no longer describes what is shown.
      if (load(text, fileName)) window.history.replaceState(null, '', withTraceParam(window.location.href, null));
    },
    [load],
  );

  /** Shows the outcome of a download, unless a newer load has started since. */
  const finishDownload = useCallback(
    (address: string, outcome: Download, request: number) => {
      if (request !== lastRequest.current) return;
      setLoading(false);
      if (!outcome.ok) {
        setErrors([outcome.error]);
      } else if (load(outcome.text, address)) {
        // Put the address in the page link so it can be shared.
        window.history.replaceState(null, '', withTraceParam(window.location.href, address));
      }
    },
    [load],
  );

  const loadUrl = useCallback(
    async (address: string) => {
      const request = ++lastRequest.current;
      setLoading(true);
      finishDownload(address, await download(address), request);
    },
    [finishDownload],
  );

  // Open the trace named in the page link, if any.
  useEffect(() => {
    if (!initialAddress) return;
    const request = ++lastRequest.current;
    const controller = new AbortController();
    void download(initialAddress, controller.signal).then((outcome) => {
      if (!controller.signal.aborted) finishDownload(initialAddress, outcome, request);
    });
    return () => {
      controller.abort();
    };
  }, [initialAddress, finishDownload]);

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
      // Leave keys alone while typing an address; buttons, slider and switch keep the shortcuts.
      if (e.target instanceof HTMLInputElement && e.target.type === 'text') return;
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
        <TraceLoader
          onFile={loadFile}
          onUrl={(address) => void loadUrl(address)}
          currentSource={source}
          loading={loading}
        />
        {errors.length > 0 && (
          <div className="errors" role="alert">
            <strong>Chargement impossible :</strong>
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
          <label className="switch">
            <input
              type="checkbox"
              role="switch"
              checked={showCandidates}
              onChange={(e) => {
                setShowCandidates(e.target.checked);
              }}
            />
            <span className="switch-track" aria-hidden="true" />
            Afficher les candidats
          </label>
          <SudokuGrid grid={grid} highlight={current} showCandidates={showCandidates} />
          <Controls position={position} last={lastPosition(trace)} step={current} onGoTo={goTo} />
        </section>
      ) : (
        <p className="empty">Chargez un fichier de trace JSON pour commencer.</p>
      )}
    </main>
  );
}

type Download = { readonly ok: true; readonly text: string } | { readonly ok: false; readonly error: string };

/** Fetches the text at `address` (absolute, or relative to the app). Never throws. */
async function download(address: string, signal?: AbortSignal): Promise<Download> {
  const resolved = resolveTraceUrl(address, document.baseURI);
  if (!resolved.ok) return { ok: false, error: resolved.error };
  try {
    return { ok: true, text: await fetchText(resolved.url, signal) };
  } catch (err) {
    return { ok: false, error: `Impossible de charger ${address} : ${(err as Error).message}` };
  }
}
