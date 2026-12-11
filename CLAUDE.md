# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Sudoku Replay Viewer: a small, standalone web app that loads a JSON trace of a Sudoku resolution and replays it step by step. It is a companion to a separate CSP solver project and is meant to be demoed at a conference (the audience loads a shared JSON file and browses the steps). The full spec (in French) is `sudoku_replay_viewer_prompt.md`.

**The viewer must never contain solving logic.** No solver, no solution search, no constraint propagation, no candidate computation, no puzzle generation, no backend/accounts. Do not adapt an existing Sudoku app; generic UI libraries are fine.

## JSON trace format (v1.0)

```json
{
  "version": "1.0",
  "puzzle": [[5,3,0,0,7,0,0,0,0], ... 9 rows of 9 ints ...],
  "steps": [ { "row": 0, "col": 2, "value": 4 }, ... ]
}
```

- `row`/`col` are 0–8; `0` in `puzzle` means an empty cell.
- In v1 every step is a single cell assignment. The format is expected to grow later (candidate eliminations, contradictions, backtracking), so model steps as typed events that can be extended, but do not implement those event types yet.

## Architecture rules

Keep these four layers separate:

1. **Data model**: types for the trace and grid.
2. **Loading/validation**: parses and validates JSON (shape, 9×9, value ranges, index ranges) before anything reaches the replay engine.
3. **Replay engine**: pure, UI-independent; applies events to the grid. Must be testable without the UI.
4. **UI**: 9×9 grid, file loader, navigation controls.

Replay invariants:
- **Deterministic**: same puzzle and same steps give the same grid at a given position, every time.
- **Reversible**: going back must restore exactly the previous state. Prefer computing state at position `n` from the initial grid plus steps `0..n-1` (or an equivalent snapshot scheme) over mutating in place.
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

`vite.config.ts` sets `base: './'` so `dist/` works from any static host or sub-path; fetch public assets via `import.meta.env.BASE_URL`, not absolute paths.

## Code layout

The four layers above map to directories; imports only go downward (ui → replay → model):

- `src/model/trace.ts`: types only. `Step` is a union discriminated on `type`; add new event kinds there.
- `src/model/loadTrace.ts`: `loadTraceFromText` / `validateTrace` return a `LoadResult` that is either a valid `Trace` or the full list of errors (French, shown to the user). A missing step `type` defaults to `'assign'`. It also rejects steps that write to a given cell. It checks structure only, never Sudoku rules.
- `src/replay/engine.ts`: pure functions. `gridAt(trace, n)` rebuilds the grid from the puzzle each time (fine at 81 cells). `applyStep` switches on `step.type`, so new event kinds get a compile error until handled there. `Cell.given` separates puzzle cells from placed ones.
- `src/ui/`: React components. `App` holds the only state (trace + position) and handles keyboard shortcuts (←/→/Home/End). UI text is in French.
- `public/examples/example.json`: the example trace, served at runtime and also loaded by `loadTrace.test.ts`, so it must stay valid.
