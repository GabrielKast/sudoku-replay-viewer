import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadTraceFromText } from '../model/loadTrace';
import type { Trace } from '../model/trace';
import {
  resolveTraceUrl,
  STEP_PARAM,
  stepParam,
  stepValue,
  TRACE_PARAM,
  traceParam,
  withParam,
} from '../model/traceUrl';
import { candidateChange } from '../replay/candidates';
import {
  branchesOn,
  clampPath,
  enterPath,
  exitPath,
  gridAtPath,
  lineAt,
  stepAtPath,
  type Path,
} from '../replay/engine';
import { countBranches, failedBefore, guessesAt, isAttempt, lineStops, nextStop, previousStop } from '../replay/attempts';
import { afterBranch, readingOrder } from '../replay/reading';
import { AttemptBanner } from './AttemptBanner';
import { rowCellsAt } from '../replay/moves';
import { MoveList } from './MoveList';
import { Controls } from './Controls';
import { fetchText } from './fetchText';
import { SudokuGrid } from './SudokuGrid';
import { TraceLoader } from './TraceLoader';

export function App() {
  const [trace, setTrace] = useState<Trace | null>(null);
  const [source, setSource] = useState<string>('');
  const [errors, setErrors] = useState<readonly string[]>([]);
  // Where the replay stands: one number per line, from the main line down (see Path).
  const [path, setPath] = useState<Path>([0]);
  const [showCandidates, setShowCandidates] = useState(true);
  // « Tout dérouler »: Next plays every failed attempt in turn (reading order) instead of staying on one line.
  const [unfold, setUnfold] = useState(true);

  // Address from the page link (?trace=…), read once when the page opens.
  const [initialAddress] = useState(() => traceParam(window.location.search));
  const [initialStep] = useState(() => stepParam(window.location.search));
  const [loading, setLoading] = useState(initialAddress !== null);
  // Each load gets a number; a slow download is ignored if another load started after it.
  const lastRequest = useRef(0);

  /** Validates and shows a trace, at position `startAt` (clamped). Returns whether it was accepted. */
  const load = useCallback((text: string, name: string, startAt: Path = [0]): boolean => {
    const result = loadTraceFromText(text);
    if (result.ok) {
      setTrace(result.trace);
      setSource(name);
      setErrors([]);
      setPath(clampPath(result.trace, startAt));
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
      if (load(text, fileName)) window.history.replaceState(null, '', withParam(window.location.href, TRACE_PARAM, null));
    },
    [load],
  );

  /** Shows the outcome of a download, unless a newer load has started since. */
  const finishDownload = useCallback(
    (address: string, outcome: Download, request: number, startAt: Path = [0]) => {
      if (request !== lastRequest.current) return;
      setLoading(false);
      if (!outcome.ok) {
        setErrors([outcome.error]);
      } else if (load(outcome.text, address, startAt)) {
        // Put the address in the page link so it can be shared.
        window.history.replaceState(null, '', withParam(window.location.href, TRACE_PARAM, address));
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
      if (!controller.signal.aborted) finishDownload(initialAddress, outcome, request, initialStep ?? [0]);
    });
    return () => {
      controller.abort();
    };
  }, [initialAddress, initialStep, finishDownload]);

  // Keep ?step= in the page link in sync with the shown position (e.g. 84.12), so the link reopens it.
  useEffect(() => {
    if (!trace) return;
    window.history.replaceState(null, '', withParam(window.location.href, STEP_PARAM, stepValue(path)));
  }, [trace, path]);

  const goTo = useCallback(
    (p: Path) => {
      if (trace) setPath(clampPath(trace, p));
    },
    [trace],
  );

  // The current line: the main line, or the branch the replay is in.
  const position = path.at(-1) ?? 0;
  const line = useMemo(() => (trace ? lineAt(trace, path) : []), [trace, path]);
  const hasBranches = useMemo(() => trace?.steps.some((s) => s.type === 'branch') ?? false, [trace]);
  // Attempts: failed tries (branches) or main-line guesses that worked (assigns marked attempt).
  const hasAttempts = useMemo(() => trace?.steps.some(isAttempt) ?? false, [trace]);
  const failedCount = useMemo(() => (trace ? countBranches(trace.steps) : 0), [trace]);
  const order = useMemo(() => (trace && hasBranches ? readingOrder(trace) : null), [trace, hasBranches]);
  const flat = unfold ? order : null;

  // What the buttons, slider and ← → move along: every position in reading order
  // (« Tout dérouler »), or the current line only (« Ligne principale », or a trace without branches).
  const nav = flat
    ? { position: flat.indexOf(path), last: flat.paths.length - 1 }
    : { position, last: line.length };
  const moveTo = useCallback(
    (n: number) => {
      if (!flat) return goTo([...path.slice(0, -1), n]);
      const target = flat.paths[Math.min(Math.max(n, 0), flat.paths.length - 1)];
      if (target) goTo(target);
    },
    [flat, goTo, path],
  );

  const entry = trace ? enterPath(trace, path) : null;
  // Leaving a branch: back to its step on its line, or (« Tout dérouler ») on to what follows it.
  const after = flat ? afterBranch(flat, path) : null;
  const exit = flat ? (after === null ? null : flat.paths[after]!) : trace ? exitPath(trace, path) : null;

  // Previous / next attempt, in reading order or on the current line.
  const stops = useMemo(() => (flat ? flat.stops : lineStops(line)), [flat, line]);
  const nextAttempt = nextStop(stops, nav.position);
  const previousAttempt = previousStop(stops, nav.position);

  // Keyboard navigation: ← → step, Home/End jump, ↓ enters a branch, ↑ leaves it, Page↓/Page↑ next/previous attempt.
  useEffect(() => {
    if (!trace) return;
    const onKey = (e: KeyboardEvent) => {
      // Leave keys alone while typing an address; buttons, slider and switch keep the shortcuts.
      if (e.target instanceof HTMLInputElement && e.target.type === 'text') return;
      const actions: Record<string, () => void> = {
        ArrowLeft: () => moveTo(nav.position - 1),
        ArrowRight: () => moveTo(nav.position + 1),
        Home: () => moveTo(0),
        End: () => moveTo(nav.last),
        ...(entry && { ArrowDown: () => goTo(entry) }),
        ...(exit && { ArrowUp: () => goTo(exit) }),
        ...(nextAttempt !== null && { PageDown: () => moveTo(nextAttempt) }),
        ...(previousAttempt !== null && { PageUp: () => moveTo(previousAttempt) }),
      };
      const action = actions[e.key];
      if (action) {
        e.preventDefault();
        action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [trace, nav.position, nav.last, entry, exit, nextAttempt, previousAttempt, goTo, moveTo]);

  const grid = useMemo(() => (trace ? gridAtPath(trace, path) : null), [trace, path]);
  const current = trace ? stepAtPath(trace, path) : null;
  const change = useMemo(() => {
    if (!trace || position === 0) return null;
    const before = gridAtPath(trace, [...path.slice(0, -1), position - 1]);
    return candidateChange(before, stepAtPath(trace, path));
  }, [trace, path, position]);
  const inside = trace ? (branchesOn(trace, path).at(-1) ?? null) : null;
  const guesses = useMemo(() => (trace ? guessesAt(trace, path) : []), [trace, path]);
  const atEnd = trace !== null && path.length === 1 && path[0] === trace.steps.length;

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
          <div className="board">
            <div className="switches">
              <Switch checked={showCandidates} onChange={setShowCandidates} label="Afficher les candidats" />
              {hasBranches && <Switch checked={unfold} onChange={setUnfold} label="Tout dérouler" />}
            </div>
            <SudokuGrid
              grid={grid}
              highlight={current}
              change={change}
              showCandidates={showCandidates}
              guesses={guesses}
              inFailed={inside !== null}
              moveCells={rowCellsAt(line, position)}
            />
            {hasAttempts && (
              <AttemptBanner
                guesses={guesses}
                inside={inside}
                result={atEnd ? (trace.result ?? null) : null}
                failedCount={failedCount}
              />
            )}
            <Controls
              position={nav.position}
              last={nav.last}
              onGoTo={moveTo}
              line={flat ? { position, last: line.length } : null}
              spans={flat?.spans ?? null}
              step={current}
              change={change}
              atLineStart={position === 0}
              failedBefore={position > 0 ? failedBefore(line, position - 1) : []}
              variations={
                hasAttempts
                  ? {
                      onEnter: entry ? () => goTo(entry) : null,
                      onExit: exit ? () => goTo(exit) : null,
                      exitSkips: flat !== null,
                      onPrevious: previousAttempt === null ? null : () => moveTo(previousAttempt),
                      onNext: nextAttempt === null ? null : () => moveTo(nextAttempt),
                    }
                  : null
              }
            />
          </div>
          <MoveList trace={trace} path={path} onGoTo={goTo} />
        </section>
      ) : (
        <p className="empty">Chargez un fichier de trace JSON pour commencer.</p>
      )}
    </main>
  );
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (on: boolean) => void; label: string }) {
  return (
    <label className="switch">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => {
          onChange(e.target.checked);
        }}
      />
      <span className="switch-track" aria-hidden="true" />
      {label}
    </label>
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
