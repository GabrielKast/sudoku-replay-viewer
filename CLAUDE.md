# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Sudoku Replay Viewer: a small, standalone web app that loads a JSON trace of a Sudoku resolution and replays it step by step. It is a companion to a separate CSP solver project and is meant to be demoed at a conference (the audience loads a shared JSON file and browses the steps). The full spec (in French) is `sudoku_replay_viewer_prompt.md`.

**The viewer must never contain solving logic.** No solver, no solution search, no constraint propagation, no candidate computation (one user-approved exception for display, see below), no puzzle generation, no backend/accounts. Do not adapt an existing Sudoku app; generic UI libraries are fine.

## JSON trace format (v1.0 to v1.3)

```json
{
  "version": "1.2",
  "puzzle": [[5,3,0,0,7,0,0,0,0], ... 9 rows of 9 ints ...],
  "steps": [
    { "type": "assign", "row": 0, "col": 2, "value": 4 },
    { "type": "unassign", "row": 0, "col": 2, "candidates": [1, 2, 4] },
    { "type": "eliminateCandidate", "row": 0, "col": 2, "candidates": [1, 4] },
    { "type": "restoreCandidate", "row": 0, "col": 2, "candidates": [1, 2, 4] }
  ]
}
```

- `row`/`col` are 0–8; `0` in `puzzle` means an empty cell. Order is the array order.
- `assign` puts `value` (1–9) in a cell and clears its candidates. `type` may be omitted; it defaults to `assign`.
- `unassign` (v1.1+, rejected in a `"1.0"` file) empties a cell (solver backtracking) and shows `candidates` in it: distinct digits 1–9, possibly empty.
- Candidate display (« Afficher les candidats » switch, on by default), in `src/replay/candidates.ts`. A cell the trace gave no list (`Cell.candidates === null`) shows the digits absent from its row, column and block in the displayed grid. A cell with a trace-given list (`[]` means "none left") depends on the hard-coded feature switch `MASK_CONFLICTING_CANDIDATES`:
  - `false` (version 1, current default): the trace's list as is, even if a digit in it is already placed in the cell's row, column or block;
  - `true` (version 2): that list minus digits already placed in the row, column or block.
  Which one to keep is an open question listed in the README (« Questions ouvertes »); tests cover both through the `mask` parameter.

  During a candidate step, the targeted cell shows removed digits struck through in red and restored ones in green (`candidateChange`). **This is a deliberate exception to the spec's "no candidate computation" rule, decided by the user.** Keep it display-only: it must never place digits, alter the replay, or grow into solving logic.
