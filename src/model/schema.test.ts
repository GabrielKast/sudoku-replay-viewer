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

  it('only the schema rejects unknown fields (the viewer ignores them)', () => {
    const d = doc('1.0', [{ row: 0, col: 2, value: 4, comment: 'x' }], { author: 'x' });
    expect([schemaValid(d), codeValid(d)]).toEqual([false, true]);
  });
});
