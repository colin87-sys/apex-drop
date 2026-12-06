// The Glacier's props, in the code-made cel-shaded style of map 1's (PropBuilder: flat colours, ink on the big silhouettes), for
// every class of the faithful layout (PLAN section 6 and 7.9). The snow shapes themselves (kickers, hips, pads, pipe walls) are
// terrain (render/tiles.js); here are their paint and dressing, the gate poles, the lift, the snow fences, the advert nets, tents
// and plain props, the 110 painted stamp lines and the markers of what the pack names without a size.
//
// Approximate records are drawn the same way but visibly apart: dashed amber lines instead of solid, amber-capped markers, and
// the object's own colour kept. They are flagged `approx` in the data; GLACIER.SHOW_APPROX = false removes them from the
// layout, so they are not drawn at all. Everything here is placed at the data positions; sizes the data does not hold are the
// plan's placeholders (7.9) and are named as such below. No third-party artwork, no logos.
import * as THREE from 'three';
import { PropBuilder, lin } from './builder.js';
import { KICKERS, COPING, POLES, FENCES, LIFT, PROPS, MARKERS, STAMP_LINES, SCENERY_MESHES, PARAMS } from '../../park/layout.js';
import { snowAt, poleSpan } from '../../park/terrain.js';
import { START } from '../../park/layout/glacier/play.js';

const W = (x, y, z) => new THREE.Vector3(x, y, -z); // park axes -> world
const DEG = Math.PI / 180;
const COL = {
  takeoff: '#E0359E', // the take-off paint's magenta (V16: inferred from the other map)
  landing: '#3E7BE0', // landing lines, blue
  shape: '#E8EEF7', finish: '#1d1f24', approx: '#F2A33A', exactEdge: '#FF2E88',
  red: '#D8332A', blue: '#2F6DB5', net: '#F26B1D', steel: '#5d626c', steelDark: '#2c2f36', wood: '#8A6040', tent: '#E8E4DA', panel: '#2F6DB5', white: '#f2f3f5',
};
const m = (hex, o = {}) => ({ colour: lin(hex), rust: 0, chip: 0.15, cap: 0, ink: false, ...o });
const mi = (hex, o = {}) => m(hex, { cap: 1, ink: true, ...o });

/** A painted strip along park points [[x, z], ...] a few centimetres over the snow. */
function ribbon(pb, pts, width, hex, lift = 0.07) {
  const pos = [];
  const v = pts.map(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1, nx = -tz / l * width / 2, nz = tx / l * width / 2;
    return [[x + nx, snowAt(x + nx, z + nz) + lift, z + nz], [x - nx, snowAt(x - nx, z - nz) + lift, z - nz]];
  });
  for (let i = 0; i + 1 < v.length; i++) {
    const [l0, r0] = v[i], [l1, r1] = v[i + 1];
    for (const p of [l0, r0, r1, l0, r1, l1]) pos.push(p[0], p[1], -p[2]);
  }
  if (!pos.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  pb.add(g, m(hex, { chip: 0.1 }));
}
const sample = (a, b, step) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
/** A line from a to b: solid, or dashed (1.2 m on, 0.8 m off) when `dashed` (an approximate record). */
function stroke(pb, a, b, width, hex, dashed) {
  if (!dashed) return ribbon(pb, sample(a, b, 1.5), width, hex);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / (L || 1), uz = (b[1] - a[1]) / (L || 1);
  for (let s = 0; s < L; s += 2) { const e = Math.min(L, s + 1.2); ribbon(pb, sample([a[0] + ux * s, a[1] + uz * s], [a[0] + ux * e, a[1] + uz * e], 1), width, hex); }
}
/** The kicker's frame: relative (u across to the right, v along the heading, lip at 0) -> park x, z. */
const framed = (c, rot) => { const r = rot * DEG, cs = Math.cos(r), sn = Math.sin(r); return (u, v) => [c[0] + u * cs + v * sn, c[1] - u * sn + v * cs]; };

