/**
 * Reading and validating a trace from raw JSON.
 *
 * Validation checks the file's structure (shapes, ranges, indices, versions) and
 * a few replay rules (no step on a given cell; candidate steps and branch
 * attempts only on cells that are empty at that point of their line). It never
 * checks Sudoku rules, nor whether a branch outcome or the result is right.
 */
import {
  GRID_SIZE,
  SUPPORTED_VERSIONS,
  type Attempt,
  type BranchOutcome,
  type BranchStep,
  type Puzzle,
  type Step,
  type StepType,
  type Trace,
  type TraceResult,
} from './trace';

export type LoadResult =
  | { readonly ok: true; readonly trace: Trace }
  | { readonly ok: false; readonly errors: readonly string[] };

/** Parses JSON text and validates it as a trace. */
export function loadTraceFromText(text: string): LoadResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { ok: false, errors: [`JSON invalide : ${(e as Error).message}`] };
  }
  return validateTrace(data);
}

/** Validates an already-parsed value as a trace. Collects every error found. */
export function validateTrace(data: unknown): LoadResult {
  const errors: string[] = [];

  if (!isObject(data)) {
    return { ok: false, errors: ['Le document doit être un objet JSON.'] };
  }

  const version = data.version;
  if (typeof version !== 'string') {
    errors.push('Champ "version" manquant ou non textuel.');
  } else if (!(SUPPORTED_VERSIONS as readonly string[]).includes(version)) {
    errors.push(
      `Version "${version}" non prise en charge (attendu : ${SUPPORTED_VERSIONS.join(', ')}).`,
    );
  }

  const puzzle = validatePuzzle(data.puzzle, errors);
  const result = validateResult(data.result, version, errors);
  const ctx: Context = { puzzle, version, errors };
  const steps = validateLine(data.steps, 'steps', puzzle?.map((row) => [...row]) ?? null, 0, ctx);

  if (errors.length > 0 || puzzle === null || steps === null || typeof version !== 'string') {
    return { ok: false, errors };
  }
  return { ok: true, trace: result ? { version, puzzle, steps, result } : { version, puzzle, steps } };
}

const RESULTS: readonly TraceResult[] = ['solved', 'noSolution', 'stopped'];

/** The optional "result" field (v1.3). */
function validateResult(raw: unknown, version: unknown, errors: string[]): TraceResult | null {
  if (raw === undefined) return null;
  if (isKnownVersion(version) && !atLeast(version, V13)) {
    errors.push(`Le champ "result" demande la version "${V13}" ou plus.`);
    return null;
  }
  if (typeof raw !== 'string' || !(RESULTS as readonly string[]).includes(raw)) {
    errors.push(`"result" doit valoir ${quoted(RESULTS)}.`);
    return null;
  }
  return raw as TraceResult;
}

function validatePuzzle(raw: unknown, errors: string[]): Puzzle | null {
  if (!Array.isArray(raw) || raw.length !== GRID_SIZE) {
    errors.push(`"puzzle" doit être un tableau de ${GRID_SIZE} lignes.`);
    return null;
  }
  let valid = true;
  raw.forEach((row: unknown, r) => {
    if (!Array.isArray(row) || row.length !== GRID_SIZE) {
      errors.push(`"puzzle[${r}]" doit être un tableau de ${GRID_SIZE} valeurs.`);
      valid = false;
      return;
    }
    row.forEach((v: unknown, c) => {
      if (!isIntInRange(v, 0, 9)) {
        errors.push(`"puzzle[${r}][${c}]" doit être un entier entre 0 et 9.`);
        valid = false;
      }
    });
  });
  return valid ? (raw as number[][]) : null;
}

/** First format version that accepts each step type. */
const SINCE: Record<StepType, string> = {
  assign: '1.0',
  unassign: '1.1',
  eliminateCandidate: '1.2',
  restoreCandidate: '1.2',
  branch: '1.3',
};

/** First version with branches, "attempt", "wave" and "result". */
const V13 = '1.3';

const OUTCOMES: readonly BranchOutcome[] = ['invalid', 'exhausted', 'stopped'];

/**
 * Deepest nesting of branches accepted. Each level tries a digit in an empty
 * cell, so a real trace stays far below; this only bounds the recursion.
 */
const MAX_DEPTH = 81;

const isStepType = (t: unknown): t is StepType => typeof t === 'string' && Object.hasOwn(SINCE, t);

