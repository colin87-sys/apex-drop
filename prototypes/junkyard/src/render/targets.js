// The target layer, drawn (fun-research/TARGET_LAYER_PLAN.md v2, sections 2.4 to 2.6). Reads the rider (park axes;
// world z = -pz) and its events. The token arcs are the world objects' tokens (props/objects.js); here:
//
// - a named gap's landing mark (a ring of chevrons on the snow) and a flag by its lip, for every gap that lands at a
//   place (park/targets/guides.js), in one static mesh;
// - its dashed guide: DASHES dashes on a parabola from the lip to the mark, shown to a rider within SHOW_FROM m of the
//   lip, LANE m of the kicker's axis and CONE degrees of its heading, kept through that kicker's air and faded FADE s
//   after it; never on a jump that carries a token arc (one trail per jump);
// - the hidden targets: a snowman (Glacier) or the Yard's Night Watchman, a scarecrow of scrap (an oil-drum body, a
//   traffic-cone head under a hard hat, a hi-vis band, a lamp), each falling apart when found and back next run;
// - a thread-through line's next gate: a small gold diamond pulsing over it once the line is under way.
//
// Cost: one mesh for every mark and flag, one per guide (hidden when not shown), one per hidden figure's part.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TARGETS } from '../config.js';
import { GAP_GUIDES } from '../park/targets/guides.js';
import { HIDDEN } from '../park/targets/index.js';
import { lineSteps } from '../sim/targets.js';
import { THREAD_LINES } from '../park/targets/index.js';
import { groundAt, snowAt } from '../park/terrain.js';

