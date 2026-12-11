"""Norvig's Sudoku solver (https://norvig.com/sudoku.py), ported to Python 3,
instrumented to emit a trace in the Sudoku Replay Viewer v1.1 JSON format.

The algorithm (assign / eliminate / search) is unchanged. Instrumentation:
- each time an initially-empty square is reduced to a single value, an
  "assign" event is emitted (and recorded in the per-branch log);
- when a search branch fails, every square fixed in that branch gets an
  "unassign" event, newest first, carrying the candidates the solver had for
  that square before the branch started.
So the trace contains every branch tried, including the dead ends.

Not part of the viewer app: it lives in tools/ so the app itself keeps no
solving logic. Do not import it from src/.

Usage: python3 tools/norvig_trace.py <puzzle-81-chars> <output.json>
"""
import json
import sys

def cross(A, B):
    return [a + b for a in A for b in B]

digits = '123456789'
rows = 'ABCDEFGHI'
cols = digits
squares = cross(rows, cols)
unitlist = ([cross(rows, c) for c in cols] +
            [cross(r, cols) for r in rows] +
            [cross(rs, cs) for rs in ('ABC', 'DEF', 'GHI') for cs in ('123', '456', '789')])
units = {s: [u for u in unitlist if s in u] for s in squares}
peers = {s: sorted(set(sum(units[s], [])) - {s}) for s in squares}  # sorted: deterministic order

LOG = '_log'      # list of (square, digit) in the order squares became fixed
EMPTY = '_empty'  # squares empty in the initial puzzle
SCHEMA_URL = 'https://gabrielkast.github.io/sudoku-replay-viewer/schema/trace.schema.json'
EVENTS = []       # global, chronological: ('assign', s, d) or ('unassign', s, candidates)

def parse_grid(grid):
    values = {s: digits for s in squares}
    gv = grid_values(grid)
    values[LOG] = []
    values[EMPTY] = frozenset(s for s, d in gv.items() if d not in digits)
    for s, d in gv.items():
        if d in digits and not assign(values, s, d):
            return False
    return values

def grid_values(grid):
    chars = [c for c in grid if c in digits or c in '0.']
    assert len(chars) == 81
    return dict(zip(squares, chars))

def assign(values, s, d):
    other_values = values[s].replace(d, '')
    if all(eliminate(values, s, d2) for d2 in other_values):
        return values
    return False

def eliminate(values, s, d):
    if d not in values[s]:
        return values
    values[s] = values[s].replace(d, '')
    if len(values[s]) == 0:
        return False
    elif len(values[s]) == 1:
        d2 = values[s]
        if s in values[EMPTY]:
            values[LOG].append((s, d2))  # instrumentation
            EVENTS.append(('assign', s, d2))
        if not all(eliminate(values, s2, d2) for s2 in peers[s]):
            return False
    for u in units[s]:
        dplaces = [s for s in u if d in values[s]]
        if len(dplaces) == 0:
            return False
        elif len(dplaces) == 1:
            if not assign(values, dplaces[0], d):
                return False
    return values

def search(values):
    if values is False:
        return False
    if all(len(values[s]) == 1 for s in squares):
        return values
    n, s = min((len(values[s]), s) for s in squares if len(values[s]) > 1)
    for d in values[s]:
        copy = values.copy()
        copy[LOG] = list(values[LOG])
        result = search(assign(copy, s, d))
        if result:
            return result
        # Branch failed: undo, in reverse order, every square it fixed.
        for s2, _ in reversed(copy[LOG][len(values[LOG]):]):
            EVENTS.append(('unassign', s2, values[s2]))
    return False

def solve(grid):
    return search(parse_grid(grid))

def to_trace(grid, values):
    gv = grid_values(grid)
    puzzle = [[int(gv[r + c]) if gv[r + c] in digits else 0 for c in cols] for r in rows]
    def step(kind, s, x):
        rc = {'row': rows.index(s[0]), 'col': cols.index(s[1])}
        if kind == 'assign':
            return {'type': 'assign', **rc, 'value': int(x)}
        return {'type': 'unassign', **rc, 'candidates': sorted(int(c) for c in x)}
    steps = [step(*e) for e in EVENTS]
    return {'version': '1.1', 'puzzle': puzzle, 'steps': steps}

def check(grid, values, trace):
    """Replaying the trace must give the solution, and never touch a given square."""
    for u in unitlist:
        assert {values[s] for s in u} == set(digits), 'solution is valid'
    g = [row[:] for row in trace['puzzle']]
    for st in trace['steps']:
        assert trace['puzzle'][st['row']][st['col']] == 0, 'never touches a given square'
        assert st['type'] != 'assign' or g[st['row']][st['col']] == 0, 'assign only on an empty square'
        g[st['row']][st['col']] = st.get('value', 0)
    for r, row in enumerate(rows):
        for c, col in enumerate(cols):
            assert g[r][c] == int(values[row + col]), 'replay ends on the solution'

def write_trace(trace, path):
    lines = ['{', '  "$schema": ' + json.dumps(SCHEMA_URL) + ',',
             '  "version": ' + json.dumps(trace['version']) + ',', '  "puzzle": [',
             ',\n'.join('    ' + json.dumps(r) for r in trace['puzzle']),
             '  ],', '  "steps": [',
             ',\n'.join('    ' + json.dumps(s) for s in trace['steps']),
             '  ]', '}', '']
    with open(path, 'w') as f:
        f.write('\n'.join(lines))

if __name__ == '__main__':
    grid, out = sys.argv[1], sys.argv[2]
    values = solve(grid)
    if not values:
        sys.exit('no solution')
    trace = to_trace(grid, values)
    check(grid, values, trace)
    write_trace(trace, out)
    n_un = sum(st['type'] == 'unassign' for st in trace['steps'])
    print(f'{out}: {len(trace["steps"])} steps ({n_un} unassign)')
