// THREE LINES per-feature practicality: can a player who decides to hit this feature get onto it and away from it?
//   node tools/threelines/botfeature.mjs [peak|maple|petrov ...] [--json out.json] [--md out.md]
// For every built feature of a line that is not scenery (its line features and its neighbours): the natural approach for that feature (a kicker along its
// own heading, a rail along its first metres from its ridden end, a top (stairs, deck, box, sign) from up the guide toward its middle), from 25 m back,
// at 0.75, 1.0 and 1.3 x the speed the line has there, started 1.5 m left, on, and 1.5 m right of that approach, with a thumb that lags 0.15 s and a tap
// timed for it (a kicker 0.08 s before the lip, a rail 0.25 s before its entry, a top 0.2 s before its edge). Nine tries.
// Outcome per try: USED (air off it and landed, a grind on it, or riding on its top), CRASH (used, then a respawn or a bad landing), BLOCKED (a smack on it
// or something on the way), MISSED. Also: the height of a top's face above the snow where the approach meets it, and its lowest edge (can it be stepped
// or ollied onto at all: the engine steps up 1.0 m and an ollie lifts about 0.3 m).
process.env.JJ_MAP = process.env.JJ_MAP || 'threelines';
const L = await import('../../src/park/layout.js');
const { createRider } = await import('../../src/sim/rider.js');
const { snowAt, groundAt } = await import('../../src/park/terrain.js');
const { ADAPT } = await import('../../src/park/layout/threelines/adapt.js');
const B = await import('../../src/park/layout/threelines/build.js');
import fs from 'node:fs';

const DT = 1 / 120, SF = ADAPT.SPEED_FACTOR;
const args = process.argv.slice(2), opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const LINESEL = args.filter((a) => ['peak', 'maple', 'petrov'].includes(a));
const ONLY = opt('--only', null)?.split(',');
const BACKS = opt('--backs', '25').split(',').map(Number);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const base = (id) => String(id).split('.')[0];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function guideProj(pts) {
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return (x, z) => { let best = 0, bd = Infinity, bh = 0; for (let i = 0; i + 1 < pts.length; i++) { const ax = pts[i][0], az = pts[i][1], vx = pts[i + 1][0] - ax, vz = pts[i + 1][1] - az, L2 = vx * vx + vz * vz || 1; const t = clamp(((x - ax) * vx + (z - az) * vz) / L2, 0, 1); const d = Math.hypot(ax + vx * t - x, az + vz * t - z); if (d < bd) { bd = d; best = cum[i] + t * Math.sqrt(L2); bh = Math.atan2(vx, vz); } } return { s: best, d: bd, h: bh }; };
}

function roofTris(id) { return (L.ROOFS || []).filter((q) => base(q.id) === id); }
function bbox(tris) { const b = [1e9, 1e9, -1e9, -1e9, -1e9]; for (const q of tris) for (let i = 0; i < q.tri.length; i += 3) { b[0] = Math.min(b[0], q.tri[i]); b[1] = Math.min(b[1], q.tri[i + 2]); b[2] = Math.max(b[2], q.tri[i]); b[3] = Math.max(b[3], q.tri[i + 2]); b[4] = Math.max(b[4], q.tri[i + 1]); } return b; }

/** The face a rider meets going along h toward c: walk in from 30 m back until groundAt jumps; the jump height and the top there. */
function faceOn(c, h) {
  const sx = Math.sin(h), sz = Math.cos(h);
  let prev = null;
  for (let d = -30; d <= 3; d += 0.1) {
    const x = c[0] + sx * d, z = c[1] + sz * d, g = groundAt(x, z), s = snowAt(x, z);
    if (g - s > 0.15) return { at: d, face: +(g - (prev ?? s)).toFixed(2), top: +(g - s).toFixed(2) };
    prev = g;
  }
  return null;
}

function features(line) {
  const out = [];
  for (const rec of B.builtRecords().filter((r) => r.line === line && r.role !== 'scenery')) {
    if (ONLY && !ONLY.some((o) => rec.id.endsWith(o))) continue;
    const k = L.KICKERS.find((q) => q.id === rec.id);
    const rails = L.RAILS.filter((q) => base(q.id) === rec.id);
    const roofs = roofTris(rec.id);
    if (k) out.push({ rec, kind: 'kicker', entry: k.c, h: k.rot * Math.PI / 180, k });
    else if (rails.length) {
      // a rail: ridden from its first point (build.js orders line rails by the guide and neighbours from their high end)
      const p = rails[0].pts, a = p[0], b = p[1];
      out.push({ rec, kind: 'rail', entry: [a[0], a[1]], h: Math.atan2(b[0] - a[0], b[1] - a[1]), railY: a[2], rails });
    } else if (roofs.length) {
      const b = bbox(roofs); out.push({ rec, kind: 'top', entry: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], box: b, h: null });
    }
  }
  return out;
}