/** Lip line and both top edges of every take-off kicker or jump (V16: the 90 parametric kickers have no paint stamp). */
function kickerPaint(pb, k) {
  const f = framed(k.c, k.rot), half = Math.max(0.3, k.W / 2 - 0.12), hex = k.approx ? COL.approx : COL.exactEdge, w = k.W >= 10 ? 0.22 : 0.16;
  stroke(pb, f(-half, -0.12), f(half, -0.12), w, hex, k.approx);
  if (k.jumpKind && k.approx && !k.profile?.pts) return; // a bare placeholder: the lip line only
  for (const s of [-1, 1]) stroke(pb, f(s * half, -k.L * 0.9), f(s * half, -0.12), w, hex, k.approx);
  // a flag pole at each end of the lip line of a placeholder, amber capped: it says "shape not available"
  if (k.approx) for (const s of [-1, 1]) { const [x, z] = f(s * (half + 0.4), -0.2), y = snowAt(x, z); pb.rod(W(x, y, z), W(x, y + 1.0, z), 0.03, m(COL.approx, { cap: 0 }), 5); }
}

/** A coping line (EDGE1 to EDGE5): the exact lip marker of a pipe, a solid line. */
const copingPaint = (pb, e) => stroke(pb, [e.a[0], e.a[1]], [e.b[0], e.b[1]], 0.3, COL.shape, false);

/** A boardercross gate pole (V19): a 2.2 m pole scaled by the data, with a triangular flag, red or blue as named. */
function gatePole(pb, p) {
  const sp = poleSpan(p), y = sp.foot, hex = p.colour === 'red' ? COL.red : COL.blue; // the collider's own span (park/terrain.js poleSpan)
  pb.rod(W(p.px, y, p.pz), W(p.px, sp.top, p.pz), 0.05 * p.scale, mi('#e9edf5', { chip: 0.1 }), 6);
  const g = new THREE.BufferGeometry();
  const yaw = p.rot * DEG, sx = Math.sin(yaw + Math.PI / 2) * 0.55, sz = Math.cos(yaw + Math.PI / 2) * 0.55;
  const top = sp.top, v = [p.px, top, p.pz, p.px + sx, top - 0.22, p.pz + sz, p.px, top - 0.44, p.pz];
  g.setAttribute('position', new THREE.Float32BufferAttribute([v[0], v[1], -v[2], v[3], v[4], -v[5], v[6], v[7], -v[8]], 3));
  g.computeVertexNormals();
  pb.add(g, m(hex, { sway: 1 }));
}

