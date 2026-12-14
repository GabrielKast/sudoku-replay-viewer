import { useEffect, useRef, useState } from 'react';
import type { BranchStep, Step, Trace } from '../model/trace';
import { failedBefore } from '../replay/attempts';
import type { Path } from '../replay/engine';
import { moveRows, summarize, type MoveRow } from '../replay/moves';
import { cellName, OUTCOME_TEXT, shortStep } from './labels';

interface Props {
  trace: Trace;
  /** The position shown. */
  path: Path;
  onGoTo: (path: Path) => void;
}

/** Placements shown in a wave's summary before "+n". */
const SHOWN_CELLS = 4;

/**
 * The moves, like a chess game: one row per wave of the main line (or per
 * placement without waves), each failed try as a row that unfolds into its
 * own moves. Clicking a row shows the grid with that row applied.
 */
export function MoveList({ trace, path, onGoTo }: Props) {
  // Rows opened or closed by hand, by key; others follow the default (a branch holding the shown position is open).
  const [toggled, setToggled] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [forTrace, setForTrace] = useState(trace);
  if (forTrace !== trace) {
    setForTrace(trace);
    setToggled(new Map());
  }
  const toggle = (key: string, open: boolean) => setToggled((m) => new Map(m).set(key, !open));

  // Keep the shown move visible, scrolling the list only (never the page).
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = box.current;
    // The innermost one: an open wave marks both its summary and the step itself.
    const el = list ? [...list.querySelectorAll('.move.active')].at(-1) : undefined;
    if (!el || !list) return;
    const e = el.getBoundingClientRect();
    const b = list.getBoundingClientRect();
    if (e.top < b.top) list.scrollTop -= b.top - e.top;
    else if (e.bottom > b.bottom) list.scrollTop += e.bottom - b.bottom;
  });

  const ctx: Context = { path, onGoTo, toggled, toggle };

  return (
    <div className="moves" ref={box} aria-label="Liste des coups">
      <Line line={trace.steps} prefix={[]} ctx={ctx} />
    </div>
  );
}

interface Context {
  path: Path;
  onGoTo: (path: Path) => void;
  toggled: ReadonlyMap<string, boolean>;
  toggle: (key: string, open: boolean) => void;
}

/** One line: the main line (prefix []) or the inside of a branch (prefix = path of its branch step). */
function Line({ line, prefix, ctx }: { line: readonly Step[]; prefix: readonly number[]; ctx: Context }) {
  const { path } = ctx;
  const onThisLine = path.length === prefix.length + 1 && prefix.every((n, i) => path[i] === n);
  const shown = onThisLine ? path.at(-1)! : null;
  // Inside this line, the branch step the shown position is in (its number), if any.
  const holding = path.length > prefix.length + 1 && prefix.every((n, i) => path[i] === n) ? path[prefix.length]! : null;
  const go = (p: number) => () => ctx.onGoTo([...prefix, p]);

  return (
    <ul className={prefix.length > 0 ? 'move-line variation' : 'move-line'}>
      <li>
        <button
          className={shown === 0 ? 'move active' : 'move'}
          onClick={go(0)}
        >
          {prefix.length === 0 ? 'Grille initiale' : 'Valeur essayée posée'}
        </button>
      </li>
      {moveRows(line).map((row) => (
        <Row key={row.first} row={row} line={line} prefix={prefix} shown={shown} holding={holding} ctx={ctx} />
      ))}
    </ul>
  );
}

interface RowProps {
  row: MoveRow;
  line: readonly Step[];
  prefix: readonly number[];
  shown: number | null;
  holding: number | null;
  ctx: Context;
}

function Row({ row, line, prefix, shown, holding, ctx }: RowProps) {
  const key = `${prefix.join('.')}/${String(row.first)}`;
  const isActive = shown !== null && row.first <= shown && shown <= row.last;
  const go = (p: number) => () => ctx.onGoTo([...prefix, p]);
  const step = line[row.first - 1]!;

  if (row.kind === 'branch') {
    const b = step as BranchStep;
    const open = ctx.toggled.get(key) ?? holding === row.first;
    return (
      <li className={holding === row.first ? 'holding' : undefined}>
        <span className="move-row">
          <button className="fold" onClick={() => ctx.toggle(key, open)} aria-expanded={open} title="Voir la variante">
            {open ? '⊖' : '⊕'}
          </button>
          <button className={isActive ? 'move failed active' : 'move failed'} onClick={go(row.first)}>
            {cellName(b.tried)} = {b.tried.value} <span className="note">✗ {OUTCOME_TEXT[b.outcome]} ({b.steps.length} étapes)</span>
          </button>
        </span>
        {open && <Line line={b.steps} prefix={[...prefix, row.first]} ctx={ctx} />}
      </li>
    );
  }

  if (row.kind === 'attempt' || row.kind === 'step') {
    const failed = row.kind === 'attempt' ? failedBefore(line, row.first - 1) : [];
    return (
      <li>
        <button className={isActive ? 'move active' : 'move'} onClick={go(row.first)}>
          {row.kind === 'attempt' && '★ '}
          {shortStep(step)}
          {row.kind === 'attempt' && (
            <span className="note">
              {' '}essai{failed.length > 0 && `, après l'échec de ${failed.join(', ')}`}
            </span>
          )}
        </button>
      </li>
    );
  }

  // A wave, or (without waves) a run of candidate steps: a summary that unfolds into its steps.
  const open = ctx.toggled.get(key) ?? false;
  const s = summarize(line, row);
  const parts = [
    ...(s.cells.length > 0
      ? [
          s.cells.slice(0, SHOWN_CELLS).map(shortStep).join(', ') +
            (s.cells.length > SHOWN_CELLS ? ` +${String(s.cells.length - SHOWN_CELLS)}` : ''),
        ]
      : []),
    ...(s.eliminations > 0 ? [plural(s.eliminations, 'élimination')] : []),
    ...(s.restorations > 0 ? [plural(s.restorations, 'rétablissement')] : []),
  ];
  const size = row.last - row.first + 1;
  const progress = isActive && shown !== row.last ? ` · ${String(shown - row.first + 1)}/${String(size)}` : '';
  return (
    <li>
      <span className="move-row">
        <button className="fold" onClick={() => ctx.toggle(key, open)} aria-expanded={open} title="Détail">
          {open ? '▾' : '▸'}
        </button>
        <button
          className={isActive ? 'move active' : 'move'}
          onClick={go(row.last)}
        >
          {row.kind === 'wave' && <strong>Vague {row.wave} · </strong>}
          {parts.join(' · ')}
          {progress && <span className="note">{progress}</span>}
        </button>
      </span>
      {open && (
        <ul className="move-detail">
          {line.slice(row.first - 1, row.last).map((st, i) => {
            const p = row.first + i;
            return (
              <li key={p}>
                <button className={shown === p ? 'move active' : 'move'} onClick={go(p)}>
                  <span className="note">{p}.</span> {shortStep(st)}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

function plural(n: number, word: string): string {
  return `${String(n)} ${word}${n > 1 ? 's' : ''}`;
}
