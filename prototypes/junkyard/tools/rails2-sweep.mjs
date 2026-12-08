// Rails 2 step 2: the full lock sweep on one map. node tools/rails2-sweep.mjs [junkyard|glacier|indy540|frozenwood] [out.json]
// Every rail's longest free span (4 m or more), 13 angles from -90 to 90 degrees, both ways along the rail, 7 side offsets to 1.4 m, 3 speeds; reports trials that locked (any rail, and this one), and the flights the map's walls or snow kept from the rail.
import fs from 'node:fs';
process.env.JJ_MAP = process.argv[2] || 'junkyard';
const { sweep } = await import('../tests/rails2Sweep.lib.mjs');
const rows = {};
for (const rails2 of [false, true]) {
  const t = Date.now(), o = sweep({ rails2 });
  rows[rails2 ? 'rails2' : 'today'] = { trials: o.n, blocked: o.blocked, lockAny: o.any, lockOnItsRail: o.onTarget, flyPasts: o.n - o.any, ms: Date.now() - t, byRail: o.byRail, firstFails: o.fails.slice(0, 10) };
  console.log(process.env.JJ_MAP, rails2 ? 'rails=2' : 'today ', 'trials', o.n, 'blocked', o.blocked, 'lock', (100 * o.any / o.n).toFixed(1) + '%', 'fly-pasts', o.n - o.any);
}
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify({ map: process.env.JJ_MAP, ...rows }, null, 1));
