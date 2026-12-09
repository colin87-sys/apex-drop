// THREE LINES rail snap audit: how near a rail must a small hop be to end up grinding it?
//   node tools/threelines/railsnap.mjs [peak|maple|petrov ...] [--json out.json] [--md out.md] [--speed 12]
// For every built rail that is not scenery, three kinds of try, each with one tap (the small hop):
//   beside   riding along the rail, `off` m to its side (0.6, 1.0, 1.5, 2.0, 2.5, both sides), the tap as the rider passes the point 25 % (and 50 %) along it
//   entry    riding at the rail's first metres from `off` m to the side of its line (0, 0.75, 1.5, 2.25, both sides), the tap 0.25 s before its end
//   angled   crossing the rail's line at 20, 35 and 50 degrees toward the point 30 % along it, the tap 0.25 s before the crossing
// A try counts when the rider was on the snow at the tap and the rail's line there is 0.05 to 1.8 m above the board (a hop can reach it) with no wall
// between; the rest are listed as out of reach with the height. LOCK: a grind on that rail within 2 s. Speeds are simulation m/s (real x 1.225).
process.env.JJ_MAP = process.env.JJ_MAP || 'threelines';
const L = await import('../../src/park/layout.js');
const { createRider } = await import('../../src/sim/rider.js');
const { groundAt } = await import('../../src/park/terrain.js');
import fs from 'node:fs';

const DT = 1 / 120, DEG = Math.PI / 180;
const args = process.argv.slice(2), opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const LINESEL = args.filter((a) => ['peak', 'maple', 'petrov'].includes(a));
const SPEED = +opt('--speed', 12);
const base = (id) => String(id).split('.')[0];

function railGeom(q) {
  const p = q.pts, cum = [0];
  for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const len = cum[cum.length - 1];
  const at = (s) => { s = Math.max(0, Math.min(len, s)); let i = 0; while (i + 2 < cum.length && cum[i + 1] < s) i++; const t = (s - cum[i]) / ((cum[i + 1] - cum[i]) || 1), a = p[i], b = p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, y: a[2] + (b[2] - a[2]) * t, tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l }; };
  return { len, at };
}

/** One try: start at (x0, z0) heading h at SPEED, ride straight, tap when `when(r)` first holds. */
function tryHop(q, x0, z0, h, when, railY) {
  const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: h } });
  r.speed = SPEED;
  let tapped = false, tapT = 0, seen = 0, lock = false, reach = null, blocked = false, auto = false, autoT = 0;
  for (let t = 0; t < 5; t += DT) {
    const inp = { steer: 0 };
    if (auto && !lock && (autoT += DT) > 2) return { lock: false, reach: 0.5, auto };
    if (auto && lock) return { lock: true, reach: 0.5, auto };
    if (!tapped && !auto && when(r)) {
      if (r.mode !== 'RIDE') return { skip: 'not on the snow' };
      reach = railY(r) - r.y; tapped = true; tapT = t; inp.pop = true;
    }
    r.step(DT, inp);
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'grind' && base(e.rail) === base(q.id)) lock = true;
      if (!tapped && e.type === 'hop' && base(e.rail) === base(q.id)) auto = true; // the engine's own hop-on took it before the tap: counted as a lock if it grinds
      if (!tapped && !auto && (e.type === 'grind' || e.type === 'smack' || e.type === 'respawn' || e.type === 'takeoff')) blocked = true;
    }
    if (blocked && !tapped) return { skip: 'the run-in met something' };
    if (lock || (tapped && t - tapT > 2)) break;
  }
  if (!tapped) return { skip: 'never reached the tap point' };
  if (reach < 0.05 || reach > 1.8) return { skip: 'out of reach', reach };
  return { lock, reach };
}