const G = TARGETS.GAP_GUIDE;
const COL = { mark: '#FFC21A', ink: '#1B1F3B', pole: '#e8e8e8', flag: '#FF4F1F', dash: '#FFC21A' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** A flat strip on the snow from (ax, az) to (bx, bz), w m wide, draped (each end at the ground + lift). */
function strip(ax, az, bx, bz, w, lift, colour, out) {
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, nx = (-dz / L) * w * 0.5, nz = (dx / L) * w * 0.5;
  const P = [[ax - nx, az - nz], [ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz]].map(([x, z]) => [x, groundAt(x, z) + lift, -z]);
  out.push(quad(P, colour));
}
/** A quad (4 world points, counter-clockwise from above) as a two-sided BufferGeometry with one vertex colour. */
function quad(P, colour) {
  const c = new THREE.Color(colour), g = new THREE.BufferGeometry();
  const idx = [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2];
  const pos = [], col = [];
  for (const i of idx) { pos.push(...P[i]); col.push(c.r, c.g, c.b); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const tint = (geo, colour) => {
  const c = new THREE.Color(colour), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo.index ? geo.toNonIndexed() : geo;
};
const bare = (geo) => { const g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'color') g.deleteAttribute(k); return g; };

/** The ring of chevrons round a mark, each pointing along the flight (heading rot), and the flag by the lip. */
function markAndFlag(gd, out) {
  const [mx, mz] = gd.mark, R = G.MARK_R, n = 10, fx = Math.sin(gd.rot), fz = Math.cos(gd.rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, cx = mx + Math.cos(a) * R, cz = mz + Math.sin(a) * R;
    // a chevron: two short strips meeting at its point, along the flight
    const s = 0.9, px = cx + fx * s * 0.5, pz = cz + fz * s * 0.5, bx = -fz, bz = fx;
    strip(px - fx * s + bx * s * 0.7, pz - fz * s + bz * s * 0.7, px, pz, 0.32, 0.07, i % 2 ? COL.mark : COL.ink, out);
    strip(px - fx * s - bx * s * 0.7, pz - fz * s - bz * s * 0.7, px, pz, 0.32, 0.07, i % 2 ? COL.mark : COL.ink, out);
  }
  // the flag: a pole FLAG_H m tall beside the lip (on the side away from the mark's offset) and a pennant
  const side = (gd.mark[0] - gd.lip[0]) * Math.cos(gd.rot) - (gd.mark[1] - gd.lip[1]) * Math.sin(gd.rot) > 0 ? -1 : 1;
  const ox = gd.lip[0] + Math.cos(gd.rot) * side * (gd.W / 2 + 1.2), oz = gd.lip[1] - Math.sin(gd.rot) * side * (gd.W / 2 + 1.2);
  const y0 = snowAt(ox, oz), H = G.FLAG_H;
  const pole = new THREE.CylinderGeometry(0.05, 0.06, H, 5);
  pole.translate(ox, y0 + H / 2, -oz);
  out.push(tint(bare(pole), COL.pole));
  const top = y0 + H, back = [-fx * 1.3, -fz * 1.3];
  out.push(quad([[ox, top, -oz], [ox, top - 0.8, -oz], [ox + back[0], top - 0.4, -(oz + back[1])], [ox + back[0], top - 0.4, -(oz + back[1])]], COL.flag));
}

/** A guide's dashes: DASHES short boxes on the parabola from the lip to the mark. */
function guideGeo(gd) {
  const [lx, lz] = gd.lip, [mx, mz] = gd.mark;
  const y0 = groundAt(lx, lz) + 0.6, y1 = groundAt(mx, mz) + 0.3, span = Math.hypot(mx - lx, mz - lz);
  const apex = clamp(G.APEX_K * span, G.APEX_MIN, G.APEX_MAX);
  const at = (t) => new THREE.Vector3(lx + (mx - lx) * t, y0 + (y1 - y0) * t + 4 * apex * t * (1 - t), -(lz + (mz - lz) * t));
  const parts = [];
  const n = G.DASHES;
  for (let i = 0; i < n; i++) {
    const t0 = (i + 0.2) / n, t1 = (i + 0.75) / n, a = at(t0), b = at(t1), len = a.distanceTo(b);
    const d = new THREE.BoxGeometry(0.55, 0.28, len);
    d.lookAt(b.clone().sub(a));
    d.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    parts.push(bare(d));
  }
  return mergeGeometries(parts);
}

/** The hidden figures' parts: [{ geo (at the figure's foot, local), colour }]. */
function figureParts(kind) {
  const P = [];
  const add = (geo, colour, x = 0, y = 0, z = 0) => { geo.translate(x, y, z); P.push({ geo: bare(geo), colour }); };
  if (kind === 'scarecrow') {
    // the Night Watchman: an oil drum, a hi-vis band, a cone head under a hard hat, two rebar arms, a lamp
    add(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 12), '#8C3B1E', 0, 0.55);
    add(new THREE.CylinderGeometry(0.44, 0.44, 0.22, 12), '#C8F01E', 0, 0.8);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 5), '#3b3f48', 0, 1.3);
    add(new THREE.ConeGeometry(0.28, 0.62, 10), '#FF6A1A', 0, 1.82);
    add(new THREE.SphereGeometry(0.26, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#FFD21A', 0, 1.98);
    const arm = new THREE.CylinderGeometry(0.035, 0.035, 1.5, 5); arm.rotateZ(Math.PI / 2); add(arm, '#5a4a3a', 0, 1.15);
    add(new THREE.BoxGeometry(0.16, 0.22, 0.16), '#FFE680', 0.78, 0.98);
  } else {
    // a snowman 2 m tall: three balls, a carrot, two coal eyes, a hat, two stick arms
    add(new THREE.SphereGeometry(0.5, 12, 8), '#f4f7fb', 0, 0.45);
    add(new THREE.SphereGeometry(0.37, 12, 8), '#f4f7fb', 0, 1.15);
    add(new THREE.SphereGeometry(0.26, 12, 8), '#f4f7fb', 0, 1.66);
    const nose = new THREE.ConeGeometry(0.05, 0.3, 6); nose.rotateX(-Math.PI / 2); add(nose, '#FF7A1A', 0, 1.66, 0.36);
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 10), '#1B1F3B', 0, 1.98);
    const arm = new THREE.CylinderGeometry(0.025, 0.025, 1.4, 4); arm.rotateZ(Math.PI / 2 - 0.3); add(arm, '#5a4030', 0, 1.25);
  }
  return P;
}

