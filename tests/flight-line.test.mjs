// Flight feel plan step 5: the shards are the racing line. Each one taken in a row stacks speed
// (FLIGHT_LINE); missing one, a scrape or a hit drops the stack. On in the game (main.js), off by
// default in the sim so the tuned pilots' tests fly the speeds they were tuned at.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLIGHT_LINE } from '../src/sim/flight.js';
import { flyFlight, PILOTS } from './lib/flight-pilots.mjs';

const touch = (r) => r.ev.find((e) => e.type === 'flightTouchdown')?.time;

test('LINE1 holding the shard line is faster: the stack pays, capped, and drops off the line', () => {
  for (const lap of [0, 1, 2]) {
    let maxK = 0, dropped = false, prevRun = 0;
    const watch = (pilot) => (g, f) => {
      const fl = g.fl;
      if (fl) {
        maxK = Math.max(maxK, fl.lineK || 0);
        if (prevRun > 0 && (fl.lineRun || 0) === 0) dropped = true;
        prevRun = fl.lineRun || 0;
      }
      return pilot(g, f);
    };
    const off = flyFlight({ lap, pilot: PILOTS.ACE() });
    const on = flyFlight({ lap, setup: (g) => { g.lineStack = 1; }, pilot: watch(PILOTS.ACE()) });
    assert.ok(touch(off) && touch(on), `lap ${lap + 1}: both land`);
    assert.ok(touch(off) - touch(on) >= (lap === 0 ? 0.15 : 0.05), `lap ${lap + 1}: the line saves ${(touch(off) - touch(on)).toFixed(2)} s`);
    assert.ok(maxK > 0 && maxK <= FLIGHT_LINE.max + 1e-9, `lap ${lap + 1}: stack ${maxK.toFixed(3)}`);
    assert.ok(dropped, `lap ${lap + 1}: leaving the line drops the stack`);
  }
});

test('LINE2 a scrape knocks you off the line', () => {
  const r = flyFlight({
    setup: (g) => { g.lineStack = 1; },
    pilot: ((ace) => (g, f) => {
      if (g.fl && (g.fl.lineRun || 0) >= 5 && !g._scraped) {
        g._scraped = true;
        g._flightScrape(g.fl);
        assert.equal(g.fl.lineRun, 0);
      }
      return ace(g, f);
    })(PILOTS.ACE()),
  });
  assert.ok(touch(r));
});
