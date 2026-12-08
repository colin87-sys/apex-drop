// Feel pass Y (fun-research/FEEL_PASS_PLAN.md 4.4): the Yard kicker lines (src/park/layout/yardlines.js), ridden on
// their own lines by the autopilot with tools/yard-lines.mjs. Real seconds (after G1) for the gaps and airs.
//  1. Each of the five zones that had no line of three (Blocktown, the Courts, the Fork, the Trough, the Luge) has one:
//     three or more kickers, each air 1.0 s real or more, each landing to the next lip 2.5 to 3.0 s real on the centred
//     ride (the owner's band) and 2.3 to 3.2 s real on the off-centre and off-speed rides (the plan's pass mark).
//  2. A no-input ride of each new line takes all its kickers, every landing CLEAN on snow, no new respawn, collision or knock
//     (pipe and berm walls ridden are not collisions; the parent lanes' own knocks are counted from rides of those
//     lanes), and names the line's chain.
//  3. With a PERFECT POP on every kicker the line still links (every kicker landed in its zone).
//  4. From 1.5 m left and right of the centre, and at 0.9 and 1.1 x the arrival speed, the line still links.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rideYardLine, YARD_LINES, ZONE_PACKS } from '../tools/yard-lines.mjs';
import { KICKERS as YL_KICKERS, GAPS as YL_GAPS } from '../src/park/layout/yardlines.js';
import { KICKERS, GAPS, LINES } from '../src/park/layout.js';
// The owner's bands below were set in real seconds under the feel pass's clock (gravity 10). The landing pass runs the
// clock faster (gravity 12.5, SIM.WORLD_RATE) and moves no landing, so every air and gap here is the same ride 10.6%
// quicker for the player. The bands are kept in the feel pass's seconds: sim seconds / sqrt(10 / 15).
const realTime = (t) => t / Math.sqrt(10 / 15);

const ZONES = ['blocktown', 'courts', 'fork', 'trough', 'luge'];
const PARENT = { blockWest: ['main'], forkWest: ['yard', 'forkLeft'], courtsWest: ['courts'], troughLeft: ['yard'], lugeEast: ['yard'] };
const prefixOf = (id) => id.slice(0, 3);
const key = (e) => `${e.type}:${e.id}`;
const parentEvents = new Map();
const parentOf = (line) => {
  if (!parentEvents.has(line)) parentEvents.set(line, new Set(PARENT[line].flatMap((p) => rideYardLine(p).events.map(key))));
  return parentEvents.get(line);
};

test('Y: the yard lines are registered on the junkyard map: 17 kickers, five chains, five lines', () => {
  for (const k of YL_KICKERS) assert.ok(KICKERS.some((q) => q.id === k.id), `${k.id} in the map's KICKERS`);
  for (const g of YL_GAPS) assert.ok(GAPS.some((q) => q.id === g.id), `${g.id} in the map's GAPS`);
  for (const line of Object.keys(YARD_LINES)) assert.ok(LINES[line]?.length > 4, `line ${line}`);
  assert.deepEqual([...new Set(YL_KICKERS.map((k) => k.zone))].sort(), [...ZONES].sort());
  for (const g of YL_GAPS) assert.ok(g.chain.length >= 3 && g.points >= 400 && g.points <= 1600, g.id);
});

const rides = {};
const ride = (line, opt = {}) => (rides[line + JSON.stringify(opt)] ??= rideYardLine(line, opt));

/** Group a ride's YL airs by line prefix and check each group. */
function checkRide(line, opt, { lo, hi, clean = true }) {
  const o = ride(line, opt), tag = `${line} ${JSON.stringify(opt)}`;
  for (const pre of Object.keys(ZONE_PACKS).filter((p) => YARD_LINES[line].includes(p))) {
    const want = YL_KICKERS.filter((k) => prefixOf(k.id) === pre).map((k) => k.id);
    const airs = o.airs.filter((a) => prefixOf(a.id) === pre);
    assert.deepEqual(airs.map((a) => a.id), want, `${tag}: every ${pre} kicker flown, in order`);
    assert.ok(o.gaps.includes(ZONE_PACKS[pre]), `${tag}: chain ${ZONE_PACKS[pre]} named (gaps ${o.gaps.join(', ')})`);
    airs.forEach((a, i) => {
      assert.ok(realTime(a.air) >= 1.0, `${tag} ${a.id}: air ${realTime(a.air).toFixed(2)} s real >= 1.0`);
      if (clean) assert.ok(a.grade === 'CLEAN' && a.surface === 'snow' && !a.cased, `${tag} ${a.id}: ${a.grade} on ${a.surface}`);
      else assert.ok(a.surface === 'snow' && a.grade !== 'SKETCHY' && !a.cased, `${tag} ${a.id}: ${a.grade} on ${a.surface}`);
      if (i > 0) {
        const g = realTime(a.gap);
        assert.ok(g >= lo && g <= hi, `${tag} ${a.id}: landing to lip ${g.toFixed(2)} s real, want ${lo} to ${hi}`);
      }
    });
  }
  const parent = parentOf(line);
  const fresh = o.events.filter((e) => e.hit && !parent.has(key(e)));
  assert.deepEqual(fresh.map((e) => `${key(e)}@${e.x.toFixed(0)},${e.z.toFixed(0)}`), [], `${tag}: no new respawn, wall or knock`);
}

test('Y1/Y2: every zone without a line gets one; a no-input ride lands them all CLEAN, 2.5 to 3.0 s apart', () => {
  const zones = new Set();
  for (const line of Object.keys(YARD_LINES)) {
    checkRide(line, {}, { lo: 2.5, hi: 3.0 });
    for (const a of ride(line, {}).airs) zones.add(YL_KICKERS.find((k) => k.id === a.id).zone);
  }
  assert.deepEqual([...zones].sort(), [...ZONES].sort());
});

test('Y3: a PERFECT POP on every kicker still lands each one in its zone', () => {
  for (const line of Object.keys(YARD_LINES)) checkRide(line, { pop: true }, { lo: 0, hi: 9, clean: false });
});

test('Y4: 1.5 m off the centre either side, and at 0.9 and 1.1 x the arrival speed, the line still links', () => {
  for (const line of Object.keys(YARD_LINES)) {
    for (const opt of [{ off: 1.5 }, { off: -1.5 }, { speed: 0.9 }, { speed: 1.1 }]) checkRide(line, opt, { lo: 2.3, hi: 3.2 });
  }
});
