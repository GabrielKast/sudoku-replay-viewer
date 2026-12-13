import { readdirSync, readFileSync } from 'node:fs';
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

describe('unassign steps', () => {
  const v11 = (steps: unknown[]) => ({ ...valid(), version: '1.1', steps });

  it('accepts unassign in version 1.1 and sorts candidates', () => {
    const r = validateTrace(v11([{ type: 'unassign', row: 0, col: 2, candidates: [9, 1, 4] }]));
    expect(r.ok ? r.trace.steps[0] : r.errors).toEqual({ type: 'unassign', row: 0, col: 2, candidates: [1, 4, 9] });
  });

  it('accepts an empty candidate list', () => {
    expect(validateTrace(v11([{ type: 'unassign', row: 0, col: 2, candidates: [] }])).ok).toBe(true);
  });

  it('rejects unassign in version 1.0', () => {
    expect(errorsOf({ ...valid(), steps: [{ type: 'unassign', row: 0, col: 2, candidates: [1] }] })[0]).toMatch(
      /1\.1/,
    );
  });

  it('rejects missing, out-of-range or duplicate candidates', () => {
    expect(errorsOf(v11([{ type: 'unassign', row: 0, col: 2 }]))[0]).toMatch(/candidates/);
    expect(errorsOf(v11([{ type: 'unassign', row: 0, col: 2, candidates: [0, 10] }]))[0]).toMatch(/entre 1 et 9/);
    expect(errorsOf(v11([{ type: 'unassign', row: 0, col: 2, candidates: [3, 3] }]))[0]).toMatch(/doublons/);
  });

  it('rejects unassign on a given cell', () => {
    expect(errorsOf(v11([{ type: 'unassign', row: 0, col: 0, candidates: [1] }]))[0]).toMatch(/donnée initiale/);
  });
});

describe('candidate steps (v1.2)', () => {
  const v = (version: string, steps: unknown[]) => ({ ...valid(), version, steps });
  const elim = (candidates: unknown) => ({ type: 'eliminateCandidate', row: 0, col: 2, candidates });

  it('accepts eliminateCandidate and restoreCandidate in 1.2, with sorted candidates', () => {
    const r = validateTrace(v('1.2', [elim([4, 1]), { type: 'restoreCandidate', row: 0, col: 2, candidates: [1, 4, 9] }]));
    expect(r.ok ? r.trace.steps : r.errors).toEqual([
      { type: 'eliminateCandidate', row: 0, col: 2, candidates: [1, 4] },
      { type: 'restoreCandidate', row: 0, col: 2, candidates: [1, 4, 9] },
    ]);
  });

  it('accepts an empty candidate list (dead end)', () => {
    expect(validateTrace(v('1.2', [elim([])])).ok).toBe(true);
  });

  it('rejects candidate steps before 1.2, and unassign in 1.0', () => {
    expect(errorsOf(v('1.1', [elim([1])]))[0]).toMatch(/"1\.2"/);
    expect(errorsOf(v('1.0', [{ type: 'unassign', row: 0, col: 2, candidates: [1] }]))[0]).toMatch(/"1\.1"/);
  });

  it('accepts unassign in 1.2', () => {
    expect(validateTrace(v('1.2', [{ type: 'unassign', row: 0, col: 2, candidates: [1] }])).ok).toBe(true);
  });

  it('rejects a candidate step on a cell holding a digit at that point', () => {
    const errs = errorsOf(v('1.2', [{ row: 0, col: 2, value: 4 }, elim([1])]));
    expect(errs[0]).toMatch(/steps\[1\].*contient un chiffre/);
  });

  it('accepts it again once the digit is unassigned', () => {
    const steps = [{ row: 0, col: 2, value: 4 }, { type: 'unassign', row: 0, col: 2, candidates: [1, 4] }, elim([1])];
    expect(validateTrace(v('1.2', steps)).ok).toBe(true);
  });

  it('rejects candidate steps without valid candidates', () => {
    expect(errorsOf(v('1.2', [{ type: 'eliminateCandidate', row: 0, col: 2 }]))[0]).toMatch(/candidates/);
    expect(errorsOf(v('1.2', [elim([2, 2])]))[0]).toMatch(/doublons/);
  });
});

