import type { Step } from '../model/trace';
import { displayCandidates, type CandidateChange } from '../replay/candidates';
import type { Guess } from '../replay/attempts';
import { stepCell, type Grid } from '../replay/engine';

interface Props {
  grid: Grid;
  /** The step that produced the current grid, highlighted in the grid. */
  highlight: Step | null;
  /** For a candidate step: digits removed or restored in the highlighted cell. */
  change: CandidateChange | null;
  /** Show candidates in empty cells. */
  showCandidates: boolean;
  /** Guesses in force: their cells get a dashed ring (red for a failed try, blue for an attempt that worked). */
  guesses: readonly Guess[];
  /** Inside a failed try: the grid gets a pale red frame. */
  inFailed: boolean;
  /** Cells changed by the whole move just played (a wave), lightly highlighted. */
  moveCells: readonly { row: number; col: number }[];
}

export function SudokuGrid({ grid, highlight, change, showCandidates, guesses, inFailed, moveCells }: Props) {
  const target = highlight ? stepCell(highlight) : null;
  return (
    <div className={inFailed ? 'grid in-failed' : 'grid'} role="grid" aria-label="Grille de Sudoku">
      {grid.map((row, r) => (
        <div className="grid-row" role="row" key={r}>
          {row.map((cell, c) => {
            const classes = ['cell'];
            if (cell.given) classes.push('given');
            else if (cell.value !== 0) classes.push('placed');
            const isCurrent = highlight !== null && target?.row === r && target.col === c;
            if (isCurrent) classes.push(CURRENT_CLASS[highlight.type]);
            else if (moveCells.some((m) => m.row === r && m.col === c)) classes.push('in-move');
            const guess = [...guesses].reverse().find((g) => g.row === r && g.col === c);
            if (guess) classes.push(guess.failed ? 'guess-failed' : 'guess-worked');
            if (c % 3 === 2 && c !== 8) classes.push('box-right');
            if (r % 3 === 2 && r !== 8) classes.push('box-bottom');
            return (
              <div className={classes.join(' ')} role="gridcell" key={c}>
                {cell.value !== 0 ? (
                  cell.value
                ) : showCandidates ? (
                  <Candidates digits={displayCandidates(grid, r, c)} change={isCurrent ? change : null} />
                ) : null}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

const CURRENT_CLASS: Record<Step['type'], string> = {
  assign: 'current',
  unassign: 'current-unassign',
  eliminateCandidate: 'current-candidates',
  restoreCandidate: 'current-candidates',
  branch: 'current-unassign',
};

/**
 * Candidates as a 3×3 block of small digits: 1 2 3 at the top, 4 5 6 in the middle, 7 8 9 at the bottom.
 * During a candidate step, removed digits stay visible struck through and restored ones are marked.
 */
function Candidates({ digits, change }: { digits: readonly number[]; change: CandidateChange | null }) {
  return (
    <div className="candidates" aria-label={`Candidats : ${digits.join(', ')}`}>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
        if (change?.removed.includes(d)) {
          return (
            <span key={d} className="removed">
              {d}
            </span>
          );
        }
        return (
          <span key={d} className={change?.added.includes(d) ? 'added' : undefined}>
            {digits.includes(d) ? d : ''}
          </span>
        );
      })}
    </div>
  );
}
