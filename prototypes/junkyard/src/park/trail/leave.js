// TRAIL: bends and leave points (plan, PR 4). Chevrons painted on the snow and arrow boards on the outside of every bend (3 boards, 5 over 45 degrees); a rope catch fence on
// the drift side of every leave zone of the ridden census, 12 m off the line closing to 8 m, with an arrow board every 15 m pointing back in; and a paler dashed return
// path from where a drifting rider ends up, curving back onto the line before the next feature's run-in, with one tall banner at its start. Draw-only: the fence is not solid.
import { sampleAt, nearestS, hermite, pale, r2, DEG, wrap, alongPath } from './geom.js';
import { makeClear } from './markers.js';
import { seen } from './sight.js';

export function addLeave(T) {
  const { P, graph, input } = T;
  const clear = makeClear(T);
  for (const [k, g] of Object.entries(graph.lines)) {
    const pc = T.pieces[k]; pc.chevrons = []; pc.boards = []; pc.fences = []; pc.returns = []; pc.ends = []; pc.noFence = [];
    const onGround = (s, m = 2) => g.ground.some(([a, b]) => s >= a + m && s <= b - m);
    // ---- bends ----
    for (const b of g.bends) {
      const dir = Math.sign(b.turn) || 1; // +1: the line turns right
      const sharp = Math.abs(b.turn) / DEG > P.board.sharpDeg, nB = sharp ? P.board.nSharp : P.board.nBend;
      for (let i = 0; i < P.chevron.n; i++) {
        const s = b.sPeak + (i - (P.chevron.n - 1) / 2) * P.chevron.gap;
        if (!onGround(s, 3)) continue;
        const q = sampleAt(g.R, s), a = q.h + dir * P.chevron.skew * DEG, d = [Math.sin(a), Math.cos(a)], n = [d[1], -d[0]], hw = P.chevron.width / 2;
        const apex = [q.x + d[0] * 0.6, q.z + d[1] * 0.6];
        for (const sd of [-1, 1]) pc.chevrons.push({ a: [r2(apex[0]), r2(apex[1])], b: [r2(q.x - d[0] * 0.6 + n[0] * hw * sd), r2(q.z - d[1] * 0.6 + n[1] * hw * sd)], w: P.chevron.bar });
      }
      for (let i = 0; i < nB; i++) {
        const s = b.sPeak + (i - (nB - 1) / 2) * P.board.gap;
        if (s < 24 || s > g.len - 6 || !onGround(s, 2)) continue;
        const q = sampleAt(g.R, s), nx = q.tz, nz = -q.tx;
        for (const out of [P.board.out, P.board.out + 2, P.board.out + 4]) {
          const x = q.x - nx * out * dir, z = q.z - nz * out * dir; // (the outside of the bend: away from the side it turns toward)
          if (!clear(k, x, z, null, 3)) continue;
          pc.boards.push({ x: r2(x), z: r2(z), heading: r2(q.h), dir, h: P.board.post + 0.8, kind: 'bend', s: r2(s) }); break;
        }
      }
    }
    // ---- leave zones: a fence on the drift side, a return path from each distinct end ----
    for (const z of input.census?.zones?.[k] || []) {
      const side = z.side === 'right' ? 1 : -1;
      const s0 = z.sFeature + P.fence.after; let posts = [];
      // (blocked by decks, rocks or another feature: the fence moves 3 m, then 6 m further out, then starts later along the line)
      for (const [extra, delay] of [[0, 0], [3, 0], [6, 0], [0, 15], [3, 15], [6, 30]]) {
        posts = [];
        for (let s = s0 + delay; s <= s0 + delay + P.fence.length + 1e-6; s += P.fence.span) {
          if (s > g.len - 6) break;
          const t = (s - s0 - delay) / P.fence.length, off = P.fence.start + (P.fence.end - P.fence.start) * t + extra, q = sampleAt(g.R, s);
          const x = q.x + q.tz * off * side, z2 = q.z - q.tx * off * side;
          posts.push(clear(k, x, z2, null, 1.2, 4) ? [r2(x), r2(z2)] : null);
        }
        if (posts.filter(Boolean).length >= Math.ceil(posts.length * 0.6)) { posts.shiftS = delay; break; }
      }
      if (posts.filter(Boolean).length >= 3) {
        const boards = [];
        for (let i = 0; i < posts.length; i += Math.round(P.fence.boardEvery / P.fence.span)) if (posts[i]) {
          const q = sampleAt(g.R, s0 + (posts.shiftS || 0) + i * P.fence.span);
          boards.push({ x: posts[i][0], z: posts[i][1], heading: r2(q.h), dir: -side, h: 1.2 + 0.7, kind: 'fence', s: r2(s0 + (posts.shiftS || 0) + i * P.fence.span) }); // (it points back toward the line)
        }
        pc.fences.push({ features: z.features, side: z.side, sFeature: z.sFeature, posts, boards });
        pc.boards.push(...boards);
      } else pc.noFence.push({ features: z.features, side: z.side, sFeature: z.sFeature }); // (the drift side is taken by other features: no room for a fence; the return path still shows the way)
      // the return paths: from each end (merged when within 25 m of one already drawn)
      const done = [];
      for (const e of [...z.ends].sort((a, b) => b.dist - a.dist)) {
        if (done.length >= P.ret.perZone || done.some((d) => Math.hypot(d[0] - e.end[0], d[1] - e.end[1]) < P.ret.apart)) continue; done.push(e.end);
        const sEnd = nearestS(g.R, e.end[0], e.end[1]).s;
        const nextF = g.features.find((f) => f.sEntry > sEnd - 5);
        const lim = nextF ? nextF.sEntry - 20 : g.len - 10;
        const h0 = e.heading, path = (sb) => { const q = sampleAt(g.R, sb); return hermite(e.end, [Math.sin(h0), Math.cos(h0)], [q.x, q.z], [q.tx, q.tz], 1); };
        // (a rider cannot ride up: the path must not climb more than ret.climb m anywhere. The preferred rejoin is 25 to 40 m on, before the next run-in; if that
        // climbs, the first rejoin further down the line, within ret.reach m, that does not; if none, the one that climbs least)
        const climbOf = (c) => { if (!input.hAt) return 0; let lo = Infinity, m = 0; for (let i = 0; i < c.length; i += 2) { const h = input.hAt(c[i][0], c[i][1]); lo = Math.min(lo, h); m = Math.max(m, h - lo); } return m; };
        const pref = Math.max(Math.min(sEnd + (P.ret.rejoinMin + P.ret.rejoinMax) / 2, lim), Math.min(sEnd + 10, g.len - 6));
        let sBack = pref, curve = path(pref), best = climbOf(curve);
        // (the way back as ridden: the census steered a real rider from this end to the line; its path, 1 m apart, is the curve. The Hermite curve above is the fallback for an end that had no ridden way back)
        const ridden = e.ret && e.ret.path && e.ret.path.length > 2 ? e.ret : null;
        if (ridden) { curve = alongPath(ridden.path, 1); sBack = ridden.s ?? sEnd + 25; best = climbOf(curve); }
        for (let sb = Math.min(sEnd + 10, g.len - 6); !ridden && best > P.ret.climb && sb <= Math.min(g.len - 6, sEnd + P.ret.reach); sb += 5) { const c = path(sb), m = climbOf(c); if (m < best - 1e-6) { best = m; sBack = sb; curve = c; } }
        // dashes 2 m long every `ret.period` m, for at most `ret.maxLen` m (the phone budget)
        const dashes = []; for (let i = 0; i + 2 < Math.min(curve.length, P.ret.maxLen); i += P.ret.period) dashes.push(r2(curve[i][0]), r2(curve[i][1]), r2(curve[i + 2][0]), r2(curve[i + 2][1]));
        pc.returns.push({ features: z.features, from: [r2(e.end[0]), r2(e.end[1])], heading: r2(h0), sBack: r2(sBack), climb: r2(best), dashes });
        // the banner at the path's start: 8 to 22 m ahead of where the rider ended up, the way they were going, in view from there
        const f = [Math.sin(h0), Math.cos(h0)], r = [f[1], -f[0]]; let placed = false;
        for (const min of P.banner.clearances) for (const dl of [10, 14, 18, 22, 8]) for (const lat of [0, 4, -4, 7, -7]) {
          if (placed) break;
          const x = e.end[0] + f[0] * dl + r[0] * lat, zz = e.end[1] + f[1] * dl + r[1] * lat;
          if (!clear(k, x, zz, null, min, 0) || !seen(T, e.end[0], e.end[1], { x, z: zz, h: P.ret.banner })) continue;
          pc.banners.push({ id: `return@${r2(e.end[0])},${r2(e.end[1])}`, kind: 'return', x: r2(x), z: r2(zz), h: P.ret.banner, side: 1, heading: r2(h0), hex: pale(g.hex), line: false }); placed = true;
        }
        pc.ends.push({ x: r2(e.end[0]), z: r2(e.end[1]), heading: r2(h0), dist: e.dist, zone: z.features.join('+'), side: z.side });
      }
    }
  }
  void pale; void wrap; void input;
}