const report = {}, md = [];
for (const line of LINESEL.length ? LINESEL : ['peak', 'maple', 'petrov']) {
  const rows = [];
  const seenBase = new Set();
  for (const q of L.RAILS.filter((r) => r.line === line && r.role !== 'scenery')) {
    const G = railGeom(q);
    if (G.len < 3) continue;
    const row = { id: q.id, name: q.name, role: q.role, len: +G.len.toFixed(1), beside: {}, entry: {}, angled: {}, skips: {} };
    const note = (kind, key, res) => { if (res.skip) { row.skips[res.skip] = (row.skips[res.skip] || 0) + 1; if (res.reach != null) row.reach = +res.reach.toFixed(2); return; } const b = row[kind][key] || (row[kind][key] = [0, 0]); b[1]++; if (res.lock) b[0]++; };
    // beside: both directions along the rail are tried, the better one counts for a rail on a slope (ridden downhill)
    for (const dir of [1, -1]) {
      if (dir < 0 && G.at(0).y - G.at(G.len).y > 0.5) continue; // a rail that falls is ridden down it
      for (const frac of [0.25, 0.5]) for (const off of [0.6, 1.0, 1.5, 2.0, 2.5]) for (const sd of [-1, 1]) {
        const s = dir > 0 ? G.len * frac : G.len * (1 - frac), a = G.at(s), tx = a.tx * dir, tz = a.tz * dir, h = Math.atan2(tx, tz);
        const px = a.x + tz * off * sd, pz = a.z - tx * off * sd, back = Math.max(6, SPEED * 0.7);
        note('beside', off, tryHop(q, px - tx * back, pz - tz * back, h, (r) => (px - r.x) * tx + (pz - r.z) * tz < 0.2, () => a.y));
      }
    }
    for (const off of [0, 0.75, 1.5, 2.25]) for (const sd of off ? [-1, 1] : [1]) {
      const a = G.at(0), h = Math.atan2(a.tx, a.tz), px = a.x + a.tz * off * sd, pz = a.z - a.tx * off * sd, back = 14;
      note('entry', off, tryHop(q, px - a.tx * back, pz - a.tz * back, h, (r) => (px - r.x) * a.tx + (pz - r.z) * a.tz < Math.max(1, r.speed * 0.25), () => a.y));
    }
    for (const ang of [20, 35, 50]) for (const sd of [-1, 1]) {
      const a = G.at(G.len * 0.3), h = Math.atan2(a.tx, a.tz) + ang * DEG * sd, ux = Math.sin(h), uz = Math.cos(h), back = 12;
      note('angled', ang, tryHop(q, a.x - ux * back, a.z - uz * back, h, (r) => (a.x - r.x) * ux + (a.z - r.z) * uz < Math.max(1, r.speed * 0.25), () => a.y));
    }
    rows.push(row);
  }
  report[line] = rows;
  const sum = (kind, keys) => keys.map((k) => { let a = 0, b = 0; for (const r of rows) if (r[kind][k]) { a += r[kind][k][0]; b += r[kind][k][1]; } return b ? `${Math.round(100 * a / b)}% (${a}/${b})` : '-'; });
  md.push(`\n## ${line}: ${rows.length} rails, one tap at ${SPEED} m/s (sim)\n`);
  md.push('| try | ' + ['0.6 m', '1.0 m', '1.5 m', '2.0 m', '2.5 m'].join(' | ') + ' |\n|---|---|---|---|---|---|');
  md.push('| beside the rail, to the side by | ' + sum('beside', [0.6, 1, 1.5, 2, 2.5]).join(' | ') + ' |');
  md.push('\n| try | ' + ['0 m', '0.75 m', '1.5 m', '2.25 m'].join(' | ') + ' |\n|---|---|---|---|---|');
  md.push('| at the entry, off its line by | ' + sum('entry', [0, 0.75, 1.5, 2.25]).join(' | ') + ' |');
  md.push('\n| try | 20 deg | 35 deg | 50 deg |\n|---|---|---|---|');
  md.push('| crossing its line at | ' + sum('angled', [20, 35, 50]).join(' | ') + ' |');
  const never = rows.filter((r) => !['beside', 'entry', 'angled'].some((k) => Object.values(r[k]).some((v) => v[0] > 0)));
  md.push(`\nNever locked by any try (${never.length}): ` + never.map((r) => `${r.id.replace(/^[A-Z]+-/, '')} ${r.name.replace(/^\S+ /, '').slice(0, 30)}${r.reach != null ? ` (line ${r.reach} m from the board)` : ''} [${Object.entries(r.skips).map(([k, v]) => `${k} x${v}`).join(', ')}]`).join('; '));
}
console.log(md.join('\n'));
if (opt('--json', null)) fs.writeFileSync(opt('--json'), JSON.stringify(report, null, 1));
if (opt('--md', null)) fs.writeFileSync(opt('--md'), md.join('\n'));
