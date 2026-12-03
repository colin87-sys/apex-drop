// Prints the flow report (tests/flow.mjs) for the named lines: node tools/flow-report.mjs [line ...]
import { rideFlow, summary, fmtGap } from '../tests/flow.mjs';
const lines = process.argv.slice(2).length ? process.argv.slice(2) : ['main', 'yard', 'courts', 'forkLeft', 'blockLeft', 'blockRight', 'provingLeft', 'provingMiddle'];
for (const line of lines) {
  const o = rideFlow(line);
  const s = summary(o);
  console.log(`\n== ${line}: ${o.time?.toFixed(1)} s, ${s.hits} hits, median gap ${s.median.toFixed(1)} s, over 2/4/5/6 s: ${s.over2}/${s.over4}/${s.over5}/${s.over6} of ${s.n}, ${s.dead.toFixed(0)} s in gaps over 4 s, respawns ${o.respawns}${o.crashes.length ? `, CRASHES ${o.crashes.map((c) => `${c.solid}@${c.z.toFixed(0)}`).join(' ')}` : ''}`);
  for (const g of o.gaps) if (g.dt > 4 || process.env.ALL) console.log(`  ${g.dt > 6 ? '!!' : g.dt > 4 ? '! ' : '  '} ${fmtGap(g)}`);
}
