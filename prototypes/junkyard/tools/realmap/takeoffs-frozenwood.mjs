// FROZEN WOOD F1: the take-off table. For every take-off record (PK, AJ, HIP, GAP, SPINE) the launch point, heading, width at the launch line, angle and H are fitted to the
// record's own collider mesh with the measure of tools/realmap/takeoff-measure.mjs, starting from the spec's F11 fields (launch_point, heading, lip width).
//   node tools/realmap/takeoffs-frozenwood.mjs [--write] [--only ID]
// Writes src/park/layout/frozenwood/data/takeoffs.real.js; the builder (build.js gkick) reads it. tests/frozenTakeoffs.test.mjs re-measures every row.
import fs from 'node:fs';
import { FEATURES, B, H, Y0, frame, toWorldTri, terrainW, isTakeoff, recordInputs } from './takeoff-records.mjs';
const { prepTris, triTop, fit, fitLip, fitDrop, measure, g3Of } = await import('./takeoff-measure.mjs');
const { lipLine, crestAt } = await import('./takeoff-lipline.mjs');
const tmp = [0, 0];
// F13: a slab that falls away from its first metre has no crest: its launch line is the drop edge (measureDrop)
const DROP = new Set(['PK-SOFTPEAK_TOP-01', 'PK-SOFTPEAK_TOP-02']);
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const out = {}, fails = [];
for (const r of FEATURES) {
  if (!isTakeoff(r)) continue;
  if (only && r.id !== only) continue;
  const inp = recordInputs(r); if (!inp) continue;
  const { seed, V, near, others } = inp, t = r.takeoff;
  const opts = process.env.DBG ? { log: (it, m, st) => console.log(it, 'rot', st.rot.toFixed(3), 'W', st.W.toFixed(3), 'he', m.headErr.toFixed(3), 'sT', m.sT.toFixed(3), 'ep/em', m.ep.toFixed(3), m.em.toFixed(3), 'ang', m.ang.toFixed(2)) } : {};
  // a fit holds when the mesh is moved by 2e-5 m (the reviewer reads the exact mesh, this the built one, which differs by the matrix rounding of the spec)
  const robust = (q) => {
    for (const [dx, dy, dz] of [[2e-5, 0, 0], [-2e-5, 0, 0], [0, 0, 2e-5], [0, 0, -2e-5], [0, 2e-5, 0], [0, -2e-5, 0]]) {
      const sh = Float64Array.from(near, (v, i) => v + (i % 3 === 0 ? dx : i % 3 === 1 ? dy : dz));
      const mm = measure(q.state, frame, prepTris(sh), others, terrainW); if (!mm) return false;
      const g = g3Of(q.built, mm); if (!(Math.abs(g.headErr) <= 0.03 && g.dE <= 0.003 && g.dC <= 0.004 && Math.abs(g.dCy) <= 0.004 && Math.abs(g.dAng) <= 0.03 && Math.abs(g.dH) <= 0.006)) return false;
    }
    return true;
  };
  const fitR = (s0) => { const q = fit(s0, frame, V, others, terrainW, { ...opts, accept: robust }); return q; };
  let res;
  if (DROP.has(r.id)) { res = fitDrop(seed, frame, V, others, terrainW); if (res.fail) { fails.push([r.id, res.fail]); console.log(r.id, 'FAIL', res.fail); continue; } }
  else res = fitR(seed);
  const dist = (q) => (q.built ? Math.hypot(q.built.c[0] - seed.c[0], q.built.c[1] - seed.c[1]) : Infinity);
  if (!DROP.has(r.id) && (!res.g3?.ok || dist(res) > 1.5)) {
    // a fit that failed or wandered off: other starts around the spec's point and heading (the lip line's perpendicular, a nudge along and across); keep the passing fit nearest the spec's point
    const hp = B.rotOf(t.heading_perp_to_lip_line_deg ?? r.heading_deg), starts = [];
    const hb0 = [Math.sin(seed.rot * Math.PI / 180), Math.cos(seed.rot * Math.PI / 180)];
    for (const rot of [seed.rot, hp]) for (const ds of [0, -1, 1, -2.5, 2.5]) for (const dl of [0, -1, 1]) {
      const wx = hb0[0] * frame.ex[0] + hb0[1] * frame.ez[0], wz = hb0[0] * frame.ex[1] + hb0[1] * frame.ez[1], hl = Math.hypot(wx, wz);
      starts.push({ c: [seed.c[0] + (wx * ds + wz * dl) / hl, seed.c[1] + (wz * ds - wx * dl) / hl], rot, W: seed.W });
    }
    for (const s0 of starts) { const q = fitR(s0); if (q.g3?.ok && (!res.g3?.ok || dist(q) < dist(res) - 0.05)) res = q; }
  }
  if (res.fail) { fails.push([r.id, res.fail]); console.log(r.id, 'FAIL', res.fail); continue; }
  // F11: the D1 fit is kept where it lies on the record's lip line (centre within 0.5 m, width within max(1 m, 15 %) of the line's length): the lip is level and square to the heading and the
  // launch-height band IS the lip. Where it does not (a tilted or oblique lip: the band is a few metres of it), the record is anchored to the lip line: launch point at its centre,
  // width = its length, heading perpendicular to it. Such a record cannot also return the launch-height band's ends (G3 lip_ends of D1): the band is not the lip.
  let lipFit = null;
  if (!DROP.has(r.id) && !process.argv.includes('--no-lipline')) { // --no-lipline: the D1-band table of round 1 (what review/d's G3 alone measures; the nine lip-line records then sit off their lips)
    const wp = res.built.c, L0 = lipLine(inp.V, wp, res.m.hb);
    if (!L0 || Math.abs(L0.centre) > 0.5 || Math.abs(res.built.W - L0.len) > Math.max(1, 0.15 * L0.len)) {
      const lf = fitLip({ c: wp.slice(), rot: res.built.rot, W: L0 ? L0.len : res.built.W }, frame, V, others, terrainW, (c, hb) => lipLine(V, c, hb), (c, hb, u) => crestAt(V, c, hb, u), { turn: false, bent: r.cls === 'HIP' }); // a hip's lip is a bent line: its heading is the D1 fit's (the mesh's), the skew at +-0.3 W of the lip centre is not asked of it
      if (lf && !lf.fail) { lipFit = lf; res = { ...lf, g3: lf.g3, fail: undefined }; } else console.log(r.id, 'lip fit failed', lf?.fail);
    }
  }
  const b = res.built;
  H.worldToMap(b.c[0], b.c[1], tmp);
  const row = { c: [+tmp[0].toFixed(6), +tmp[1].toFixed(6)], lipY: +(b.lcy - Y0).toFixed(6), rot: +b.rot.toFixed(6), W: +b.W.toFixed(6), lip: +b.lip.toFixed(6), H: +b.H.toFixed(6), deck: +Math.max(0, b.deck).toFixed(4) };
  if (lipFit) row.lipLine = Math.abs(res.g3.headErr) > 0.05 ? 2 : 1; // 1 = anchored to the lip line (F11), not the launch-height band; 2 = also a hip whose lip is bent (its heading is the D1 fit's)
  const g = lipFit ? { ...res.g3, ok: res.rest.length === 0, fails: res.rest } : res.g3, d0 = Math.hypot(b.c[0] - seed.c[0], b.c[1] - seed.c[1]);
  if (g.ok) out[r.id] = row;
  if (!g.ok || only || lipFit) console.log(lipFit ? 'LIP' : '', r.id, g.ok ? 'ok' : 'FAIL ' + g.fails.join(','), 'moved', d0.toFixed(3), 'rot', seed.rot.toFixed(3), '->', row.rot, 'W', seed.W.toFixed(3), '->', row.W, 'lip', t.launch_angle_deg.toFixed(2), '->', row.lip, JSON.stringify({ he: +g.headErr.toFixed(4), dE: +g.dE.toFixed(4), dC: +g.dC.toFixed(4), dAng: +g.dAng.toFixed(4), dH: +g.dH.toFixed(4) }));
  if (!g.ok) fails.push([r.id, g.fails.join(',')]);
}
console.log('fitted', Object.keys(out).length, 'failed', fails.length);
if (process.argv.includes('--write') && !only) {
  fs.writeFileSync(new URL('../../src/park/layout/frozenwood/data/takeoffs.real.js', import.meta.url), `// FROZEN WOOD take-offs (F1): per record the launch point c = [px, pz] (map frame), lipY (py), heading rot (deg), the width W at the launch line, the launch angle lip (deg) and H (m above the ground under it), fitted to the record's own collider mesh from the spec's F11 fields by tools/realmap/takeoffs-frozenwood.mjs (measure: tools/realmap/takeoff-measure.mjs). Do not edit by hand.\nexport const TAKEOFFS = ${JSON.stringify(out)};\n`);
  console.log('wrote');
}