function tryOne(line, f, side, vMul, vRef, G, back = 25) {
  let h = f.h;
  if (h == null) { const g = G(f.entry[0], f.entry[1]); h = g.h; }
  const sx = Math.sin(h), sz = Math.cos(h);
  const x0 = f.entry[0] - sx * back + Math.cos(h) * side, z0 = f.entry[1] - sz * back - Math.sin(h) * side;
  const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: h } });
  r.speed = Math.max(3 * SF, vRef * vMul);
  let t = 0, kickTap = 0, tapped = false, used = null, crash = false, blocked = null, seen = 0, lastTake = null, landed = null, vTake = null, vLand = null, air = null, grade = null;
  const hist = [], LAG = Math.round(0.15 / DT);
  const isMe = (id) => id && base(id) === f.rec.id;
  while (t < 9) {
    const d = Math.hypot(f.entry[0] - r.x, f.entry[1] - r.z);
    const want = d > 6 ? Math.atan2(f.entry[0] - r.x, f.entry[1] - r.z) : h;
    hist.push(r.mode === 'RIDE' ? clamp(wrap(want - r.heading) * 2.0, -1, 1) : 0);
    const inp = { steer: hist.length > LAG ? hist[hist.length - 1 - LAG] : 0 };
    if (!tapped && r.mode === 'RIDE') {
      if (f.kind === 'kicker' && d < Math.max(0.6, r.speed * 0.08)) { inp.pop = true; tapped = true; }
      if (f.kind === 'rail' && d < Math.max(1, r.speed * 0.25)) { inp.pop = true; tapped = true; }
      if (f.kind === 'top') { const ax = r.x + sx * r.speed * 0.2, az = r.z + sz * r.speed * 0.2, b = f.box; if (ax > b[0] && ax < b[2] && az > b[1] && az < b[3]) { inp.pop = true; tapped = true; } }
    }
    // a rail met off another kicker on the way (a kick-to-rail: Peak's Thin bar 11 go8216 starts 3.9 m past ParkKickFeature08 (157)'s lip): a player pops
    // at that lip and taps again in the air with the rail ahead, as they would; before, the bot rolled off the lip and landed short of the rail
    if (f.kind === 'rail' && !tapped && r.mode === 'RIDE' && !kickTap) {
      const kk = L.KICKERS.find((q) => { const a = q.rot * Math.PI / 180, ux = Math.sin(a), uz = Math.cos(a), al = (q.c[0] - r.x) * ux + (q.c[1] - r.z) * uz, sd = Math.abs(-(q.c[0] - r.x) * uz + (q.c[1] - r.z) * ux); return al > 0 && al < 1.3 + r.speed * 0.08 && sd < q.W / 2; });
      if (kk && Math.hypot(f.entry[0] - kk.c[0], f.entry[1] - kk.c[1]) < 15) { inp.pop = true; kickTap = 1; }
    }
    if (kickTap === 1 && r.mode === 'AIR' && d < 8) { inp.pop = true; kickTap = 2; tapped = true; }
    r.step(DT, inp); t += DT;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'takeoff' && isMe(e.from) && e.kind !== 'rail-end') { lastTake = e; vTake = Math.hypot(r.vx, r.vz) / SF; }
      if (e.type === 'land' && lastTake && !landed) { landed = e; air = e.airTime; grade = e.grade; vLand = e.speed / SF; if (!used) used = 'air'; if (/CRASH|BAIL|WIPE/i.test(String(e.grade))) crash = true; }
      if (e.type === 'grind' && isMe(e.rail) && !used) { used = 'rail'; vTake = e.speed / SF; }
      if (e.type === 'respawn') { if (used) crash = true; else blocked = blocked || 'respawn'; }
      if ((e.type === 'smack' || e.type === 'air-hit') && !used) blocked = blocked || (e.id || 'hit');
      if (e.type === 'smack' && used && isMe(e.id)) crash = true;
    }
    if (f.kind === 'top' && r.mode === 'RIDE' && !used) { const b = f.box; if (r.x > b[0] && r.x < b[2] && r.z > b[1] && r.z < b[3] && r.y - snowAt(r.x, r.z) > 0.3) { used = 'top'; vTake = r.speed / SF; } }
    if (used && (landed || used !== 'air') && t > 2 && (r.mode === 'RIDE')) { if (!used.startsWith('air') || t > 1) break; }
    if (!used && !lastTake && d > 35 && t > 4) break; // (a long flight off it is waited for: it lands up to 9 s on)
  }
  return { side, vMul, used, crash, blocked, vTake, vLand, air, grade };
}

