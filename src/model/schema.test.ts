/**
 * Keeps the published JSON Schema (public/schema/trace.schema.json) and the
 * TypeScript validator (loadTrace.ts) in agreement.
 */
import { readdirSync, readFileSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020';
import { describe, expect, it } from 'vitest';
import { validateTrace } from './loadTrace';

const read = (url: URL): unknown => JSON.parse(readFileSync(url, 'utf8'));

const schema = read(new URL('../../public/schema/trace.schema.json', import.meta.url)) as object;
const schemaValid = new Ajv2020({ allErrors: true }).compile(schema);
const codeValid = (doc: unknown) => validateTrace(doc).ok;

const emptyRow = () => Array<number>(9).fill(0);
const puzzle = () => [[5, 3, 0, 0, 7, 0, 0, 0, 0], ...Array.from({ length: 8 }, emptyRow)];
const doc = (version: string, steps: unknown[], extra: object = {}) => ({ version, puzzle: puzzle(), steps, ...extra });
const branch = (steps: unknown[] = [], extra: object = {}) => ({
  type: 'branch',
  try: { row: 0, col: 2, value: 6 },
  outcome: 'invalid',
  steps,
  ...extra,
});

describe('JSON Schema', () => {
  it('is published with a stable $id', () => {
    expect(schema).toMatchObject({
      $id: 'https://gabrielkast.github.io/sudoku-replay-viewer/schema/trace.schema.json',
    });
  });

  const examplesDir = new URL('../../public/examples/', import.meta.url);
  it.each(readdirSync(examplesDir).filter((f) => f.endsWith('.json')))('accepts the example %s', (file) => {
    schemaValid(read(new URL(file, examplesDir)));
    expect(schemaValid.errors ?? []).toEqual([]);
  });
});

describe('schema and TypeScript validator agree', () => {
  const valid: [string, unknown][] = [
    ['v1.0 without step type', doc('1.0', [{ row: 0, col: 2, value: 4 }])],
    ['v1.0 with step type', doc('1.0', [{ type: 'assign', row: 0, col: 2, value: 4 }])],
    ['v1.1 with unassign', doc('1.1', [{ type: 'unassign', row: 0, col: 2, candidates: [1, 4] }])],
    ['unassign with no candidates', doc('1.1', [{ type: 'unassign', row: 0, col: 2, candidates: [] }])],
    ['no steps', doc('1.0', [])],
    ['v1.2 with candidate steps', doc('1.2', [
      { type: 'eliminateCandidate', row: 0, col: 2, candidates: [1, 4] },
      { type: 'restoreCandidate', row: 0, col: 2, candidates: [] },
    ])],
    ['v1.2 with unassign', doc('1.2', [{ type: 'unassign', row: 0, col: 2, candidates: [1] }])],
    ['with a $schema link', doc('1.1', [], { $schema: 'https://example.org/s.json' })],
    ['v1.3 without its new fields', doc('1.3', [{ row: 0, col: 2, value: 4 }])],
    ['v1.3 with branches, attempt, wave and result', doc('1.3', [
      { type: 'eliminateCandidate', row: 0, col: 2, candidates: [6, 9], wave: 1 },
      branch([{ row: 0, col: 3, value: 1, wave: 1 }, { type: 'eliminateCandidate', row: 0, col: 5, candidates: [], wave: 1 }]),
      { row: 0, col: 2, value: 9, attempt: true, wave: 2 },
    ], { result: 'solved' })],
    ['nested branches', doc('1.3', [
      branch([branch([], { try: { row: 0, col: 3, value: 1 } }), branch([], { try: { row: 0, col: 3, value: 2 } })], { outcome: 'exhausted' }),
    ], { result: 'noSolution' })],
    ['a stopped branch', doc('1.3', [branch([], { outcome: 'stopped' })], { result: 'stopped' })],
    ['unassign inside a branch', doc('1.3', [branch([{ row: 0, col: 3, value: 1 }, { type: 'unassign', row: 0, col: 3, candidates: [1] }])])],
  ];
  it.each(valid)('both accept: %s', (_, d) => {
    expect([schemaValid(d), codeValid(d)]).toEqual([true, true]);
  });

  const invalid: [string, unknown][] = [
    ['not an object', []],
    ['missing version', { puzzle: puzzle(), steps: [] }],
    ['unknown version', doc('2.0', [])],
    ['missing steps', { version: '1.0', puzzle: puzzle() }],
    ['8 rows', { ...doc('1.0', []), puzzle: puzzle().slice(1) }],
    ['row of 8', { ...doc('1.0', []), puzzle: [emptyRow().slice(1), ...puzzle().slice(1)] }],
    ['digit 10 in puzzle', { ...doc('1.0', []), puzzle: [[10, ...emptyRow().slice(1)], ...puzzle().slice(1)] }],
    ['non-integer in puzzle', { ...doc('1.0', []), puzzle: [[1.5, ...emptyRow().slice(1)], ...puzzle().slice(1)] }],
    ['row 9', doc('1.0', [{ row: 9, col: 2, value: 4 }])],
    ['value 0', doc('1.0', [{ row: 0, col: 2, value: 0 }])],
    ['missing value', doc('1.0', [{ row: 0, col: 2 }])],
    ['unknown step type', doc('1.1', [{ type: 'eliminate', row: 0, col: 2, value: 4 }])],
    ['unassign in v1.0', doc('1.0', [{ type: 'unassign', row: 0, col: 2, candidates: [1] }])],
    ['unassign without candidates', doc('1.1', [{ type: 'unassign', row: 0, col: 2 }])],
    ['duplicate candidates', doc('1.1', [{ type: 'unassign', row: 0, col: 2, candidates: [3, 3] }])],
    ['candidate 0', doc('1.1', [{ type: 'unassign', row: 0, col: 2, candidates: [0] }])],
    ['candidate step in v1.1', doc('1.1', [{ type: 'eliminateCandidate', row: 0, col: 2, candidates: [1] }])],
    ['candidate step without candidates', doc('1.2', [{ type: 'restoreCandidate', row: 0, col: 2 }])],
    ['branch in v1.2', doc('1.2', [branch()])],
    ['attempt in v1.2', doc('1.2', [{ row: 0, col: 2, value: 4, attempt: true }])],
    ['wave in v1.2', doc('1.2', [{ row: 0, col: 2, value: 4, wave: 1 }])],
    ['result in v1.2', doc('1.2', [], { result: 'solved' })],
    ['unknown result', doc('1.3', [], { result: 'won' })],
    ['wave 0', doc('1.3', [{ row: 0, col: 2, value: 4, wave: 0 }])],
    ['non-boolean attempt', doc('1.3', [{ row: 0, col: 2, value: 4, attempt: 'yes' }])],
    ['branch without try', doc('1.3', [{ type: 'branch', outcome: 'invalid', steps: [] }])],
    ['branch without steps', doc('1.3', [{ type: 'branch', try: { row: 0, col: 2, value: 6 }, outcome: 'invalid' }])],
    ['branch without outcome', doc('1.3', [{ type: 'branch', try: { row: 0, col: 2, value: 6 }, steps: [] }])],
    ['unknown outcome', doc('1.3', [branch([], { outcome: 'solved' })])],
    ['try value 0', doc('1.3', [branch([], { try: { row: 0, col: 2, value: 0 } })])],
    ['try row 9', doc('1.3', [branch([], { try: { row: 9, col: 2, value: 6 } })])],
    ['invalid step inside a branch', doc('1.3', [branch([{ row: 0, col: 3, value: 10 }])])],
  ];
  it.each(invalid)('both reject: %s', (_, d) => {
    expect([schemaValid(d), codeValid(d)]).toEqual([false, false]);
  });

  // Intended differences.
  it('only the viewer rejects a step on a given cell (crosses puzzle and steps)', () => {
    const d = doc('1.0', [{ row: 0, col: 0, value: 1 }]);
    expect([schemaValid(d), codeValid(d)]).toEqual([true, false]);
  });

  it('only the viewer rejects a candidate step on a cell holding a digit (depends on earlier steps)', () => {
    const d = doc('1.2', [
      { row: 0, col: 2, value: 4 },
      { type: 'eliminateCandidate', row: 0, col: 2, candidates: [1] },
    ]);
    expect([schemaValid(d), codeValid(d)]).toEqual([true, false]);
  });

  it.each<[string, unknown]>([
    ['a branch trying a given cell', doc('1.3', [branch([], { try: { row: 0, col: 1, value: 6 } })])],
    ['a branch trying a cell holding a digit', doc('1.3', [{ row: 0, col: 2, value: 4 }, branch()])],
    ['a step inside a branch on the tried cell (filled by the try)', doc('1.3', [
      branch([{ type: 'eliminateCandidate', row: 0, col: 2, candidates: [1] }]),
    ])],
    ['a nested branch trying the cell of its parent', doc('1.3', [branch([branch()])])],
  ])('only the viewer rejects %s (depends on earlier steps)', (_, d) => {
    expect([schemaValid(d), codeValid(d)]).toEqual([true, false]);
  });

  it('only the schema rejects unknown fields (the viewer ignores them)', () => {
    const d = doc('1.0', [{ row: 0, col: 2, value: 4, comment: 'x' }], { author: 'x' });
    expect([schemaValid(d), codeValid(d)]).toEqual([false, true]);
    const b = doc('1.3', [branch([], { depth: 1, try: { row: 0, col: 2, value: 6, note: 'x' } })]);
    expect([schemaValid(b), codeValid(b)]).toEqual([false, true]);
  });
});
