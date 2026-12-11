"""Norvig's Sudoku solver (https://norvig.com/sudoku.py), ported to Python 3,
instrumented to emit a trace in the Sudoku Replay Viewer JSON format
(v1.1, or v1.2 with --candidates).

The algorithm (assign / eliminate / search) is unchanged. Instrumentation:
- each time an initially-empty square is reduced to a single value, an
  "assign" event is emitted (and recorded in the per-branch log);
- when a search branch fails, every square fixed in that branch gets an
  "unassign" event, newest first, carrying the candidates the solver had for
  that square before the branch started.
So the trace contains every branch tried, including the dead ends.

With --candidates (v1.2), candidate changes are traced too:
- "eliminateCandidate" when the solver narrows an empty square's candidates;
- "restoreCandidate" when a failed branch is undone and an empty square gets
  its candidates back.
To keep the trace readable, a candidate step is only emitted when it changes
what the viewer shows. The viewer never shows a digit already placed in the
cell's row, column or block, so those trivial eliminations are left out.

Not part of the viewer app: it lives in tools/ so the app itself keeps no
solving logic. Do not import it from src/.

Usage: python3 tools/norvig_trace.py [--candidates] <puzzle-81-chars> <output.json>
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
EVENTS = []       # global, chronological: (type, square, digit or candidates)
CANDIDATES = False  # --candidates: also emit candidate steps (v1.2)

class Shown:
    """What the viewer displays after the events emitted so far."""
    def __init__(self):
        self.value = {s: 0 for s in squares}
        self.listed = {s: None for s in squares}  # trace-given candidates, or None

    def set_puzzle(self, gv):
        for s, d in gv.items():
            self.value[s] = int(d) if d in digits else 0

    def candidates(self, s):
        """Same rule as displayCandidates in src/replay/candidates.ts."""
        used = {self.value[p] for p in peers[s]}
        free = frozenset(int(d) for d in digits if int(d) not in used)
        return free if self.listed[s] is None else free & self.listed[s]

SHOWN = Shown()

def emit(kind, s, x):
    """Records an event and updates what the viewer shows."""
    EVENTS.append((kind, s, x))
    if kind == 'assign':
        SHOWN.value[s], SHOWN.listed[s] = int(x), None
    else:
        if kind == 'unassign':
            SHOWN.value[s] = 0
        SHOWN.listed[s] = frozenset(int(c) for c in x)

def emit_candidates(kind, s, cands):
    """Emits a candidate step for an empty square if it changes what is shown."""
    if not CANDIDATES or SHOWN.value[s] != 0:
        return
    shown = SHOWN.candidates(s)
    used = {SHOWN.value[p] for p in peers[s]}
    after = {int(c) for c in cands} - used  # what the viewer would show after the step
    if after != shown:
        emit(kind, s, cands)

def parse_grid(grid):
    values = {s: digits for s in squares}
    gv = grid_values(grid)
    values[LOG] = []
    values[EMPTY] = frozenset(s for s, d in gv.items() if d not in digits)
    SHOWN.set_puzzle(gv)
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
        if s in values[EMPTY]:
            emit_candidates('eliminateCandidate', s, '')  # dead end: no candidate left
        return False
    elif len(values[s]) == 1:
        d2 = values[s]
        if s in values[EMPTY]:
            values[LOG].append((s, d2))  # instrumentation
            emit('assign', s, d2)
        if not all(eliminate(values, s2, d2) for s2 in peers[s]):
            return False
    elif s in values[EMPTY]:
        emit_candidates('eliminateCandidate', s, values[s])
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
        # Branch failed: undo, in reverse order, every square it fixed,
        # then give the other empty squares their candidates back.
        for s2, _ in reversed(copy[LOG][len(values[LOG]):]):
            emit('unassign', s2, values[s2])
        for s2 in sorted(values[EMPTY]):
            if len(values[s2]) > 1:
                emit_candidates('restoreCandidate', s2, values[s2])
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
        return {'type': kind, **rc, 'candidates': sorted(int(c) for c in x)}
    steps = [step(*e) for e in EVENTS]
    return {'version': '1.2' if CANDIDATES else '1.1', 'puzzle': puzzle, 'steps': steps}

def check(grid, values, trace):
    """Replaying the trace must give the solution, and never touch a given square."""
    for u in unitlist:
        assert {values[s] for s in u} == set(digits), 'solution is valid'
    g = [row[:] for row in trace['puzzle']]
    for st in trace['steps']:
        r, c = st['row'], st['col']
        assert trace['puzzle'][r][c] == 0, 'never touches a given square'
        if st['type'] in ('assign', 'eliminateCandidate', 'restoreCandidate'):
            assert g[r][c] == 0, f"{st['type']} only on an empty square"
        if st['type'] in ('assign', 'unassign'):
            g[r][c] = st.get('value', 0)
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
    args = sys.argv[1:]
    if '--candidates' in args:
        CANDIDATES = True
        args.remove('--candidates')
    grid, out = args
    values = solve(grid)
    if not values:
        sys.exit('no solution')
    trace = to_trace(grid, values)
    check(grid, values, trace)
    write_trace(trace, out)
    counts = {}
    for st in trace['steps']:
        counts[st['type']] = counts.get(st['type'], 0) + 1
    print(f'{out}: {len(trace["steps"])} steps', counts)
