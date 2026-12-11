/**
 * Loading a trace from a URL: the `?trace=` page parameter and URL checks.
 *
 * Pure functions only; the actual network request lives in the UI layer.
 */

export const TRACE_PARAM = 'trace';

/** The `?trace=` value of a page's query string, or null if absent or blank. */
export function traceParam(search: string): string | null {
  const value = new URLSearchParams(search).get(TRACE_PARAM)?.trim();
  return value ? value : null;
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

/** `href` with its `?trace=` parameter set to `value`, or removed when `value` is null. */
export function withTraceParam(href: string, value: string | null): string {
  const url = new URL(href);
  if (value === null) url.searchParams.delete(TRACE_PARAM);
  else url.searchParams.set(TRACE_PARAM, value);
  return url.toString();
}
