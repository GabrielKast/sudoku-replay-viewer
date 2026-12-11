import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchText } from './fetchText';

const url = new URL('https://example.org/trace.json');

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchText', () => {
  it('returns the body on success', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"a":1}'))));
    await expect(fetchText(url)).resolves.toBe('{"a":1}');
  });

  it('reports HTTP errors with the status', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('', { status: 404, statusText: 'Not Found' }))));
    await expect(fetchText(url)).rejects.toThrow('404 Not Found');
  });

  it('explains network or CORS failures', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    await expect(fetchText(url)).rejects.toThrow(/example\.org.*CORS/);
  });

  it('lets aborts through unchanged', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new DOMException('aborted', 'AbortError'))));
    await expect(fetchText(url)).rejects.toMatchObject({ name: 'AbortError' });
  });
});
