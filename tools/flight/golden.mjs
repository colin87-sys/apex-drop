// Records tests/golden/flight-off.json (PLAN F0.0). Run ONLY on a base without flight changes:
//   node tools/flight/golden.mjs
import fs from 'node:fs';
import { courseHash, goldenCases, simHash } from '../../tests/lib/golden.mjs';

const { course, sim } = goldenCases();
const out = { note: 'Recorded on the untouched base (PLAN F0.0). Do not regenerate on a branch with flight code.', course: {}, sim: {} };
for (const c of course) out.course[`${c.seed}-boss${+c.boss}`] = courseHash(c.seed, c.boss);
for (const c of sim) { const t = Date.now(); out.sim[`${c.seed}-bots${c.bots}-boss${+c.boss}`] = simHash(c.seed, c.bots, c.boss); console.log(c, Date.now() - t, 'ms'); }
fs.writeFileSync(new URL('../../tests/golden/flight-off.json', import.meta.url), `${JSON.stringify(out, null, 2)}\n`);
console.log(out);
