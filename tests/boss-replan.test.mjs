// The replanned hero pieces (plans/boss-jumps/overhaul/replan): each tier has its own way past
// LIFT GAP's gondola line, CANYON GAP's WINDOW ROCK and FREIGHT GAP's arch bridge, on every
// vehicle, with head room for the rider.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rideBoss } from './lib/boss-ride.mjs';
import { MountainTerrain } from '../src/sim/terrain.js';
import { FREIGHT_ARCH, GONDOLA, WINDOW_ROCK, bossHero, bossTierY } from '../src/sim/boss.js';

const VEHICLES = ['board', 'ski', 'bike'];
const RIDES = { ROOKIE: [0.97, false], PRO: [1.05, false], LEGEND: [1.12, true] };
const HEAD = 2.2; // rider height plus a little

const t = new MountainTerrain(1337, { boss: true });
const B = {};
for (let lap = 0; lap < 3; lap++) for (const b of t.planner.plan(lap).bossJumps) B[b.n] = b;

function yAt(track, x) {
  for (let i = 1; i < track.length; i++) {
    if (track[i][0] >= x) {
      const [x0, y0] = track[i - 1];
      const [x1, y1] = track[i];
      return y0 + ((y1 - y0) * (x - x0)) / Math.max(1e-6, x1 - x0);
    }
  }
  return null;
}

/** Ride boss n at each tier on every vehicle and check the rider's height at x against `ok`. */
function each(n, x, ok) {
  for (const v of VEHICLES) {
    for (const [tier, [ratio, pop]] of Object.entries(RIDES)) {
      const r = rideBoss(v, n, ratio, pop, 1337, { track: true });
      assert.equal(r.last.tier, tier, `#${n} ${v} ${tier}`);
      const y = yAt(r.track, x);
      const why = ok(tier, y);
      assert.ok(why === true, `#${n} ${v} ${tier} at ${x} m: y ${y.toFixed(1)}: ${why}`);
    }
  }
}

test('boss-replan: LIFT GAP, ROOKIE and PRO under the gondola cabins, LEGEND over the cable', () => {
  const b = B[1];
  const x = GONDOLA.x;
  const cb = bossTierY(b, t, 'PRO')(x) + GONDOLA.over;
  const rope = cb + GONDOLA.cabin + GONDOLA.hang;
  each(1, x, (tier, y) => (tier === 'LEGEND' ? y > rope + 1.5 || `rope ${rope.toFixed(1)}` : y + HEAD < cb || `cabins ${cb.toFixed(1)}`));
});

test('boss-replan: CANYON GAP, ROOKIE through the lower window, PRO the upper, LEGEND over the cap', () => {
  const b = B[2];
  const x = WINDOW_ROCK.x;
  const lt = bossTierY(b, t, 'ROOKIE')(x) + WINDOW_ROCK.overRookie;
  const bt = lt + WINDOW_ROCK.bar;
  const ct0 = bossTierY(b, t, 'LEGEND')(x) - WINDOW_ROCK.underLegend;
  const ct1 = ct0 + WINDOW_ROCK.bar;
  assert.ok(bt < ct0 - 6, `upper window ${bt.toFixed(1)} to ${ct0.toFixed(1)}`);
  each(2, x, (tier, y) => {
    if (tier === 'ROOKIE') return y + HEAD < lt || `bar ${lt.toFixed(1)}`;
    if (tier === 'PRO') return (y > bt + 1.5 && y + HEAD < ct0) || `window ${bt.toFixed(1)} to ${ct0.toFixed(1)}`;
    return y > ct1 + 1.5 || `cap ${ct1.toFixed(1)}`;
  });
});

test('boss-replan: FREIGHT GAP, ROOKIE over the train and through the arch, PRO under the crown, LEGEND over it', () => {
  const b = B[6];
  const h = bossHero(b, t);
  assert.equal(h.x, 65);
  const roof = h.topY;
  const under = bossTierY(b, t, 'PRO')(h.x) + FREIGHT_ARCH.under;
  const crown = under + FREIGHT_ARCH.thick;
  each(6, h.x, (tier, y) => {
    if (tier === 'LEGEND') return y > crown + 1.5 || `crown ${crown.toFixed(1)}`;
    return (y > roof + 1.5 && y + HEAD < under) || `train roof ${roof.toFixed(1)}, arch ${under.toFixed(1)}`;
  });
});
