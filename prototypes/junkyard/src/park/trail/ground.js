// TRAIL: the pieces on plain snow. Per line: the groomed lane (a ribbon of points with a width), the centre paint (dashes), and the lip bar and landing box of every
// line kicker (straight bars with a width). All plain data in map coordinates, 1 cm, in a fixed order. Nothing here is ridden.
import { sampleAt, r2 } from './geom.js';

export function addGround(T) {
  const { P, graph } = T;
  T.pieces = {};
  for (const [k, g] of Object.entries(graph.lines)) {
    const pc = (T.pieces[k] ||= {});
    pc.lane = []; pc.dashes = []; pc.bars = [];
    const R = g.R;
    for (const [a0, b] of g.ground) {
      const a = Math.max(a0, P.start); if (b - a < 4) continue;
      // the lane: every 2 m, 8 m wide, narrowing to the next feature's width over the last 20 m (a stretch that ends at a feature's foot)
      const nextF = g.features.find((f) => f.sEntry - 1 >= b - 3 && f.sEntry - 1 <= b + 3);
      const endW = nextF ? Math.max(P.lane.minWidth, Math.min(P.lane.width, nextF.width + 2)) : P.lane.width;
      const pts = [];
      for (let s = a; s <= b + 1e-6; s += P.lane.step) {
        const q = sampleAt(R, Math.min(s, b)), w = P.lane.width + (endW - P.lane.width) * Math.max(0, Math.min(1, 1 - (b - s) / P.lane.narrowOver));
        pts.push([r2(q.x), r2(q.z), r2(w)]);
      }
      if (b - (a + Math.floor((b - a) / P.lane.step) * P.lane.step) > 0.5) { const q = sampleAt(R, b); pts.push([r2(q.x), r2(q.z), r2(endW)]); }
      pc.lane.push({ s0: r2(a), s1: r2(b), pts });
      // the centre paint: dashes `dash` long every `period`, none within `lead` of a stretch's ends (the hub's own paint runs to `start`)
      const dash = (s) => { const p0 = sampleAt(R, s), p1 = sampleAt(R, s + P.paint.dash); pc.dashes.push(r2(p0.x), r2(p0.z), r2(p1.x), r2(p1.z)); };
      const sFirst = a + (a0 < P.start ? 2 : P.paint.lead / 2), sLast = b - P.paint.lead / 2 - P.paint.dash; let sPrev = -Infinity;
      for (let s = sFirst; s <= sLast + 1e-9; s += P.paint.period) { dash(s); sPrev = s; }
      if (sLast - sPrev > 1.5 && sLast >= sFirst) dash(sLast); // (the last dash stands where the lead ends, so a longer period never leaves the stretch's end bare)
    }
    // a line kicker: the take-off bar across its lip and an open box where it is landed (centred on the ridden landing, along the line there)
    for (const f of g.features) {
      if (f.kind !== 'kicker' || !f.lip) continue;
      const u = [Math.sin(f.heading), Math.cos(f.heading)], n = [u[1], -u[0]], half = f.width / 2 + P.lip.over;
      pc.bars.push({ kind: 'lip', id: f.id, a: [r2(f.lip[0] - n[0] * half), r2(f.lip[1] - n[1] * half)], b: [r2(f.lip[0] + n[0] * half), r2(f.lip[1] + n[1] * half)], w: P.lip.bar });
      if (f.land) {
        const q = sampleAt(R, f.sExit), ux = q.tx, uz = q.tz, nx = uz, nz = -ux, hw = P.landing.width / 2, hl = P.landing.length / 2, c = f.land;
        const C = (a, b) => [r2(c[0] + nx * a + ux * b), r2(c[1] + nz * a + uz * b)];
        const box = [C(-hw, -hl), C(hw, -hl), C(hw, hl), C(-hw, hl)];
        // open at the near end: two side bars and the far bar (the rider comes in through the gap)
        pc.bars.push({ kind: 'landing', id: f.id, a: box[0], b: box[3], w: P.landing.line }, { kind: 'landing', id: f.id, a: box[3], b: box[2], w: P.landing.line }, { kind: 'landing', id: f.id, a: box[2], b: box[1], w: P.landing.line });
      }
    }
  }
}
