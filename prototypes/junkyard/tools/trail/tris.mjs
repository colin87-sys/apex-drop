// TRAIL: the exact triangle and draw-call count of the trail's own meshes (no browser): what render/props/threelines.js builds, one merged mesh per line.
//   node tools/trail/tris.mjs [map]        (exit 1 over the phone budget: 12,000 triangles, 4 draw calls)
import { loadMap } from './maps.mjs';
const M = await loadMap(process.argv[2] || 'threelines');
const { PropBuilder } = await import('../../src/render/props/builder.js');
const tt = await import('../../src/render/props/trail.js');
const T = M.adapter.getTrail(), bs = {}, pick = (l) => (bs[l] ||= new PropBuilder());
tt.drawTrail(pick, T); tt.drawMarkers(pick, T);
const rows = {}; let tris = 0, calls = 0;
for (const [k, b] of Object.entries(bs)) { const { geo, ink } = b.build(); const n = (geo.index ? geo.index.count : geo.attributes.position.count) / 3, i = ink ? (ink.index ? ink.index.count : ink.attributes.position.count) / 3 : 0; rows[k] = n + i; tris += n + i; calls += 1 + (ink ? 1 : 0); }
console.log(JSON.stringify({ lines: rows, triangles: tris, drawCalls: calls }));
process.exitCode = tris > 12000 || calls > 4 ? 1 : 0;
