import type { Step } from '../model/trace';
import type { Grid } from '../replay/engine';

interface Props {
  grid: Grid;
  /** The step that produced the current grid, highlighted in the grid. */
  highlight: Step | null;
}

export function SudokuGrid({ grid, highlight }: Props) {
  return (
    <div className="grid" role="grid" aria-label="Grille de Sudoku">
      {grid.map((row, r) => (
        <div className="grid-row" role="row" key={r}>
          {row.map((cell, c) => {
            const classes = ['cell'];
            if (cell.given) classes.push('given');
            else if (cell.value !== 0) classes.push('placed');
            if (highlight && highlight.row === r && highlight.col === c) classes.push('current');
            if (c % 3 === 2 && c !== 8) classes.push('box-right');
            if (r % 3 === 2 && r !== 8) classes.push('box-bottom');
            return (
              <div className={classes.join(' ')} role="gridcell" key={c}>
                {cell.value !== 0 ? cell.value : ''}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
