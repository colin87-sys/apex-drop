// The medal re-measure (FABLE-TRICK-DEPTH-PLAN 3.5, stage 3): the autopilot's showcase on each lane from the
// summit, scored as a player's run, against MEDALS. Rule: keep the thresholds while the main lane's showcase is
// between 1.2 and 1.6 x GOLD, else scale all three.
// Air plan S2 (4.6): two more rows per lane, the plan's checks: "pops and stomps" (a tap in every gold zone and
// a landing tap on every air, no tricks) should reach BRONZE, and "one trick an air" (pops, a different flick
// each air of 0.8 s or more: left, up, right, down, and landing taps) should reach SILVER.
//   node tools/medals.mjs
import { createRider, popZoneAt } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createScore } from '../src/sim/score.js';
import { MEDALS } from '../src/config.js';

const DT = 1 / 120;
const GOLD = MEDALS.find(([m]) => m === 'GOLD')[1];
const ROWS = [
  ['no input', {}],
  ['showcase', { tricks: true }],
  ['pops and stomps', { pops: true, lands: true }],
  ['one trick an air', { pops: true, lands: true, flick: true }],
];
const want = { 'pops and stomps': 'BRONZE', 'one trick an air': 'SILVER' };
const RANK = { BRONZE: 1, SILVER: 2, GOLD: 3 };
export function runLane(line, v) {
  const r = createRider(), sc = createScore();
  const ap = createAutopilot({ line, tricks: !!v.tricks, railPops: true, lands: !!v.lands, pops: v.pops ? (rr) => rr.mode === 'RIDE' && !!popZoneAt(rr.x, rr.z) : null });
  let n = 0, card = null, flickedFor = -1;
  for (let t = 0; t < 400 && !card; t += DT) {
    const inp = ap.input(r);
    if (v.flick && r.mode === 'AIR' && r.stats.takeoffs !== flickedFor && r.airTime > 0.06 && r.landing && r.landing.time > 0.8) {
      flickedFor = r.stats.takeoffs;
      inp.flick = ['left', 'up', 'right', 'down'][r.stats.takeoffs % 4];
    }
    r.step(DT, inp);
    for (; n < r.events.length; n++) { sc.event(r.events[n], r); if (r.events[n].type === 'finish') card = sc.lastFinish; }
    sc.step(DT, r);
  }
  card = card || sc.finishCard();
  return { card, marks: sc.out.filter((o) => o.type === 'style').length, banks: sc.lines };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  for (const line of ['main', 'yard', 'courts']) {
    for (const [name, v] of ROWS) {
      const { card, marks, banks } = runLane(line, v);
      const ok = want[name] ? ((RANK[card.medal] || 0) >= RANK[want[name]] ? '  ok' : `  BELOW ${want[name]}`) : '';
      console.log(`${line.padEnd(7)} ${name.padEnd(16)}: ${Math.round(card.total).toLocaleString('en-US').padStart(10)}  ${(card.total / GOLD).toFixed(2)} x GOLD  medal ${(card.medal || '-').padEnd(6)} lines ${banks}${v.tricks ? `  style marks ${marks}` : ''}${ok}`);
    }
  }
}
