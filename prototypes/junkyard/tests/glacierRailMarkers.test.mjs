// D20: the gold (perfect pop) zone of every glacier rail sits at the exit end of its downhill direction, and each rail's colour is consistent with its kind and with map 1's kinds.
// Tools: tools/glacier/rail-audit.mjs (the table in BUILD_NOTES D20). Map 1 is untouched (no `exit`: its zone stays at the last 3.5 m of its path).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
process.env.JJ_MAP = 'glacier';
const { auditRails, RENDER_COLOURS } = await import('../tools/glacier/rail-audit.mjs');
const { RAIL_KINDS, EXIT_FLAT } = await import('../src/park/layout/glacier/build.js');
const { RAILS } = await import('../src/park/layout.js');
const Q = await import('../src/sim/railQuery.js');
const A = auditRails();

// The style of each of the pack's kinds, written out (the renderer's: bars orange, rainbows pink, polejams and battleships cyan, mailboxes the crane yellow of map 1's flat rails, tubes steel, tanker teal, logs).
const KIND_STYLE = {
  log: 'pipe|log', bar: 'round|orange', bar_curve: 'round|orange', bar_kink: 'round|orange', bar_step: 'round|orange', arc: 'round|orange', wave: 'round|orange',
  polejam: 'round|cyan', rainbow: 'round|pink', tube: 'pipe|steel', tube_kink: 'pipe|steel', tube_machete: 'pipe|steel', wall_pipe: 'pipe|steel', tanker: 'pipe|teal',
  mailbox: 'flat|craneYellow', mailbox_c: 'flat|craneYellow', mailbox_jam: 'flat|craneYellow', mailbox_kink: 'flat|craneYellow', mailbox_rainbow: 'flat|craneYellow',
  battleship: 'flat|cyan', mailbox_battleship: 'flat|cyan', wood_double: 'flat|log',
};
// every (shape, colour, material) that map 1's rails use (the renderer paints these); the glacier's must be among them (wood_double: a log, as map 1's logs)
const MAP1 = new Set(['flat|craneYellow', 'flat|cyan', 'flat|orange', 'flat|pink', 'round|orange', 'round|pink', 'round|cyan', 'round|lime', 'pipe|steel', 'pipe|teal', 'pipe|log', 'flat|log']); // flat|log: LR16 wood_double, drawn by the renderer's wood branch (material log) as map 1's logs are

test('M1: all 80 rails audited (79 RL, UR1), each with a derived exit', () => {
  assert.equal(A.length, 80);
  assert.equal(new Set(A.map((a) => a.id)).size, 80);
  for (const id of ['LR16', 'LR17', 'UR1']) assert.ok(A.find((a) => a.id === id), id);
  for (const a of A) assert.ok(['start', 'end', 'both'].includes(a.exit), a.id);
});
test('M2: the exit is the lower end of the polyline (downhill), `both` only on a flat rail', () => {
  for (const a of A) {
    if (a.dy > EXIT_FLAT) assert.equal(a.exit, 'end', `${a.id} drops ${a.dy.toFixed(2)} m start to end`);
    else if (a.dy < -EXIT_FLAT) assert.equal(a.exit, 'start', `${a.id} drops ${(-a.dy).toFixed(2)} m end to start`);
    else assert.equal(a.exit, 'both', a.id);
  }
});
test('M3: no downhill rail has its gold zone at the entry end; a flat rail has both ends (dimmed in the renderer); none has no marker', () => {
  for (const a of A) {
    assert.ok(a.zones.length >= 1, `${a.id} has no marker`);
    if (a.down === 'flat') assert.deepEqual([...a.zones].sort(), ['end', 'start'], a.id);
    else { assert.deepEqual(a.zones, [a.down], `${a.id}: zone ${a.zones} but downhill is the ${a.down}`); assert.ok(!a.zones.includes(a.entryEnds[0]), `${a.id}: gold at the entry`); }
  }
  const n = { start: A.filter((a) => a.exit === 'start').length, end: A.filter((a) => a.exit === 'end').length, both: A.filter((a) => a.exit === 'both').length };
  assert.equal(n.start + n.end + n.both, 80); assert.ok(n.start > 0 && n.end > 0, 'both directions of polyline occur in the pack (the bug)');
});
test('M4: every zone lies on a free (above ground) stretch, at the end of the free span', () => {
  for (const a of A) assert.ok(a.zoneFree.every(Boolean), `${a.id} zone is buried`);
  const q = Q.RAILS_Q.find((x) => x.spans && x.spans.length && x.spans[x.spans.length - 1][1] < x.length - 1);
  if (q) { const [z0, z1] = Q.zoneRange(q, 'end', 3.5); assert.equal(z1, q.spans[q.spans.length - 1][1]); assert.ok(z0 >= q.spans[q.spans.length - 1][0]); }
  assert.deepEqual(Q.zoneRange({ length: 20, spans: null }, 'end', 3.5), [16.5, 20]); assert.deepEqual(Q.zoneRange({ length: 20, spans: null }, 'start', 3.5), [0, 3.5]);
  assert.equal(Q.spanLeft({ length: 20, spans: null }, 4, 1), 16); assert.equal(Q.spanLeft({ length: 20, spans: [[0, 9], [12, 20]] }, 4, 1), 5); assert.equal(Q.spanLeft({ length: 20, spans: [[0, 9], [12, 20]] }, 15, -1), 3);
});
test('M5: colours: each kind has its style, every colour is in the renderer palette, every style is one map 1 draws', () => {
  for (const a of A) {
    const r = RAILS.find((x) => x.id === a.id), style = `${r.shape}|${r.material === 'log' ? 'log' : r.shape === 'pipe' ? r.material : r.colour}`;
    assert.equal(style, KIND_STYLE[r.kind], `${a.id} (${r.kind}) is ${style}`);
    assert.ok(MAP1.has(style), `${a.id}: ${style} is not a map 1 style`);
    if (r.material !== 'log' && r.shape !== 'pipe') assert.ok(RENDER_COLOURS.includes(r.colour), `${a.id}: colour ${r.colour} is not in the palette (drawn pink)`);
    assert.ok(!/FALLBACK/.test(a.drawn), a.id);
  }
  for (const [k, v] of Object.entries(RAIL_KINDS)) assert.equal(`${v.shape}|${v.material === 'log' ? 'log' : v.shape === 'pipe' ? v.material : v.colour}`, KIND_STYLE[k], k);
});
test('M6: map 1 is untouched: its rails have no `exit` (zone at the last 3.5 m of the path)', () => {
  const out = execFileSync(process.execPath, ['-e', "process.env.JJ_MAP='junkyard';import('./src/park/layout.js').then(m=>console.log(JSON.stringify([m.RAILS.length,m.RAILS.filter(r=>r.exit!==undefined).length])))"], { cwd: new URL('..', import.meta.url).pathname, env: { ...process.env, JJ_MAP: 'junkyard' } }).toString().trim();
  assert.deepEqual(JSON.parse(out), [170, 0]);
});
