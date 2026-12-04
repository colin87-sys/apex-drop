// The medal re-measure (FABLE-TRICK-DEPTH-PLAN 3.5, stage 3): the autopilot's showcase on each lane from the
// summit, scored as a player's run, against MEDALS. Rule: keep the thresholds while the main lane's showcase is
// between 1.2 and 1.6 x GOLD, else scale all three.
//   node tools/medals.mjs
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createScore } from '../src/sim/score.js';
import { MEDALS } from '../src/config.js';

const DT = 1 / 120;
const GOLD = MEDALS.find(([m]) => m === 'GOLD')[1];
for (const line of ['main', 'yard', 'courts']) {
  for (const tricks of [false, true]) {
    const r = createRider(), sc = createScore(), ap = createAutopilot({ line, tricks, railPops: true });
    let n = 0, card = null;
    for (let t = 0; t < 400 && !card; t += DT) {
      r.step(DT, ap.input(r));
      for (; n < r.events.length; n++) { sc.event(r.events[n], r); if (r.events[n].type === 'finish') card = sc.lastFinish; }
      sc.step(DT, r);
    }
    card = card || sc.finishCard();
    const marks = sc.out.filter((o) => o.type === 'style').length;
    console.log(`${line.padEnd(7)} ${tricks ? 'showcase' : 'no input'}: ${Math.round(card.total).toLocaleString('en-US').padStart(10)}  ${(card.total / GOLD).toFixed(2)} x GOLD  medal ${card.medal || '-'}${tricks ? `  style marks ${marks}` : ''}`);
  }
}