describe('branches and other v1.3 fields', () => {
  const v13 = (steps: unknown[], extra: object = {}) => ({ ...valid(), version: '1.3', steps, ...extra });
  const branch = (steps: unknown[] = [], extra: object = {}) => ({
    type: 'branch',
    try: { row: 0, col: 2, value: 6 },
    outcome: 'invalid',
    steps,
    ...extra,
  });
  const ok = (data: unknown) => {
    const r = validateTrace(data);
    expect(r.ok ? [] : r.errors).toEqual([]);
    return r.ok ? r.trace : null;
  };

  it('keeps branches (with "try" as tried), attempt, wave and result', () => {
    const trace = ok(
      v13(
        [
          branch([{ row: 0, col: 3, value: 1, wave: 1 }], { outcome: 'exhausted' }),
          { row: 0, col: 2, value: 9, attempt: true, wave: 2 },
        ],
        { result: 'solved' },
      ),
    );
    expect(trace).toMatchObject({
      result: 'solved',
      steps: [
        {
          type: 'branch',
          tried: { row: 0, col: 2, value: 6 },
          outcome: 'exhausted',
          steps: [{ type: 'assign', row: 0, col: 3, value: 1, wave: 1 }],
        },
        { type: 'assign', row: 0, col: 2, value: 9, attempt: true, wave: 2 },
      ],
    });
  });

  it('adds no field the file does not have, and drops attempt: false', () => {
    expect(ok(v13([{ row: 0, col: 2, value: 4, attempt: false }]))).toEqual({
      version: '1.3',
      puzzle: puzzle(),
      steps: [{ type: 'assign', row: 0, col: 2, value: 4 }],
    });
  });

  it('rejects the new fields and step type before 1.3', () => {
    const v12 = (steps: unknown[], extra: object = {}) => ({ ...v13(steps, extra), version: '1.2' });
    expect(errorsOf(v12([branch()]))[0]).toMatch(/"branch" demande la version "1\.3"/);
    expect(errorsOf(v12([{ row: 0, col: 2, value: 4, attempt: true }]))[0]).toMatch(/"attempt" demande/);
    expect(errorsOf(v12([{ row: 0, col: 2, value: 4, wave: 1 }]))[0]).toMatch(/"wave" demande/);
    expect(errorsOf(v12([], { result: 'solved' }))[0]).toMatch(/"result" demande/);
  });

  it('a branch changes nothing on its line', () => {
    // The tried cell is still empty after the branch: the next steps may use it.
    ok(v13([branch(), { type: 'eliminateCandidate', row: 0, col: 2, candidates: [9] }, { row: 0, col: 2, value: 9 }]));
  });

  it('a branch starts from its line with the tried digit placed', () => {
    const errs = errorsOf(v13([branch([{ type: 'eliminateCandidate', row: 0, col: 2, candidates: [1] }])]));
    expect(errs[0]).toMatch(/"steps\[0\]\.steps\[0\]" : "eliminateCandidate" vise la cellule \(0, 2\), qui contient un chiffre/);
    // Steps of the line before the branch count inside it.
    expect(errorsOf(v13([{ row: 0, col: 3, value: 1 }, branch([branch([], { try: { row: 0, col: 3, value: 2 } })])]))[0]).toMatch(
      /"steps\[1\]\.steps\[0\]" essaie une valeur dans la cellule \(0, 3\), qui contient un chiffre/,
    );
  });

  it('what happens inside a branch stays inside it', () => {
    // The branch fills (0, 3); after it, the line may still try (0, 3).
    ok(v13([branch([{ row: 0, col: 3, value: 1 }]), branch([], { try: { row: 0, col: 3, value: 2 } })]));
  });

  it('rejects a try on a given cell or a cell holding a digit', () => {
    expect(errorsOf(v13([branch([], { try: { row: 0, col: 0, value: 6 } })]))[0]).toMatch(/donnée initiale/);
    expect(errorsOf(v13([{ row: 0, col: 2, value: 4 }, branch()]))[0]).toMatch(/contient un chiffre à ce moment/);
  });

  it('reports malformed branches with their path', () => {
    expect(errorsOf(v13([{ type: 'branch', outcome: 'invalid', steps: [] }]))[0]).toMatch(/"steps\[0\]"\.try doit être un objet/);
    expect(errorsOf(v13([branch([], { outcome: 'won' })]))[0]).toMatch(/outcome doit valoir "invalid", "exhausted", "stopped"/);
    expect(errorsOf(v13([branch([], { steps: undefined })]))[0]).toMatch(/"steps\[0\]\.steps" doit être un tableau/);
    expect(errorsOf(v13([branch([{ row: 0, col: 3, value: 0 }])]))[0]).toMatch(/"steps\[0\]\.steps\[0\]"\.value/);
  });

  it('rejects invalid wave, attempt and result values', () => {
    expect(errorsOf(v13([{ row: 0, col: 2, value: 4, wave: 0 }]))[0]).toMatch(/wave/);
    expect(errorsOf(v13([{ row: 0, col: 2, value: 4, attempt: 1 }]))[0]).toMatch(/attempt/);
    expect(errorsOf(v13([], { result: 'won' }))[0]).toMatch(/"result" doit valoir/);
  });

  it('bounds the nesting depth', () => {
    let steps: unknown[] = [];
    for (let i = 0; i < 100; i++) steps = [{ type: 'branch', try: { row: 9, col: 0, value: 1 }, outcome: 'invalid', steps }];
    expect(errorsOf(v13(steps)).some((e) => /trop de branches imbriquées/.test(e))).toBe(true);
  });
});

describe('loadTraceFromText', () => {
  it('reports invalid JSON', () => {
    const r = loadTraceFromText('{ not json');
    expect(r.ok).toBe(false);
  });

  const examplesDir = new URL('../../public/examples/', import.meta.url);
  const exampleFiles = readdirSync(examplesDir).filter((f) => f.endsWith('.json'));

  it('finds the bundled example files', () => {
    expect(exampleFiles).toContain('example.json');
  });

  it.each(exampleFiles)('loads the bundled example %s', (file) => {
    const r = loadTraceFromText(readFileSync(new URL(file, examplesDir), 'utf8'));
    expect(r.ok ? [] : r.errors).toEqual([]);
  });
});
