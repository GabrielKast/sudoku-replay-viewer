/**
 * Reading and validating a trace from raw JSON.
 *
 * Validation checks the file's structure (shapes, ranges, indices, versions) and
 * a few replay rules (no step on a given cell; candidate steps only on cells
 * that are empty at that point). It never checks Sudoku rules.
 */
import { GRID_SIZE, SUPPORTED_VERSIONS, type Puzzle, type Step, type StepType, type Trace } from './trace';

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
  const steps = validateSteps(data.steps, puzzle, version, errors);

  if (errors.length > 0 || puzzle === null || steps === null || typeof version !== 'string') {
    return { ok: false, errors };
  }
  return { ok: true, trace: { version, puzzle, steps } };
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
};

const isStepType = (t: unknown): t is StepType => typeof t === 'string' && Object.hasOwn(SINCE, t);

/** Whether `version` is at least `min`, by position in SUPPORTED_VERSIONS (unknown versions: no). */
function atLeast(version: unknown, min: string): boolean {
  const order = SUPPORTED_VERSIONS as readonly string[];
  return typeof version === 'string' && order.includes(version) && order.indexOf(version) >= order.indexOf(min);
}

function validateSteps(
  raw: unknown,
  puzzle: Puzzle | null,
  version: unknown,
  errors: string[],
): Step[] | null {
  if (!Array.isArray(raw)) {
    errors.push('"steps" doit être un tableau.');
    return null;
  }
  const knownVersion = typeof version === 'string' && (SUPPORTED_VERSIONS as readonly string[]).includes(version);
  // Cell values as the replay goes, to check rules that depend on earlier steps.
  const values = puzzle?.map((row) => [...row]) ?? null;
  const steps: Step[] = [];

  raw.forEach((s: unknown, i) => {
    const where = `"steps[${i}]"`;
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
    if (knownVersion && !atLeast(version, SINCE[type])) {
      errors.push(`${where} : le type "${type}" demande la version "${SINCE[type]}" ou plus.`);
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
    if (!ok || (type === 'assign' ? value === null : candidates === null)) return;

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

    if (type === 'assign') {
      if (cellRow) cellRow[c] = value as number;
      steps.push({ type, row: r, col: c, value: value as number });
    } else {
      if (cellRow && type === 'unassign') cellRow[c] = 0;
      steps.push({ type, row: r, col: c, candidates: candidates as number[] });
    }
  });
  return steps;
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
