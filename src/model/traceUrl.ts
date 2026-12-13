/**
 * Page link parameters (`?trace=` to load a trace, `?step=` to open it at a step)
 * and URL checks.
 *
 * Pure functions only; the actual network request lives in the UI layer.
 */

export const TRACE_PARAM = 'trace';
export const STEP_PARAM = 'step';

/** The `?trace=` value of a page's query string, or null if absent or blank. */
export function traceParam(search: string): string | null {
  const value = new URLSearchParams(search).get(TRACE_PARAM)?.trim();
  return value ? value : null;
}

/**
 * The `?step=` value as a position path: `40` is step 40 of the main line,
 * `84.12` is step 12 inside the branch that is step 84, and so on.
 * Null if absent or not dot-separated non-negative integers.
 */
export function stepParam(search: string): readonly number[] | null {
  const value = new URLSearchParams(search).get(STEP_PARAM)?.trim() ?? '';
  return /^\d+(\.\d+)*$/.test(value) ? value.split('.').map(Number) : null;
}

/** The `?step=` value for a position path, or null at the very start ([0]) so the link stays short. */
export function stepValue(path: readonly number[]): string | null {
  return path.length === 1 && path[0] === 0 ? null : path.join('.');
}

export type UrlResult = { readonly ok: true; readonly url: URL } | { readonly ok: false; readonly error: string };

/**
 * Resolves a user-given address against the page's base URL.
 * Relative addresses (e.g. `examples/example.json`) point to files served with the app.
 * Only http(s) is accepted.
 */
export function resolveTraceUrl(raw: string, base: string): UrlResult {
  let url: URL;
  try {
    url = new URL(raw.trim(), base);
  } catch {
    return { ok: false, error: `Adresse invalide : ${raw}` };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, error: `Seules les adresses http(s) sont acceptées : ${raw}` };
  }
  return { ok: true, url };
}

/** `href` with the query parameter `name` set to `value`, or removed when `value` is null. */
export function withParam(href: string, name: string, value: string | null): string {
  const url = new URL(href);
  if (value === null) url.searchParams.delete(name);
  else url.searchParams.set(name, value);
  return url.toString();
}
