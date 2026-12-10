// TRAIL: forks (plan, PR 5). A fork is drawn only where the real line offers a real, reachable choice, and it always comes back to the main trail.
//   which options: a side kicker or ground rail whose approach point (6 m before its entry) is 2.5 to 25 m from the line, pointing within about 78 degrees of it,
//     and met by a rider at least 3 times in 5 aimed approaches (the playtest audit's reach, params fork.reachMin). Roof rails are not in the input.
//   leaving: the branch leaves the main trail 18 m before the option and arrives on the option's own axis 6 m before its entry.
//   rejoining: from the option's landing or exit a second curve returns to the main trail 25 to 40 m further down, never later than 20 m before the next line feature's
//     run-in; with no room it aims straight at that run-in.
//   at most three ways at one split: options within 15 m along the line share one fork: the main trail and the two best (reach first, then nearest) are drawn; the
//     rest keep their banner only.
//   a fork sign 12 m before the split: a low board, one panel per way (a wedge for a kicker, a bar for a rail) with an arrow. The branch paint is paler and thinner
//     than the main trail's, so the default line is never in doubt.
import { sampleAt, nearestS, hermite, r2, DEG } from './geom.js';

export function addForks(T) {
  const { P, graph } = T;
  for (const [k, g] of Object.entries(graph.lines)) {
    const pc = T.pieces[k]; pc.forks = [];
    const cand = [];
    for (const f of g.options) {
      if (f.reach < P.fork.reachMin) continue;
      const u = [Math.sin(f.heading), Math.cos(f.heading)], e0 = [f.entry[0] - u[0] * P.fork.arrive, f.entry[1] - u[1] * P.fork.arrive];
      const n = nearestS(g.R, e0[0], e0[1]);
      if (n.d < P.fork.optMin || n.d > P.fork.optMax) continue;
      const sLeave = Math.max(P.start, n.s - P.fork.before), q = sampleAt(g.R, sLeave);
      if (q.tx * u[0] + q.tz * u[1] < Math.cos(78 * DEG)) continue; // (an option pointing back across the line is no side choice)
      if (!g.ground.some(([a, b]) => sLeave >= a && sLeave <= b)) continue;
      cand.push({ f, u, e0, sNear: n.s, sLeave, dist: n.d });
    }
    cand.sort((a, b) => a.sNear - b.sNear);
    const groups = [];
    for (const c of cand) { const l = groups[groups.length - 1]; if (l && c.sNear - l[l.length - 1].sNear <= P.fork.groupWithin) l.push(c); else groups.push([c]); }
    for (const grp of groups) {
      const ways = [...grp].sort((a, b) => b.f.reach - a.f.reach || a.dist - b.dist).slice(0, P.fork.maxWays - 1).sort((a, b) => a.sNear - b.sNear);
      const sSplit = Math.min(...ways.map((w) => w.sLeave));
      const options = ways.map((w) => {
        const f = w.f, q = sampleAt(g.R, w.sLeave);
        const out = hermite([q.x, q.z], [q.tx, q.tz], w.e0, w.u, 1);
        // the rejoin: from the option's landing (or a rail's end) to the main trail 25 to 40 m on, before the next line feature's run-in
        const x = f.kind === 'kicker' && f.land ? f.land : f.exit, sx = nearestS(g.R, x[0], x[1]).s;
        const next = g.features.find((o) => o.sEntry > sx + 1), lim = next ? next.sEntry - 20 : g.len - 8;
        let sBack = Math.min(sx + (P.ret.rejoinMin + P.ret.rejoinMax) / 2, lim);
        const straight = sBack < sx + 10; if (straight) sBack = Math.max(Math.min(lim, g.len - 8), sx + 3);
        const qb = sampleAt(g.R, sBack), hu = f.kind === 'kicker' ? w.u : [Math.sin(f.heading), Math.cos(f.heading)];
        const back = hermite(x, hu, [qb.x, qb.z], [qb.tx, qb.tz], 1);
        const dash = (c) => { const d = []; for (let i = 0; i + 2 < c.length; i += 4) d.push(r2(c[i][0]), r2(c[i][1]), r2(c[i + 2][0]), r2(c[i + 2][1])); return d; };
        return { id: f.id, kind: f.kind, reach: f.reach, sLeave: r2(w.sLeave), sEntry: r2(f.sEntry), sBack: r2(sBack), straight, outEnd: [r2(w.e0[0]), r2(w.e0[1])], backEnd: [r2(qb.x), r2(qb.z)], dist: r2(w.dist), side: w.f.off > 0 ? -1 : 1, out: dash(out), back: dash(back) };
      });
      const qs = sampleAt(g.R, Math.max(P.start, sSplit - P.fork.sign)), left = options.filter((o) => o.side < 0).length, right = options.length - left;
      const sd = right >= left ? 1 : -1, off = 6;
      pc.forks.push({ sSplit: r2(sSplit), options, skipped: grp.length - ways.length,
        sign: { x: r2(qs.x + qs.tz * off * sd), z: r2(qs.z - qs.tx * off * sd), heading: r2(qs.h), s: r2(Math.max(P.start, sSplit - P.fork.sign)), panels: [{ kind: 'main', dir: 0 }, ...options.map((o) => ({ kind: o.kind, dir: o.side }))] } });
    }
  }
}