const isKnownVersion = (v: unknown): v is string =>
  typeof v === 'string' && (SUPPORTED_VERSIONS as readonly string[]).includes(v);

/** Whether `version` is at least `min`, by position in SUPPORTED_VERSIONS (unknown versions: no). */
function atLeast(version: unknown, min: string): boolean {
  const order = SUPPORTED_VERSIONS as readonly string[];
  return isKnownVersion(version) && order.indexOf(version) >= order.indexOf(min);
}

const quoted = (words: readonly string[]) => words.map((w) => `"${w}"`).join(', ');

interface Context {
  readonly puzzle: Puzzle | null;
  readonly version: unknown;
  readonly errors: string[];
}

/**
 * Validates one line of steps: the main line, or the inside of a branch.
 * `values` holds the cell values at the start of the line and is updated as
 * the line goes (null when unknown, e.g. after an invalid puzzle); a branch
 * validates its own line on a copy, so it never changes the line that holds it.
 * `path` names the line in messages, e.g. steps[83].steps.
 */
function validateLine(
  raw: unknown,
  path: string,
  values: number[][] | null,
  depth: number,
  ctx: Context,
): Step[] | null {
  const { puzzle, version, errors } = ctx;
  if (!Array.isArray(raw)) {
    errors.push(`"${path}" doit être un tableau.`);
    return null;
  }
  const steps: Step[] = [];

  raw.forEach((s: unknown, i) => {
    const stepPath = `${path}[${i}]`;
    const where = `"${stepPath}"`;
    if (!isObject(s)) {
      errors.push(`${where} doit être un objet.`);
      return;
    }
    // v1.0 files may omit "type"; an absent type means an assignment.
    const type = s.type ?? 'assign';
    if (!isStepType(type)) {
      errors.push(`${where} : type d'étape ${JSON.stringify(type)} non pris en charge.`);
      return;
    }
    // An unknown version is already reported; only check types against a known one.
    if (isKnownVersion(version) && !atLeast(version, SINCE[type])) {
      errors.push(`${where} : le type "${type}" demande la version "${SINCE[type]}" ou plus.`);
      return;
    }
    if (type === 'branch') {
      const branch = validateBranch(s, stepPath, values, depth, ctx);
      if (branch) steps.push(branch);
      return;
    }

    const { row, col } = s;
    let ok = true;
    if (!isIntInRange(row, 0, GRID_SIZE - 1)) {
      errors.push(`${where}.row doit être un entier entre 0 et 8.`);
      ok = false;
    }
    if (!isIntInRange(col, 0, GRID_SIZE - 1)) {
      errors.push(`${where}.col doit être un entier entre 0 et 8.`);
      ok = false;
    }
    const value = type === 'assign' ? validateValue(s.value, where, errors) : null;
    const candidates = type === 'assign' ? null : validateCandidates(s.candidates, where, errors);
    const wave = validateWave(s.wave, where, version, errors);
    const attempt = type === 'assign' ? validateAttempt(s.attempt, where, version, errors) : false;
    if (!ok || wave === null || attempt === null || (type === 'assign' ? value === null : candidates === null)) {
      return;
    }

    const r = row as number;
    const c = col as number;
    if (puzzle && puzzle[r]?.[c] !== 0) {
      errors.push(`${where} modifie la cellule (${r}, ${c}), qui est une donnée initiale.`);
      return;
    }
    const cellRow = values?.[r];
    if (cellRow && (type === 'eliminateCandidate' || type === 'restoreCandidate') && cellRow[c] !== 0) {
      errors.push(`${where} : "${type}" vise la cellule (${r}, ${c}), qui contient un chiffre à ce moment.`);
      return;
    }

    const labels = { ...(wave !== undefined && { wave }) };
    if (type === 'assign') {
      if (cellRow) cellRow[c] = value as number;
      steps.push({ type, row: r, col: c, value: value as number, ...(attempt && { attempt }), ...labels });
    } else {
      if (cellRow && type === 'unassign') cellRow[c] = 0;
      steps.push({ type, row: r, col: c, candidates: candidates as number[], ...labels });
    }
  });
  return steps;
}

/**
 * A branch step (v1.3): "try" must name a cell that is not given and is empty
 * at that point of the line; its "steps" are validated as a line of their own,
 * starting from the current values with the tried digit placed.
 */
