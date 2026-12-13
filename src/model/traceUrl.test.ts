import { describe, expect, it } from 'vitest';
import { resolveTraceUrl, stepParam, stepValue, traceParam, withParam } from './traceUrl';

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

describe('stepParam', () => {
  it('reads a main-line step as a one-number path', () => {
    expect(stepParam('?step=40')).toEqual([40]);
    expect(stepParam('?trace=x&step=0')).toEqual([0]);
  });

  it('reads a step inside branches as a dotted path', () => {
    expect(stepParam('?step=84.12')).toEqual([84, 12]);
    expect(stepParam('?step=84.20.3')).toEqual([84, 20, 3]);
    expect(stepParam('?step=84.0')).toEqual([84, 0]);
  });

  it('returns null when absent or not dot-separated non-negative integers', () => {
    for (const bad of ['', '?step=', '?step=-3', '?step=2.', '?step=.5', '?step=1..2', '?step=abc', '?step=1e3']) {
      expect(stepParam(bad)).toBeNull();
    }
  });
});

describe('stepValue', () => {
  it('writes a path with dots, and nothing at the very start', () => {
    expect(stepValue([84, 12])).toBe('84.12');
    expect(stepValue([7])).toBe('7');
    expect(stepValue([0])).toBeNull();
    expect(stepValue([84, 0])).toBe('84.0');
  });
});

describe('withParam', () => {
  it('sets, replaces and removes a parameter, keeping the rest', () => {
    const set = withParam('http://h.org/v/?a=1#x', 'trace', 'https://a.org/t.json');
    expect(new URL(set).searchParams.get('trace')).toBe('https://a.org/t.json');
    expect(new URL(set).searchParams.get('a')).toBe('1');
    expect(new URL(set).hash).toBe('#x');
    expect(withParam(withParam(set, 'step', '4'), 'step', '5')).toContain('step=5');
    expect(withParam(set, 'trace', null)).toBe('http://h.org/v/?a=1#x');
  });
});