- `eliminateCandidate` / `restoreCandidate` (v1.2+) set the candidates of a cell **that is empty at that point of the replay** (checked by `loadTrace.ts` while replaying values), without placing a digit. `candidates` is the full list after the step, not a difference; the two names only say whether the list shrinks (solver deduction) or grows back (backtracking). Each step type has a minimum version (`SINCE` in `loadTrace.ts`).
- Variations (v1.3): `steps` is the main line (the winning path); a failed attempt is a `branch` step `{ "type": "branch", "try": { row, col, value }, "outcome": "invalid" | "exhausted" | "stopped", "steps": [...] }` hanging where it was tried. It counts as one step of its line but changes nothing on it (`applyStep` returns the grid as is). Its own `steps` start from the grid before it with the tried digit placed (not repeated as an assign), follow the same rules, and may nest branches. The `try` cell must be non-given and empty at that point of its line (viewer-only check). In the model, `try` becomes `BranchStep.tried`; `stepCell(step)` gives the cell any step is about. `outcome` is never checked (no judging the solve). No undo steps are needed, but `unassign` / `restoreCandidate` stay valid in 1.3, also inside branches.
- Display-only v1.3 fields: `attempt: true` on an `assign` (a guess that worked, main line only; `false` is accepted and dropped), `wave` (integer ≥ 1 on non-branch steps; counted along its line, restarting at 1 in each branch; consecutive equal numbers form one wave), top-level `result` (`solved`, `noSolution`, `stopped`). `loadTrace.ts` validates lines recursively (`validateLine` / `validateBranch`, nesting capped at 81) on a copy of the cell values per branch, so a branch never changes its line. Positions inside branches are paths (see Code layout); the UI enters and leaves branches (« Entrer / Sortir de l'essai », ↓ / ↑).
- No step may touch a cell given in `puzzle`.
- The format's contract is `public/schema/trace.schema.json` (JSON Schema 2020-12), published on Pages at its `$id`. **Any format change must update the schema, `loadTrace.ts` and the docs together.** `src/model/schema.test.ts` checks every example against the schema and runs the same valid/invalid cases through both validators. Intended differences, all tested: only the viewer rejects steps or tries on given cells, and candidate steps or tries on a cell holding a digit at that point of the line (rules that cross fields or depend on earlier steps), and only the schema rejects unknown fields (the viewer ignores them).
- Other event kinds (candidate eliminations, contradictions) may come later as new `type` values; don't implement them until asked.
- Possible next features (« Vague suivante » using `wave`) are listed in the README, « Évolutions possibles »; don't implement them until asked.

## Architecture rules

Keep these four layers separate:

1. **Data model**: types for the trace and grid.
2. **Loading/validation**: parses and validates JSON (shape, 9×9, value ranges, index ranges) before anything reaches the replay engine.
3. **Replay engine**: pure, UI-independent; applies events to the grid. Must be testable without the UI.
4. **UI**: 9×9 grid, file loader, navigation controls.

Replay invariants:
- **Deterministic**: same puzzle and same steps give the same grid at a given position, every time.
- **Reversible**: going back must restore exactly the previous state. State at position `n` is rebuilt from the initial grid plus steps `0..n-1`, so this holds across backtracking too.
- Position ranges from `0` (initial grid) to `steps.length` (final grid).

Navigation controls: Start, Previous, Next, End, a progress indicator ("Étape 12 / 45"), and optionally a slider to jump to any step.

## Acceptance criteria (v1)

A conforming JSON loads; the initial grid displays correctly; each step applies its assignment; Next/Previous/Start/End work and Previous restores the prior state; there is no solving logic; the project runs locally with a simple command. Ship an example JSON file with the project.

## Commands

Stack: Vite + React + TypeScript (strict, `noUncheckedIndexedAccess`), tests with Vitest, ESLint (flat config, `typescript-eslint` `recommendedTypeChecked` + react-hooks + react-refresh).

TypeScript is pinned to 6.0.x on purpose: `typescript-eslint` does not support TypeScript 7 yet. Don't upgrade it until it does.

```sh
npm install
npm run dev          # dev server
npm run build        # type-check (tsc --noEmit) then build to dist/
npm run preview      # serve the built dist/
npm run typecheck
npm run lint         # eslint . (lint:fix to auto-fix)
npm test             # all tests, single run
npm run test:watch
npx vitest run src/replay/engine.test.ts      # one test file
npx vitest run -t "restores the exact"        # tests matching a name
```

Deployment: `.github/workflows/deploy.yml` runs lint, tests and build on every push to `main`, then publishes `dist/` to GitHub Pages at https://gabrielkast.github.io/sudoku-replay-viewer/ (a sub-path, hence the relative base below). A failing lint or test blocks the deployment.

`vite.config.ts` sets `base: './'` so `dist/` works from any static host or sub-path; fetch public assets via `import.meta.env.BASE_URL`, not absolute paths.

## Code layout

The four layers above map to directories; imports only go downward (ui → replay → model):

- `src/model/trace.ts`: types only. `Step` is a union discriminated on `type`; add new event kinds there.
- `src/model/loadTrace.ts`: `loadTraceFromText` / `validateTrace` return a `LoadResult` that is either a valid `Trace` or the full list of errors (French, shown to the user). A missing step `type` defaults to `'assign'`. It also rejects steps that write to a given cell. It checks structure only, never Sudoku rules.
- `src/replay/engine.ts`: pure functions. A position is a `Path`, one number per line from the main line down, each meaning "after that many steps of this line"; every number but the last lands on a branch step, which the next number enters (`[84]`, `[84, 0]` = tried digit placed, `[84, 12]`, `[84, 20, 3]`; written `84.12` in links). `gridAtPath` rebuilds the grid from the puzzle each time (fine at 81 cells), placing each entered branch's tried digit; `clampPath` stops at the first number that does not land on a branch; `stepAtPath` (the branch itself at `[…, 0]`), `branchesOn`, `lineAt`, `enterPath`, `exitPath`. `gridAt` / `stepAt` / `clampPosition` take a main-line number and are shortcuts for a one-number path. `applyStep` switches on `step.type`, so new event kinds get a compile error until handled there. `Cell.given` separates puzzle cells from placed ones.
- `src/model/traceUrl.ts`: pure helpers for page link parameters: `?trace=` (address to load) and `?step=` (position to open at, a dotted path such as `84.12`: `stepParam` / `stepValue`), resolving relative addresses against the page (http(s) only), rewriting the link.
- `src/replay/reading.ts`: `readingOrder(trace)` lists every valid path depth first (a branch step, then its inside, then the next step of its line), with `indexOf` and one `BranchSpan` (start, end, depth) per branch; `afterBranch` gives the position that follows the innermost branch a path is in.
- `src/replay/attempts.ts`: display-only reading of the attempts the trace states: `guessesAt` (guesses in force at a path: played main-line `attempt` assigns and entered branch tries; its length is the depth), `failedBefore` (failed values in the same cell right before an attempt), `countBranches`, `isAttempt`, `lineStops` / `nextStop` / `previousStop` (the reading order also lists its `stops`). `variations.fixture.ts` is the test trace shared by the replay tests.
- `src/replay/moves.ts`: the move list, display only. `moveRows(line)` cuts a line into rows: one per run of consecutive steps with the same `wave` (one moment of the solver); without `wave`, one row per assign/unassign and runs of candidate steps grouped apart, never under a placement (the trace states no cause); an `attempt` assign and a branch step always get their own row. Every position of the line is in exactly one row; a row is shown at its last position. `rowIndexAt`, `summarize`, `rowCellsAt` (cells of a whole wave, highlighted when the replay is at its end).
- `src/ui/`: React components. `MoveList` (right of the grid, under it on narrow screens) renders the rows, recursively for branches (⊕ unfolds a branch, ▸ a wave; a branch holding the shown position is open by default), and scrolls only its own box to keep the shown move visible. `App` holds the only state (trace, position as a `Path`, the « Tout dérouler » switch, loading) and handles keyboard shortcuts. « Tout dérouler » (default, shown only for traces with branches): buttons, slider, ←/→/Home/End move along the reading order, the slider shows the branch spans as bands, ↑ / « Passer la fin de l'essai » jumps to `afterBranch`. Off (« Ligne principale »), or for traces without branches: they move along the current line, ↑ / « Sortir de l'essai » goes back to the branch step (`exitPath`). ↓ / « Entrer dans l'essai » enters the branch shown, in both modes; Page↓/Page↑ / « Essai suivant / précédent » jump between attempts. For traces with attempts, `AttemptBanner` (under the grid) shows the failed try the replay is in, the guesses in force and, at the end of the main line, `result`; `SudokuGrid` rings guessed cells and frames the grid inside a failed try. Shared French labels are in `labels.ts`. UI text is in French.
- Three ways in, all ending in `loadTraceFromText`: a local file (read in the browser, never uploaded), an address typed in the URL field, or `?trace=<address>` in the page link (read once on startup). A successful address load writes `?trace=` into the address bar so the link can be shared; a file load removes it. `?step=` is applied (clamped) only to the trace loaded from the initial link, and an effect keeps it in sync with the shown step (absent at step 0), so the link always reopens the current view. `App` numbers each load and drops a download that finishes after a newer load started. `src/ui/fetchText.ts` turns fetch failures into French messages; the browser cannot tell a CORS refusal from a network error, so the message mentions both.
- `public/examples/*.json`: example traces, served at runtime; `loadTrace.test.ts` validates every file there. `example.json` (the classic puzzle, v1.1, loaded by the « Charger l'exemple » button) and `norvig-difficile.json` (v1.2: backtracking and candidate steps, written for display version 2) and `norvig-variantes.json` (v1.3: the same solve with failed tries as nested branches, no undo steps) were all generated by `tools/norvig_trace.py`.
- `tools/norvig_trace.py`: Peter Norvig's solver ported to Python 3 (stdlib only) and instrumented to write a v1.1 trace, including failed branches as `unassign` steps. It is a dev tool outside the app: never import it or port its logic into `src/`. Its output is deterministic (peers are iterated in sorted order); it checks its own trace by replaying it. With `--candidates` it also writes candidate steps (v1.2), only when they change what the viewer shows: its `Shown` class mirrors `displayCandidates` **with the switch on (version 2)**, so it leaves out eliminations the viewer would mask. Under the default version 1, such a trace (`norvig-difficile.json`) can show candidates that conflict with placed digits. With `--variations` it writes v1.3: a failed try becomes a `branch` step holding its own steps (the try's own assign is skipped, since `try` places it), the value that works becomes an `assign` with `attempt: true` followed by its steps, no undo steps, `result` set, no `wave`; its `Shown` state is saved before each try and restored after a failure, and its self-check replays branches on a copy. Regenerate the examples with:

  ```sh
  python3 tools/norvig_trace.py '530070000600195000098000060800060003400803001700020006060000280000419005000080079' public/examples/example.json
  python3 tools/norvig_trace.py --candidates '4.....8.5.3..........7......2.....6.....8.4......1.......6.3.7.5..2.....1.4......' public/examples/norvig-difficile.json
  python3 tools/norvig_trace.py --candidates --variations '4.....8.5.3..........7......2.....6.....8.4......1.......6.3.7.5..2.....1.4......' public/examples/norvig-variantes.json
  ```
