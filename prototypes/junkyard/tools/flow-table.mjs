// Prints a Markdown table of the flow summary for the eight named lines: node tools/flow-table.mjs
import { rideFlow, summary } from '../tests/flow.mjs';
const lines = ['main', 'yard', 'courts', 'forkLeft', 'blockLeft', 'blockRight', 'provingLeft', 'provingMiddle'];
console.log('| Line | Time s | Hits | Median gap s | Gaps over 2 / 4 / 6 s | Longest gap s | Time in gaps over 4 s |');
console.log('|---|---|---|---|---|---|---|');
for (const line of lines) {
  const o = rideFlow(line); const s = summary(o);
  const worst = o.gaps.reduce((m, g) => (g.dt > m.dt ? g : m), { dt: 0 });
  console.log(`| ${line} | ${o.time.toFixed(1)} | ${s.hits} | ${s.median.toFixed(1)} | ${s.over2} / ${s.over4} / ${s.over6} of ${s.n} | ${worst.dt.toFixed(1)} (${worst.from} to ${worst.to}) | ${s.dead.toFixed(0)} s |`);
}