export function createTargetFx(scene, fx = {}) {
  const group = new THREE.Group();
  group.name = 'targets';
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true, side: THREE.DoubleSide });
  // marks and flags
  const statics = [];
  for (const gd of GAP_GUIDES) markAndFlag(gd, statics);
  if (statics.length) {
    const m = new THREE.Mesh(mergeGeometries(statics), mat);
    m.name = 'targets:marks';
    group.add(m);
  }
  // guides
  const dashMat = new THREE.MeshBasicMaterial({ color: COL.dash, fog: true });
  const guides = GAP_GUIDES.filter((g) => g.dashes).map((gd) => {
    const m = new THREE.Mesh(guideGeo(gd), dashMat.clone());
    m.material.transparent = true; m.material.opacity = 0; m.material.depthWrite = false;
    m.name = `targets:guide:${gd.id}`; m.visible = false;
    group.add(m);
    return { gd, m, k: 0, hold: 0, sn: Math.sin(gd.rot), cs: Math.cos(gd.rot) };
  });
  // hidden figures
  const lit = new THREE.MeshLambertMaterial({ vertexColors: true });
  const figures = HIDDEN.map((h) => {
    const y = snowAt(h.at[0], h.at[1]), root = new THREE.Group();
    root.position.set(h.at[0], y, -h.at[1]);
    root.name = `targets:hidden:${h.id}`;
    const parts = figureParts(h.kind).map(({ geo, colour }) => {
      const m = new THREE.Mesh(tint(geo, colour), lit);
      m.castShadow = true;
      root.add(m);
      return { m, v: new THREE.Vector3(), w: new THREE.Vector3() };
    });
    group.add(root);
    return { h, root, parts, live: -1 };
  });
  // the thread line's next gate
  const lines = THREAD_LINES.map((l) => ({ l, steps: lineSteps(l), next: 0 }));
  const pip = new THREE.Mesh(new THREE.OctahedronGeometry(0.8, 0), new THREE.MeshBasicMaterial({ color: COL.mark, fog: true }));
  pip.name = 'targets:next-gate'; pip.visible = false;
  group.add(pip);
  scene.add(group);

  let time = 0;
  const fall = (f) => {
    f.live = 0;
    for (const p of f.parts) { p.v.set((Math.random() - 0.5) * 3, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 3); p.w.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6); }
    const [x, z] = f.h.at, y = snowAt(x, z) + 1.2;
    if (fx.emit) for (let i = 0; i < 24; i++) fx.emit(0, x, y, -z, (Math.random() - 0.5) * 5, 1 + Math.random() * 3, (Math.random() - 0.5) * 5, 0.8, 0.25);
  };
  const rebuild = (f) => { f.live = -1; for (const p of f.parts) { p.m.position.set(0, 0, 0); p.m.rotation.set(0, 0, 0); } };

  return {
    group, guides, figures,
    event(e) {
      if (e.type === 'hidden') { const f = figures.find((q) => q.h.id === e.id); if (f && f.live < 0) fall(f); return; }
      if ((e.type === 'respawn' && e.reason === 'restart') || e.type === 'lift') for (const f of figures) rebuild(f);
      if (e.type === 'respawn' || e.type === 'line-reset') for (const L of lines) if (e.type === 'respawn' || L.l.id === e.id) L.next = 0;
      if (e.type === 'line-step') { const L = lines.find((q) => q.l.id === e.id); if (L) L.next = e.n < e.of ? e.n : 0; }
      if (e.type === 'line-run') { const L = lines.find((q) => q.l.id === e.id); if (L) L.next = 0; }
    },
    update(dt, r) {
      time += dt;
      // guides: shown to a rider lined up on the kicker, and through its air
      for (const g of guides) {
        const { gd } = g, dx = r.x - gd.lip[0], dz = r.z - gd.lip[1];
        const along = dx * g.sn + dz * g.cs, side = dx * g.cs - dz * g.sn;
        let dh = r.heading - gd.rot; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
        const lined = r.mode !== 'AIR' && along < 0 && along > -G.SHOW_FROM && Math.abs(side) <= G.LANE && Math.abs(dh) <= (G.CONE * Math.PI) / 180;
        const flying = r.mode === 'AIR' && r.takeoffFrom === gd.from;
        if (lined || flying) g.hold = G.FADE; else g.hold = Math.max(0, g.hold - dt);
        const want = g.hold > 0 ? 1 : 0;
        g.k += clamp(want - g.k, -dt * 3, dt * 4);
        g.m.visible = g.k > 0.01;
        if (g.m.visible) g.m.material.opacity = 0.85 * g.k * (0.8 + 0.2 * Math.sin(time * 6));
      }
      // hidden figures falling apart
      for (const f of figures) {
        if (f.live < 0 || f.live > 2) continue;
        f.live += dt;
        for (const p of f.parts) {
          p.v.y -= 15 * dt;
          p.m.position.addScaledVector(p.v, dt);
          if (p.m.position.y < 0) { p.m.position.y = 0; p.v.multiplyScalar(0.4); p.v.y = Math.abs(p.v.y) * 0.3; p.w.multiplyScalar(0.5); }
          p.m.rotation.x += p.w.x * dt; p.m.rotation.y += p.w.y * dt; p.m.rotation.z += p.w.z * dt;
        }
      }
      // the next gate of a line under way
      const L = lines.find((q) => q.next > 0);
      pip.visible = !!L;
      if (L) {
        const [[ax, az], [bx, bz]] = L.steps[L.next].gate || [[0, 0], [0, 0]];
        const x = (ax + bx) / 2, z = (az + bz) / 2;
        pip.position.set(x, snowAt(x, z) + 5 + Math.sin(time * 4) * 0.3, -z);
        pip.rotation.y = time * 2;
        pip.scale.setScalar(1 + 0.15 * Math.sin(time * 8));
      }
    },
  };
}
