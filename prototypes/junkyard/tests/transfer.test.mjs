// Transfers, stage N0 (junkyard-proto/v2-natural/FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 4.1 and 7): airs that land
// on a rail, a roof or into a wall ride, per line, held at today's numbers on the mountain. Stage N3 (X1 to X4, X6)
// raises the rail row: courts 2, yard 2, spurRight 1.
// The table: node tools/transfer-report.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { allTransferStats, TRANSFER_LINES } from './transfer.mjs';

const STATS = Object.fromEntries(allTransferStats().map((s) => [s.line, s]));

// Ratchet rows (N0, today's numbers): mountain transfers per line, at least. spurRight's rail is the Spine's bench
// lip onto the Spur log (SPG2); the roofs are the Roof kicker BTK2 onto the Longhouse (BTD5).
const MIN = {
  rail: { spurRight: 1 },
  roof: { main: 1, forkLeft: 1, provingLeft: 1, provingRight: 1, spurRight: 1 },
  wall: {},
};

test('transfer: every line is measured', () => {
  for (const l of ['main', 'yard', 'courts', 'spurRight']) assert.ok(TRANSFER_LINES.includes(l), l);
  assert.equal(Object.keys(STATS).length, TRANSFER_LINES.length);
});

test('transfer: mountain transfers per line hold (ratchet N0)', () => {
  for (const [kind, rows] of Object.entries(MIN)) {
    for (const l of TRANSFER_LINES) {
      const want = rows[l] || 0, got = STATS[l][kind];
      assert.ok(got >= want, `${l}: ${got} transfers onto a ${kind}, want ${want}`);
    }
  }
});

test('transfer: the Garden keeps its two kicker-to-roof gaps on the lines that ride them', () => {
  for (const l of ['main', 'blockLeft', 'blockRight', 'provingLeft', 'provingRight', 'spurRight']) assert.ok(STATS[l].garden >= 2, `${l}: ${STATS[l].garden}`);
});
