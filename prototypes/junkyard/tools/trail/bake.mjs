// TRAIL: write the baked trail for a map (src/park/trail/bake.js says why): the data file the game loads instead of building the trail.
//   node tools/trail/bake.mjs <map> [--check]     (--check: exit 1 when the committed file is not what a fresh build gives)
import fs from 'node:fs';
import { loadMap } from './maps.mjs';
const args = process.argv.slice(2), map = args[0] || 'threelines';
const M = await loadMap(map);
const { runtimeOf } = await import('../../src/park/trail/bake.js');
const text = `// The baked trail (tools/trail/bake.mjs ${map}): what the render and the pointer read, built ahead of time. Generated: bake again after any change to the trail code, its parameters or the census.\nexport default ${JSON.stringify(runtimeOf(M.adapter.getTrail()))};\n`;
const file = M.data.replace('trail_census.js', 'trail_baked.js');
if (args.includes('--check')) { const same = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text; console.log(same ? 'baked trail is current' : 'baked trail is STALE: node tools/trail/bake.mjs ' + map); process.exit(same ? 0 : 1); }
fs.writeFileSync(file, text); console.log('wrote', file, (text.length / 1024).toFixed(0), 'KB');
