// Lane stakes report (FABLE-LANE-THEMES-PLAN.md 3.3, stages L1 and L5): the autopilot rides yard, main and courts
// with and without its showcase tricks; prints each run's total, its medal, the points scored in each lane (before
// the line multiplier) and the points by scoring family. `node tools/lane-stakes.mjs [root]` (root: another checkout
// of prototypes/junkyard, to compare against a base).
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(process.argv[2] || path.join(path.dirname(new URL(import.meta.url).pathname), '..'));
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const { createRider } = await imp('src/sim/rider.js');
const { createAutopilot } = await imp('src/sim/autopilot.js');
const { createScore } = await imp('src/sim/score.js');
const { MEDALS } = await imp('src/config.js');
const DT = 1 / 120;
const k = (n) => `${Math.round(n / 1000)}k`;

console.log(`root ${root}; medals ${MEDALS.map(([m, at]) => `${m} ${k(at)}`).join(', ')}`);
console.log('| line | tricks | total | medal | own lane | yard | main | courts | by family |');
console.log('|---|---|---|---|---|---|---|---|---|');
for (const tricks of [false, true]) for (const line of ['main', 'yard', 'courts']) {
  const r = createRider(), ap = createAutopilot({ line, tricks }), s = createScore();
  let seen = 0, cur = null, n = 0;
  const fam = {};
  const scan = () => {
    if (s.line !== cur) { cur = s.line; n = 0; }
    if (cur) for (; n < cur.entries.length; n++) { const e = cur.entries[n]; fam[e.family] = (fam[e.family] || 0) + e.pts; }
  };
  for (let t = 0; t < 240 && !r.run.finished; t += DT) {
    r.step(DT, ap.input(r));
    for (; seen < r.events.length; seen++) { s.event(r.events[seen], r); scan(); }
    r.speedNow = r.speed;
    s.step(DT, r); scan();
  }
  const c = s.lastFinish || s.finishCard();
  const fams = Object.entries(fam).sort((a, b) => b[1] - a[1]).map(([f, v]) => `${f} ${k(v)}`).join(', ');
  console.log(`| ${line} | ${tricks ? 'showcase' : 'none'} | ${c.total.toLocaleString('en-US')} | ${c.medal || '-'} | ${k(c.lanes[line])} | ${k(c.lanes.yard)} | ${k(c.lanes.main)} | ${k(c.lanes.courts)} | ${fams} |`);
}
