// THREE LINES, PLAN 9.2: the type and size table of the built records of one plan step (markdown), pack values beside the built ones.
//   node tools/threelines/table.mjs <step> [mesh_check.json]
import fs from 'node:fs';
process.env.JJ_MAP = 'threelines';
const L0 = await import('../../src/park/layout.js');
const L = { ...L0, ...(await import('../../src/park/layout/threelines/build.js')).build() };
const B = await import('../../src/park/layout/threelines/build.js');
const step = +process.argv[2], chk = process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3])) : [];
const f2 = (v) => (v == null ? '' : (+v).toFixed(2));
const rows = ['| Record | Role | Name | Mesh(es) | Built size x, y, z (m) | Lip height pack / built (m) | Launch angle pack / built (deg) | Mesh check (max mm) |', '|---|---|---|---|---|---|---|---|'];
for (const r of B.builtRecords(step).filter((q) => q.step === step)) {
  const tri = [...L.MESH_SURFACES, ...L.ROOFS.map((q) => q.surface || q)].filter((s) => s.id === r.id || String(s.id).startsWith(r.id + '.'));
  const vis = L.VISUALS.filter((v) => v.rec === r.id);
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const add = (T) => { for (let i = 0; i < T.length; i += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], T[i + a]); hi[a] = Math.max(hi[a], T[i + a]); } };
  for (const v of vis) add(v.tri);
  for (const s of L.ROOFS.filter((q) => q.id === r.id || String(q.id).startsWith(r.id + '.'))) add(s.tri);
  for (const p of r.parts.filter((q) => q.role === 'ground')) add(B.tri64 ? B.tri64(p) : []);
  for (const q of L.RAILS.filter((x) => x.src === r.src && x.line === r.line)) for (const p of q.pts) add([p[0], p[2], p[1]]);
  const k = L.KICKERS.find((q) => q.id === r.id), t = r.takeoff;
  const c = chk.filter((q) => q.id === r.id && q.max_m != null);
  const meshes = [...new Set(r.parts.filter((p) => p.mesh).map((p) => p.mesh.replace(/^pkw?:|^ma:|^pvw?:/, '').replace(/__go\d+|__shared_\d+/, '')))].join('; ') + (r.parts.some((p) => p.role === 'rail') ? ` (+${r.parts.filter((p) => p.role === 'rail').length} capsules)` : '');
  rows.push(`| ${r.id} | ${r.role} | ${r.name} | ${meshes} | ${hi[0] > -1e9 ? hi.map((v, i) => f2(v - lo[i])).join(', ') : ''} | ${t ? `${f2(t.lip_height_m)} / ${f2(k?.H)}` : ''} | ${t ? `${f2(t.angle_deg)} / ${f2(k?.lip)}` : ''} | ${c.length ? c.map((q) => (q.max_m * 1000).toFixed(2)).join(', ') : r.role === 'scenery' ? 'baked world mesh' : ''} |`);
}
console.log(rows.join('\n'));
