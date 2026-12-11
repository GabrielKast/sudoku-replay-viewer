import { describe, expect, it } from 'vitest';
import { resolveTraceUrl, traceParam, withTraceParam } from './traceUrl';

const BASE = 'http://localhost:5173/';

describe('traceParam', () => {
  it('reads the trace parameter', () => {
    expect(traceParam('?trace=examples/example.json')).toBe('examples/example.json');
    expect(traceParam('?trace=https%3A%2F%2Fa.org%2Ft.json&x=1')).toBe('https://a.org/t.json');
  });

  it('returns null when absent or blank', () => {
    expect(traceParam('')).toBeNull();
    expect(traceParam('?other=1')).toBeNull();
    expect(traceParam('?trace=%20%20')).toBeNull();
  });
});

describe('resolveTraceUrl', () => {
  it('resolves relative addresses against the page', () => {
    const r = resolveTraceUrl('examples/example.json', 'http://h.org/viewer/?trace=x');
    expect(r.ok && r.url.href).toBe('http://h.org/viewer/examples/example.json');
  });

  it('keeps absolute http(s) addresses', () => {
    const r = resolveTraceUrl(' https://raw.githubusercontent.com/u/r/main/t.json ', BASE);
    expect(r.ok && r.url.href).toBe('https://raw.githubusercontent.com/u/r/main/t.json');
  });

  it('rejects other protocols', () => {
    for (const bad of ['javascript:alert(1)', 'file:///etc/passwd', 'data:application/json,{}']) {
      const r = resolveTraceUrl(bad, BASE);
      expect(r.ok).toBe(false);
    }
  });

  it('rejects unparsable addresses', () => {
    expect(resolveTraceUrl('http://', BASE).ok).toBe(false);
  });
});

describe('withTraceParam', () => {
  it('sets, replaces and removes the parameter, keeping the rest', () => {
    const set = withTraceParam('http://h.org/v/?a=1#x', 'https://a.org/t.json');
    expect(new URL(set).searchParams.get('trace')).toBe('https://a.org/t.json');
    expect(new URL(set).searchParams.get('a')).toBe('1');
    expect(new URL(set).hash).toBe('#x');
    expect(withTraceParam(set, null)).toBe('http://h.org/v/?a=1#x');
  });
});