/** A snow fence (V18, D10): a post at every data position, a panel 1.00 m high and 3.04 m long (R11), an orange net strip between posts. */
function fence(pb, f) {
  const P = f.posts, H = f.H || 1.0, pos = [];
  P.forEach(([x, z, y], i) => {
    pb.rod(W(x, y, z), W(x, y + H, z), 0.04, m('#4a3a2e', { chip: 0.3 }), 5);
    if (i + 1 < P.length) {
      const [x1, z1, y1] = P[i + 1];
      const a = [x, y + 0.25, z], b = [x1, y1 + 0.25, z1], c = [x1, y1 + H - 0.1, z1], d = [x, y + H - 0.1, z];
      for (const q of [a, b, c, a, c, d, a, c, b, a, d, c]) pos.push(q[0], q[1], -q[2]);
    }
  });
  if (!pos.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  pb.add(g, m(COL.net, { sway: 0.4 }));
}

/** The play layer's boundary fence (layout/glacier/play.js, regionFences): the same orange net and posts as the snow fences (fence()), 1.5 m high, on the edge of the playable
 *  region, cut into 160 m runs so each is culled with its own tile; a NO RUN board every 150 m, on two posts, facing the playable side: red, a white bar across it. Nothing solid. */
function playFence(pick, f) {
  const H = f.H || 1.5, runs = new Map();
  f.posts.forEach(([x, z], i) => {
    const key = Math.floor(z / 160);
    if (!runs.has(key)) runs.set(key, []);
    runs.get(key).push([x, z, snowAt(x, z)]);
    // the first post of the next run is also the last of this one: no gap in the net
    const nk = i + 1 < f.posts.length ? Math.floor(f.posts[i + 1][1] / 160) : key;
    if (nk !== key) { if (!runs.has(nk)) runs.set(nk, []); runs.get(nk).push([x, z, snowAt(x, z)]); }
  });
  for (const [key, posts] of runs) if (posts.length > 1) fence(pick(key * 160), { posts, H });
  for (const [x, z, yaw] of f.signs || []) {
    const pb = pick(z), y = snowAt(x, z), ux = Math.cos(yaw), uz = -Math.sin(yaw), hw = 0.9;
    pb.rod(W(x - ux * hw, y, z - uz * hw), W(x - ux * hw, y + 2.4, z - uz * hw), 0.05, m('#4a3a2e', { chip: 0.3 }), 5);
    pb.rod(W(x + ux * hw, y, z + uz * hw), W(x + ux * hw, y + 2.4, z + uz * hw), 0.05, m('#4a3a2e', { chip: 0.3 }), 5);
    const nx = -uz * 0.04, nz = ux * 0.04; // the board's thickness, across its face
    for (const [a, b, hex] of [[1.2, 2.3, COL.red], [1.65, 1.85, COL.white]]) { // a red board with a white bar across it (NO RUN)
      const g = new THREE.BufferGeometry(), c = [[x - ux * hw, y + a, z - uz * hw], [x + ux * hw, y + a, z + uz * hw], [x + ux * hw, y + b, z + uz * hw], [x - ux * hw, y + b, z - uz * hw]];
      const pos = [];
      for (const q of [0, 1, 2, 0, 2, 3]) pos.push(c[q][0] + (hex === COL.white ? nx : 0), c[q][1], -(c[q][2] + (hex === COL.white ? nz : 0)));
      for (const q of [0, 2, 1, 0, 3, 2]) pos.push(c[q][0] + (hex === COL.white ? nx : 0), c[q][1], -(c[q][2] + (hex === COL.white ? nz : 0)));
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      pb.add(g, m(hex, { chip: 0.1 }));
    }
  }
}

/** The lift (V21, D10): the two stations at the data positions (placeholder boxes: the shape is batched), the eight supports as towers of the impostor box
 *  (19.5 m tall, 10.1 m wide: a mast and a cross arm along the support's yaw), and the four cables as their real polylines (85 vertices each, not
 *  grindable), with static chairs along them. */
function lift(pb, L) {
  for (const s of L.stations) {
    const y = s.py, r = s.rot * DEG;
    const box = (hu, hf, y0, y1, hex, o = {}) => {
      const g = new THREE.BoxGeometry(hu * 2, y1 - y0, hf * 2);
      g.rotateY(r); g.translate(s.px, (y0 + y1) / 2, -s.pz);
      pb.add(g, mi(hex, o));
    };
    box(2.2, 3.0, y, y + 0.8, '#62666d');
    box(1.6, 2.6, y + 0.8, y + 5.2, '#9b9ea4');
    box(2.4, 3.2, y + 5.2, y + 6.0, '#2c2f36');
  }
  for (const s of L.supports) {
    const sc = s.scale, y = s.py, top = y + s.h;
    pb.rod(W(s.px, y - 0.3, s.pz), W(s.px, top, s.pz), 0.4 * sc, mi(COL.steel, { rust: 0.2 }), 10, 0.3 * sc);
    const yaw = s.yaw * DEG, ax = Math.cos(yaw) * s.w / 2, az = -Math.sin(yaw) * s.w / 2, ty = top - 0.5 * sc;
    pb.rod(W(s.px - ax, ty, s.pz - az), W(s.px + ax, ty, s.pz + az), 0.3 * sc, mi(COL.steelDark), 6);
  }
  for (const c of L.cables) {
    for (let i = 0; i + 1 < c.pts.length; i++) { const a = c.pts[i], b = c.pts[i + 1]; pb.rod(W(a[0], a[2], a[1]), W(b[0], b[2], b[1]), 0.03, m('#2a2c31', { ink: false, cap: 0 }), 4); }
    let acc = 0;
    for (let i = 0; i + 1 < c.pts.length; i++) { // static chairs every 45 m along the cable
      const a = c.pts[i], b = c.pts[i + 1], seg = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      acc += seg;
      if (acc < 45) continue;
      acc = 0;
      const x = b[0], y = b[2], z = b[1];
      pb.rod(W(x, y, z), W(x, y - 1.6, z), 0.02, m('#2a2c31'), 4);
      pb.box(x - 0.6, y - 2.0, -(z + 0.3), x + 0.6, y - 1.6, -(z - 0.3), mi(COL.red, { chip: 0.2 }));
    }
  }
}

/** The props named in the pack with a position only (V20): plain panels, a plain tent, a plain post. No logos, no third-party art. */
function plainProp(pb, p) {
  const y = snowAt(p.px, p.pz), r = (p.rot || 0) * DEG;
  const add = (g, hex, o) => { g.rotateY(-r); g.translate(p.px, 0, -p.pz); pb.add(g, mi(hex, o)); };
  if (p.kind === 'advert_net') { const g = new THREE.BoxGeometry(5, 2.2, 0.15); g.translate(0, y + 1.6, 0); add(g, COL.panel); pb.rod(W(p.px, y, p.pz), W(p.px, y + 0.6, p.pz), 0.05, m(COL.steelDark), 4); }
  else if (p.kind === 'marker_child' && /Tent/.test(p.name)) { const g = new THREE.ConeGeometry(2.6, 2.2, 4); g.rotateY(Math.PI / 4); g.translate(0, y + 1.9, 0); add(g, COL.tent); const b = new THREE.BoxGeometry(3.4, 1.0, 3.4); b.translate(0, y + 0.5, 0); add(b, '#C9C4B8'); }
  else if (/Logo/.test(p.name)) { const g = new THREE.BoxGeometry(3, 1.4, 0.2); g.translate(0, y + 2.2, 0); add(g, '#e9edf5'); }
  else { const g = new THREE.BoxGeometry(1.0, 1.0, 1.0); g.translate(0, y + 0.5, 0); add(g, COL.wood); }
  // amber cap: position only, the shape is a plain stand-in
  pb.rod(W(p.px, y + 3.4, p.pz), W(p.px, y + 3.7, p.pz), 0.12, m(COL.approx), 5);
}

/** A marker only (PLAN 7.7): a thin amber post with a flag where the pack names a shape it gives no size for. */
function markerPost(pb, k) {
  const y = snowAt(k.px, k.pz);
  if (k.kind === 'water') return; // the water is a huge scaled plane in the scene: no geometry in the data, no marker
  pb.rod(W(k.px, y, k.pz), W(k.px, y + 2.6, k.pz), 0.04, m(COL.approx), 5);
  pb.box(k.px, y + 2.2, -k.pz, k.px + 0.7, y + 2.6, -k.pz - 0.02, m(COL.approx, { cap: 0 }));
}

/** A scenery mesh (D10): a flag or a sign from its real visual mesh (no collider), the triangles in the map frame, flipped to the renderer's z. */
const FLAG_COL = { flag_glacier2: '#E8EEF7', flag_glacier3: '#7FB6E6', flag_540indy_blue: '#2F6DB5', sign_2x4: '#d9dde3', sign_large: '#d9dde3' };
function sceneryMesh(pb, o) {
  const t = o.tri, n = t.length / 9, pos = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) { // (x, y, z) -> (x, y, -z) reverses the winding: swap the 2nd and 3rd vertex
    const a = i * 9;
    pos.set([t[a], t[a + 1], -t[a + 2], t[a + 6], t[a + 7], -t[a + 8], t[a + 3], t[a + 4], -t[a + 5]], a);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.computeVertexNormals();
  pb.add(g, m(FLAG_COL[o.kind] || '#e9edf5', { sway: /^flag/.test(o.kind) ? 0.5 : 0 }));
}

/** The 110 painted stamp lines (V16, PLAN 4 A13): the polylines of the pack's decals, along their connections. */
function stamps(pb, s) {
  const hex = s.kind === 'takeoff_paint' ? COL.takeoff : s.kind === 'landing_lines' ? COL.landing : s.kind === 'finish_line' ? COL.finish : COL.shape;
  const w = s.kind === 'finish_line' ? 0.5 : 0.2;
  for (const [a, b] of s.conn || []) { const p = s.nodes[a], q = s.nodes[b]; if (p && q) stroke(pb, [p[0], p[1]], [q[0], q[1]], w, hex, false); }
}

/** Build the Glacier's props: { builders: { key: PropBuilder } }, one builder per 160 m of pz so a region out of view is culled whole. */
/** D20: the start row across the crest (layout/glacier/play.js START): a pole every 10 m along the row, alternating red and blue, with a white tape between them at 1.1 m, and a taller
 *  pair of poles with a red-and-white board (START) at the spawn. Props only: nothing solid, nothing on a feature. */
function startGate(pick, st) {
  const { pz, px0, px1 } = st.row, n = Math.max(1, Math.round((px1 - px0) / 10)), xs = [];
  for (let i = 0; i <= n; i++) xs.push(px0 + ((px1 - px0) * i) / n);
  const pb = pick(pz);
  xs.forEach((x, i) => {
    const y = snowAt(x, pz);
    pb.rod(W(x, y - 0.1, pz), W(x, y + 2.2, pz), 0.07, m(i % 2 ? COL.blue : COL.red, { chip: 0.15 }), 6);
    if (i) { const xa = xs[i - 1], ya = snowAt(xa, pz); pb.rod(W(xa, ya + 1.1, pz), W(x, y + 1.1, pz), 0.02, m(COL.white, { chip: 0 }), 4); }
  });
  const x = st.px, y = snowAt(x, pz), hw = 3;
  for (const sx of [-hw, hw]) pb.rod(W(x + sx, snowAt(x + sx, pz) - 0.1, pz), W(x + sx, y + 4.4, pz), 0.1, m('#4a3a2e', { chip: 0.3 }), 6);
  for (const [a, b, hex] of [[3.2, 4.4, COL.red], [3.65, 3.95, COL.white]]) {
    const g = new THREE.BufferGeometry(), c = [[x - hw, y + a], [x + hw, y + a], [x + hw, y + b], [x - hw, y + b]], pos = [];
    for (const q of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) pos.push(c[q][0] + (hex === COL.white ? 0.02 : 0), c[q][1], -pz);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    pb.add(g, m(hex, { chip: 0.1 }));
  }
}
export function buildGlacierProps() {
  const builders = {};
  const pick = (pz) => (builders[`glacier:${Math.floor(pz / 160)}`] ||= new PropBuilder());
  for (const k of KICKERS) kickerPaint(pick(k.c[1]), k);
  for (const e of COPING) copingPaint(pick(e.a[1]), e);
  for (const p of POLES) gatePole(pick(p.pz), p);
  for (const f of FENCES) fence(pick(f.posts[0][1]), f);
  if (PARAMS?.play) startGate(pick, START); // D20 (null on map 1 and with JJ_GLACIER_PLAY=0)
  for (const f of PARAMS?.play?.fences || []) playFence(pick, f); // the play layer's boundary (null on map 1 and with JJ_GLACIER_PLAY=0)
  if (LIFT) lift(pick(0), LIFT); // (the lift is one builder: its cable runs the whole mountain, so it is drawn while any of it is in range)
  for (const p of PROPS) plainProp(pick(p.pz), p);
  for (const k of MARKERS) markerPost(pick(k.pz), k);
  for (const o of SCENERY_MESHES) { let z = 0, n = 0; for (let i = 2; i < o.tri.length; i += 3) { z += o.tri[i]; n++; } sceneryMesh(pick(z / n), o); }
  for (const s of STAMP_LINES) if (s.nodes.length) stamps(pick(s.nodes[0][1]), s);
  for (const k of Object.keys(builders)) if (!builders[k].parts.length) delete builders[k];
  return { builders };
}
