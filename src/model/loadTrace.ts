/**
 * Reading and validating a trace from raw JSON.
 *
 * Validation checks the file's structure only (shapes, ranges, indices).
 * It never checks Sudoku rules: the viewer replays whatever the trace says.
 */
import { GRID_SIZE, SUPPORTED_VERSIONS, type Puzzle, type Step, type Trace } from './trace';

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
  const steps = validateSteps(data.steps, puzzle, errors);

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

function validateSteps(raw: unknown, puzzle: Puzzle | null, errors: string[]): Step[] | null {
  if (!Array.isArray(raw)) {
    errors.push('"steps" doit être un tableau.');
    return null;
  }
  const steps: Step[] = [];
  raw.forEach((s: unknown, i) => {
    const where = `"steps[${i}]"`;
    if (!isObject(s)) {
      errors.push(`${where} doit être un objet.`);
      return;
    }
    // v1 files may omit "type"; an absent type means an assignment.
    const type = s.type ?? 'assign';
    if (type !== 'assign') {
      errors.push(`${where} : type d'étape ${JSON.stringify(type)} non pris en charge.`);
      return;
    }
    const { row, col, value } = s;
    let ok = true;
    if (!isIntInRange(row, 0, GRID_SIZE - 1)) {
      errors.push(`${where}.row doit être un entier entre 0 et 8.`);
      ok = false;
    }
    if (!isIntInRange(col, 0, GRID_SIZE - 1)) {
      errors.push(`${where}.col doit être un entier entre 0 et 8.`);
      ok = false;
    }
    if (!isIntInRange(value, 1, 9)) {
      errors.push(`${where}.value doit être un entier entre 1 et 9.`);
      ok = false;
    }
    if (!ok) return;
    const r = row as number;
    const c = col as number;
    if (puzzle && puzzle[r]?.[c] !== 0) {
      errors.push(`${where} modifie la cellule (${r}, ${c}), qui est une donnée initiale.`);
      return;
    }
    steps.push({ type: 'assign', row: r, col: c, value: value as number });
  });
  return steps;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isIntInRange(v: unknown, min: number, max: number): boolean {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
}