function validateBranch(
  s: Record<string, unknown>,
  path: string,
  values: number[][] | null,
  depth: number,
  ctx: Context,
): BranchStep | null {
  const { puzzle, errors } = ctx;
  const where = `"${path}"`;
  if (depth >= MAX_DEPTH) {
    errors.push(`${where} : trop de branches imbriquées (au plus ${MAX_DEPTH}).`);
    return null;
  }
  let ok = true;
  const fail = (message: string) => {
    errors.push(message);
    ok = false;
  };

  let tried: Attempt | null = null;
  const t = s.try;
  if (!isObject(t)) {
    fail(`${where}.try doit être un objet { "row", "col", "value" }.`);
  } else {
    const okRow = isIntInRange(t.row, 0, GRID_SIZE - 1);
    const okCol = isIntInRange(t.col, 0, GRID_SIZE - 1);
    if (!okRow) fail(`${where}.try.row doit être un entier entre 0 et 8.`);
    if (!okCol) fail(`${where}.try.col doit être un entier entre 0 et 8.`);
    const value = validateValue(t.value, `${where}.try`, errors);
    if (value === null) ok = false;
    if (okRow && okCol && value !== null) {
      const r = t.row as number;
      const c = t.col as number;
      if (puzzle && puzzle[r]?.[c] !== 0) {
        fail(`${where} essaie une valeur dans la cellule (${r}, ${c}), qui est une donnée initiale.`);
      } else if (values?.[r]?.[c]) {
        fail(`${where} essaie une valeur dans la cellule (${r}, ${c}), qui contient un chiffre à ce moment.`);
      } else {
        tried = { row: r, col: c, value };
      }
    }
  }

  const outcome = s.outcome;
  if (typeof outcome !== 'string' || !(OUTCOMES as readonly string[]).includes(outcome)) {
    fail(`${where}.outcome doit valoir ${quoted(OUTCOMES)}.`);
  }

  // The branch's own line starts from the current values with the tried digit placed.
  let inner: number[][] | null = null;
  if (tried && values) {
    inner = values.map((row) => [...row]);
    inner[tried.row]![tried.col] = tried.value;
  }
  const steps = validateLine(s.steps, `${path}.steps`, inner, depth + 1, ctx);

  if (!ok || !tried || steps === null) return null;
  return { type: 'branch', tried, outcome: outcome as BranchOutcome, steps };
}

/** Optional wave number (v1.3): an integer, 1 or more. undefined when absent, null when invalid. */
function validateWave(v: unknown, where: string, version: unknown, errors: string[]): number | undefined | null {
  if (v === undefined) return undefined;
  if (isKnownVersion(version) && !atLeast(version, V13)) {
    errors.push(`${where} : le champ "wave" demande la version "${V13}" ou plus.`);
    return null;
  }
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 1) {
    errors.push(`${where}.wave doit être un entier supérieur ou égal à 1.`);
    return null;
  }
  return v;
}

/** Optional "attempt" flag of an assign (v1.3). Only true is kept; null when invalid. */
function validateAttempt(v: unknown, where: string, version: unknown, errors: string[]): boolean | null {
  if (v === undefined) return false;
  if (isKnownVersion(version) && !atLeast(version, V13)) {
    errors.push(`${where} : le champ "attempt" demande la version "${V13}" ou plus.`);
    return null;
  }
  if (typeof v !== 'boolean') {
    errors.push(`${where}.attempt doit valoir true ou false.`);
    return null;
  }
  return v;
}

function validateValue(v: unknown, where: string, errors: string[]): number | null {
  if (!isIntInRange(v, 1, 9)) {
    errors.push(`${where}.value doit être un entier entre 1 et 9.`);
    return null;
  }
  return v as number;
}

/** Candidates: distinct integers 1–9 (possibly none), returned sorted. */
function validateCandidates(v: unknown, where: string, errors: string[]): number[] | null {
  if (!Array.isArray(v)) {
    errors.push(`${where}.candidates doit être un tableau d'entiers entre 1 et 9.`);
    return null;
  }
  if (!v.every((d) => isIntInRange(d, 1, 9))) {
    errors.push(`${where}.candidates ne doit contenir que des entiers entre 1 et 9.`);
    return null;
  }
  const digits = v as number[];
  if (new Set(digits).size !== digits.length) {
    errors.push(`${where}.candidates contient des doublons.`);
    return null;
  }
  return [...digits].sort((a, b) => a - b);
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isIntInRange(v: unknown, min: number, max: number): boolean {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
}
