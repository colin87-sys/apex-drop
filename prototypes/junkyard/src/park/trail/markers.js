// TRAIL: feature markers and route gates (plan, PR 3). Per line: banners at every line kicker (a pair 4.5 m tall, 1.5 m outside the ramp's foot), a pair of flags at every
// line rail's entry, one paler 3 m banner at every side option the audit says a rider can reach, and the route gates (a flag pair across the line) at 40 m on straights,
// 20 m in a bend and for 60 m after every landing. Every marker keeps 3 m off every feature but its own, off decks and off the other lines' guides: it is moved
// outward (7, 9, 11 m for a gate) or dropped. Plain data, fixed order.
import { sampleAt, pale, pointGrid, r2, DEG } from './geom.js';
import { visibleMarkers, seen } from './sight.js';

/** The placement test every marker uses: clear(line, x, z, exceptFeatureId, minClearance, minFromOwnPath). */
export function makeClear(T) {
  const { graph, keepOut, onSolid } = T;
  const guides = Object.fromEntries(Object.entries(graph.lines).map(([k, g]) => [k, pointGrid(Array.from({ length: Math.floor(g.R.n / 2) }, (_, i) => [g.R.x[i * 2], g.R.z[i * 2]]), 32)]));
  const otherGuide = (k, x, z) => { let m = 96; for (const [o, f] of Object.entries(guides)) if (o !== k) m = Math.min(m, f(x, z, 96)); return m; };
  // (ownMin: no marker stands on its own line's path: 1.4 m off it at a feature's own banners, 4 m for an option's banner, a beacon or a gate)
  const lands = Object.values(graph.lines).flatMap((g) => g.features.filter((f) => f.kind === 'kicker' && f.land).map((f) => f.land)); // (a landing box is 8 m square: nothing stands in it)
  const standsOn = T.input.standsOn; // (a map's own test for any other ridden surface: a landing, a hip, a pad)
  const clear = (k, x, z, except, min = 3, ownMin = 4) => keepOut(x, z, except) >= min && !(onSolid && onSolid(x, z)) && !(standsOn && standsOn(x, z)) && otherGuide(k, x, z) > 12 && guides[k](x, z, 12) >= ownMin && lands.every((l) => Math.hypot(x - l[0], z - l[1]) > 6.2);
  return clear;
}

export function addMarkers(T) {
  const { P, graph } = T;
  const clear = makeClear(T);
  for (const [k, g] of Object.entries(graph.lines)) {
    const pc = T.pieces[k]; pc.banners = []; pc.gates = [];
    const hex = g.hex, soft = pale(hex);
    // ---- features: line kickers a pair of banners at the foot, line rails a pair of flags at the entry, reachable options one paler banner ----
    for (const f of [...g.features, ...g.options]) {
      const isLine = f.role === 'line';
      if (!isLine && f.reach < P.fork.reachMin) continue; // (a banner is a promise: no promise at a feature a rider cannot reach)
      const u = [Math.sin(f.heading), Math.cos(f.heading)], n = [u[1], -u[0]]; // n: to the rider's right
      const out = f.kind === 'kicker' ? f.width / 2 + P.banner.out : P.banner.out;
      const h = isLine ? (f.kind === 'kicker' ? P.banner.line : P.banner.railFlag) : P.banner.option;
      const kind = isLine ? (f.kind === 'kicker' ? 'banner' : 'flag') : 'option';
      const sides = isLine ? [-1, 1] : [Math.sign(-f.off) || 1]; // an option's banner stands on the side toward the line
      for (const sd of sides) {
        // (blocked by a neighbour's footprint: move outward 1 to 3 m, then back up the run-in 3, 6 and 9 m)
        // (a crowded cluster, Peak Park's garden: if nothing is 3 m clear, 2 m, then 1.2 m: a pole that close is still beside the feature, not on it)
        let done = false;
        for (const min of P.banner.clearances) for (const back of [0, 3, 6, 9]) for (const extra of [0, 1, 2, 3]) {
          if (done) break;
          const x = f.entry[0] + n[0] * (out + extra) * sd - u[0] * back, z = f.entry[1] + n[1] * (out + extra) * sd - u[1] * back;
          if (!clear(k, x, z, f.id, min, isLine ? 1.4 : 4)) continue;
          pc.banners.push({ id: f.id, kind, x: r2(x), z: r2(z), h, side: sd, heading: r2(f.heading), hex: isLine ? hex : soft, line: isLine }); done = true;
        }
      }
    }
    // ---- gates ----
    const bendAt = (s) => g.bends.some((b) => s >= b.s0 - 10 && s <= b.s1 + 10);
    const afterLanding = (s) => g.features.some((f) => s >= f.sExit && s <= f.sExit + P.gate.afterFor);
    const onGround = (s) => g.ground.some(([a, b]) => s >= a + 3 && s <= b - 3);
    let s = P.gate.start;
    while (s < g.len - 6) {
      if (onGround(s)) {
        const q = sampleAt(g.R, s), nx = q.tz, nz = -q.tx;
        for (const sd of [-1, 1]) for (const off of P.gate.offsets) {
          const x = q.x + nx * off * sd, z = q.z + nz * off * sd;
          if (!clear(k, x, z, null, 3)) continue;
          pc.gates.push({ x: r2(x), z: r2(z), side: sd, s: r2(s), hex }); break;
        }
      }
      s += bendAt(s) || afterLanding(s) ? P.gate.bend : P.gate.straight;
    }
  }
}
