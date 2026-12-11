import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadTraceFromText, validateTrace } from './loadTrace';

const puzzle = () => [[5, 3, 0, 0, 7, 0, 0, 0, 0], ...Array.from({ length: 8 }, () => Array<number>(9).fill(0))];

const valid = () => ({
  version: '1.0',
  puzzle: puzzle(),
  steps: [{ row: 0, col: 2, value: 4 }],
});

const errorsOf = (data: unknown) => {
  const r = validateTrace(data);
  expect(r.ok).toBe(false);
  return r.ok ? [] : r.errors;
};

describe('validateTrace', () => {
  it('accepts a valid v1 trace and defaults the step type to assign', () => {
    const r = validateTrace(valid());
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.trace.steps[0]).toEqual({ type: 'assign', row: 0, col: 2, value: 4 });
  });

  it('accepts an empty step list', () => {
    expect(validateTrace({ ...valid(), steps: [] }).ok).toBe(true);
  });

  it('rejects non-objects', () => {
    expect(errorsOf([])).toHaveLength(1);
    expect(errorsOf(null)).toHaveLength(1);
  });

  it('rejects missing or unsupported versions', () => {
    expect(errorsOf({ ...valid(), version: undefined })[0]).toMatch(/version/);
    expect(errorsOf({ ...valid(), version: '2.0' })[0]).toMatch(/2\.0/);
  });

  it('rejects malformed puzzles', () => {
    expect(errorsOf({ ...valid(), puzzle: puzzle().slice(0, 8) })[0]).toMatch(/9 lignes/);
    const bad = puzzle();
    bad[3]![4] = 10;
    expect(errorsOf({ ...valid(), puzzle: bad })[0]).toMatch(/puzzle\[3\]\[4\]/);
  });

  it('rejects out-of-range steps', () => {
    const errs = errorsOf({ ...valid(), steps: [{ row: 9, col: -1, value: 0 }] });
    expect(errs).toHaveLength(3);
  });

  it('rejects unknown step types', () => {
    expect(errorsOf({ ...valid(), steps: [{ type: 'eliminate', row: 0, col: 2, value: 1 }] })[0]).toMatch(
      /eliminate/,
    );
  });

  it('rejects steps that overwrite a given cell', () => {
    expect(errorsOf({ ...valid(), steps: [{ row: 0, col: 0, value: 1 }] })[0]).toMatch(/donnée initiale/);
  });
});

describe('loadTraceFromText', () => {
  it('reports invalid JSON', () => {
    const r = loadTraceFromText('{ not json');
    expect(r.ok).toBe(false);
  });

  it('loads the bundled example file', () => {
    const text = readFileSync(new URL('../../public/examples/example.json', import.meta.url), 'utf8');
    const r = loadTraceFromText(text);
    expect(r.ok).toBe(true);
  });
});