const report = {}, md = [];
for (const line of LINESEL.length ? LINESEL : ['peak', 'maple', 'petrov']) {
  const G = guideProj(L.LINES[line]);
  // the line's speed by s: an autopilot run (botride's nominal is the same idea; this uses the engine's own autopilot)
  const { createAutopilot } = await import('../../src/sim/autopilot.js');
  const sp = L.SPAWNS.find((q) => q.line === line && q.label !== 'Hub');
  const r = createRider({ spawn: sp }), ap = createAutopilot({ line }), tr = [];
  for (let t = 0, lift = false; t < 150 && !lift; t += DT) { r.step(DT, ap.input(r)); if (r.events.some((e) => e.type === 'lift')) lift = true; if (Math.round(t / DT) % 12 === 0) tr.push([G(r.x, r.z).s, r.speedNow ?? r.speed]); }
  const vAt = (s) => { let best = 12 * SF, bd = 1e9; for (const q of tr) { const d = Math.abs(q[0] - s); if (d < bd) { bd = d; best = q[1]; } } return best; };
  const rows = [];
  for (const f of features(line)) {
    const g = G(f.entry[0], f.entry[1]);
    const vRef = Math.max(6 * SF, vAt(g.s));
    // --backs 25,12,40: a run-in from each distance; the best set of nine counts (a wall or a neighbour 25 m back is not the feature's fault)
    let tries = null, backUsed = null;
    for (const back of BACKS) {
      const set = [];
      for (const vMul of [0.75, 1, 1.3]) for (const side of [-1.5, 0, 1.5]) set.push(tryOne(line, f, side, vMul, vRef, G, back));
      const okN = (a) => a.filter((q) => q.used && !q.crash).length;
      if (!tries || okN(set) > okN(tries)) { tries = set; backUsed = back; }
      if (okN(tries) >= 9) break;
    }
    const face = f.kind === 'top' ? faceOn(f.entry, f.h ?? g.h) : f.kind === 'rail' ? { top: +(f.railY - snowAt(f.entry[0], f.entry[1])).toFixed(2) } : null;
    const ok = tries.filter((q) => q.used && !q.crash).length, cr = tries.filter((q) => q.used && q.crash).length, bl = tries.filter((q) => !q.used && q.blocked).length;
    const verdict = ok >= 6 ? 'practical' : ok >= 2 ? 'hard' : 'impractical';
    const med = (a) => { a = a.filter((v) => v != null).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };
    const row = { back: backUsed, id: f.rec.id, name: f.rec.name, role: f.rec.role, kind: f.kind, s: +g.s.toFixed(0), offGuide: +g.d.toFixed(1), vRef: +(vRef / SF).toFixed(1), ok, crash: cr, blocked: bl, verdict, face, vTake: med(tries.map((q) => q.vTake)), vLand: med(tries.map((q) => q.vLand)), air: med(tries.map((q) => q.air)), blockers: [...new Set(tries.map((q) => q.blocked).filter(Boolean))], tries };
    rows.push(row);
  }
  rows.sort((a, b) => a.s - b.s);
  report[line] = rows;
  md.push(`\n## ${line}: per feature, 9 approaches each (3 speeds x 3 lines)\n`);
  md.push('| s | feature | role | kind | off guide (m) | line speed (m/s) | used clean | crashed | blocked | verdict | height (m) | take-off / entry v | landing v | air (s) | blocked by |');
  md.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const q of rows) md.push(`| ${q.s} | ${q.id.replace(/^[A-Z]+-/, '')} ${q.name.slice(0, 36)} | ${q.role} | ${q.kind} | ${q.offGuide} | ${q.vRef} | ${q.ok}/9 | ${q.crash} | ${q.blocked} | ${q.verdict} | ${q.face ? (q.face.face != null ? `face ${q.face.face}, top ${q.face.top}` : `rail ${q.face.top}`) : '-'} | ${q.vTake?.toFixed(1) ?? '-'} | ${q.vLand?.toFixed(1) ?? '-'} | ${q.air?.toFixed(2) ?? '-'} | ${q.blockers.join(' ')} |`);
}
console.log(md.join('\n'));
if (opt('--json', null)) fs.writeFileSync(opt('--json'), JSON.stringify(report, null, 1));
if (opt('--md', null)) fs.writeFileSync(opt('--md'), md.join('\n'));
