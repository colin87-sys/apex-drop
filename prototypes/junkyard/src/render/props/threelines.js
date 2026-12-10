// THREE LINES' own dressing, in the code-made flat colours of the other real maps (PropBuilder): the roof bodies (stairs, decks, platforms) and the drawn-only
// meshes (rail bodies, molders) of the built records, each the pack's real mesh through its matrix. Ride meshes (take-offs, pads) are drawn by the snow tiles;
// rails by the shared rail props. One merged mesh per 160 m x 160 m cell, culled whole (the lookScene rule for every real map).
// Streamed (render/propStream.js, docs-plan/MAP_SPLIT_STREAMING.md 3.2): each cell is a recipe, the steps that add its parts to a PropBuilder; its meshes
// are built from it near the rider and dropped far from it. The big triangle sets and the dressing instances are added by deferred steps, so nothing
// is expanded until its cell is wanted.
import * as THREE from 'three';
import { PropBuilder, lin } from './builder.js';
import { ROOFS } from '../../park/layout.js';
import { VISUALS, GUIDANCE, LINES, BUILT } from '../../park/layout/threelines/index.js';
import { snowAt } from '../../park/terrain.js';
import { dressData, DRESS_META } from '../../park/layout/threelines/data/dress.js';
import { PEAK_STAMPS } from '../../park/layout/threelines/data/peakStamps.js';
import { toMap } from '../../park/layout/threelines/build.js';
import { stroke } from './paint.js';
import { getTrailRuntime } from '../../park/layout/threelines/trail.js';
import { trailOn } from '../../park/trail/params.js';
import { drawTrail, drawMarkers } from './trail.js';
import { LOOK } from '../look.js';
import { WIRES } from '../../park/targets/index.js';
import { classOfPart, classValue } from '../peak/propsShading.js';

const COL = { roof: '#8C93A3', visual: '#6a6f7a' };
const m = (hex, o = {}) => ({ colour: lin(hex), rust: 0, chip: 0.12, cap: 0, ink: false, ...o });
const CELL = 160;
const m2 = (hex) => ({ colour: lin(hex), rust: 0, chip: 0.05, cap: 0, ink: false });
function geo(tri) {
  const n = tri.length, pos = new Float32Array(n);
  // the built surfaces' triangles are wound for the collision frame: with z flipped they face inward (Peak Park's rocks: 0 of 918 outward), so the
  // ink shell drew over them (navy rocks and stairs). Each triangle's second and third corners are swapped back
  for (let i = 0; i < n; i += 9) for (let j = 0; j < 9; j += 3) { const s = j === 3 ? 6 : j === 6 ? 3 : 0; pos[i + j] = tri[i + s]; pos[i + j + 1] = tri[i + s + 1]; pos[i + j + 2] = -tri[i + s + 2]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

/** A cell's recipe: PropBuilder's add, rod and box recorded as steps (their small arguments made now), and `defer(fn)` for a step that makes its own. */
class Recipe {
  constructor(x0, z0, size) { this.x0 = x0; this.z0 = z0; this.size = size; this.ops = []; }
  add(...a) { this.ops.push((pb) => pb.add(...a)); return this; }
  rod(...a) { this.ops.push((pb) => pb.rod(...a)); return this; }
  box(...a) { this.ops.push((pb) => pb.box(...a)); return this; }
  defer(fn) { this.ops.push(fn); return this; }
  get parts() { return this.ops; }
}
/** A triangle set's step size: a big set (Peak Park's houses, 85,000 triangles) is added in steps of this many, so a step stays short. Each triangle's
 *  normal is its own face's (non-indexed), so the steps make the same vertices as one add. */
const STEP_TRIS = 6000;

/** PEAK PARK AAA: a VISUALS part cut into [tri, hex, class, cap] by tables/props.js PROPS (classByName, then the class's rule). Pure: exported for
 *  tests/peakProps.test.mjs. Shader classes: rock (the rock texture), wood, roof, metal, painted (propsShading.js CLASS_IDS). */
export function classify(P, v, name) {
  const kind = classOfPart(P, v.id, name), A = P.albedo, capOf = (k) => P.cap?.[k] ?? 0.3, tri = v.tri, n = tri.length / 9;
  const one = (hex, cls) => [[tri, hex, cls, capOf(kind)]];
  if (kind === 'wood') return one(A.wood, 'wood');
  if (kind === 'rock' || kind === 'stone') return one(kind === 'rock' ? '#5A6078' : A.stone, 'rock');
  if (kind === 'pillar') return one(A.pillar, 'painted');
  if (kind === 'painted') return one(A.painted, 'painted');
  if (kind === 'generic' || kind === 'metal' || !['house', 'flagged'].includes(kind)) return one(A.metal, 'metal');
  // per triangle: a bucket per (class, colour)
  const buckets = new Map(), put = (key, hex, cls, i) => { let b = buckets.get(key); if (!b) buckets.set(key, b = { hex, cls, idx: [] }); b.idx.push(i); };
  if (kind === 'flagged') {
    if (n >= P.flagPart) return one(A.wood, 'wood');
    // the string's long axis; a flag's colour by its place along it (about 0.45 m a flag)
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < tri.length; i += 3) { x0 = Math.min(x0, tri[i]); x1 = Math.max(x1, tri[i]); z0 = Math.min(z0, tri[i + 2]); z1 = Math.max(z1, tri[i + 2]); }
    const ax = x1 - x0 >= z1 - z0 ? 0 : 2;
    for (let t = 0; t < n; t++) { const i = t * 9, c = (tri[i + ax] + tri[i + 3 + ax] + tri[i + 6 + ax]) / 3, k = ((Math.floor(c / 0.45) % 5) + 5) % 5; put(`f${k}`, P.flags[k], 'painted', t); }
  } else { // house: roof / wood / stone plinth by height in the part and the face's tilt
    let y0 = Infinity, y1 = -Infinity;
    for (let i = 1; i < tri.length; i += 3) { y0 = Math.min(y0, tri[i]); y1 = Math.max(y1, tri[i]); }
    const H = Math.max(1e-3, y1 - y0), Hc = P.house;
    for (let t = 0; t < n; t++) {
      const i = t * 9, ax = tri[i + 3] - tri[i], ay = tri[i + 4] - tri[i + 1], az = tri[i + 5] - tri[i + 2], bx = tri[i + 6] - tri[i], by = tri[i + 7] - tri[i + 1], bz = tri[i + 8] - tri[i + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, ny1 = Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1);
      const h = ((tri[i + 1] + tri[i + 4] + tri[i + 7]) / 3 - y0) / H;
      if (h < Hc.plinthTo) put('s', A.stone, 'rock', t); else if (h > Hc.roofFrom && ny1 > Hc.roofNy) put('r', A.roof, 'roof', t); else put('w', A.wood, 'wood', t);
    }
  }
  return [...buckets.values()].map((b) => {
    const t = new Float32Array(b.idx.length * 9);
    b.idx.forEach((k, j) => t.set(tri.subarray(k * 9, k * 9 + 9), j * 9));
    return [t, b.hex, b.cls, capOf(kind)];
  });
}

export function buildThreeLinesProps() {
  const recipes = new Map(), builders = {}; // (builders: eager, unstreamed meshes; the trail's one mesh per line)
  const pick = (x, z) => { const i = Math.floor(x / CELL), j = Math.floor(z / CELL), k = `tl:${i}:${j}`; let r = recipes.get(k); if (!r) recipes.set(k, r = new Recipe(i * CELL, j * CELL, CELL)); return r; };
  const draw = (tri, hex, o = {}) => {
    const by = new Map();
    for (let i = 0; i + 8 < tri.length; i += 9) {
      const cx = (tri[i] + tri[i + 3] + tri[i + 6]) / 3, cz = (tri[i + 2] + tri[i + 5] + tri[i + 8]) / 3, k = `${Math.floor(cx / CELL)}:${Math.floor(cz / CELL)}`;
      let a = by.get(k); if (!a) by.set(k, a = { x: cx, z: cz, t: [] });
      a.t.push(i);
    }
    for (const a of by.values()) {
      const t = new Float32Array(a.t.length * 9); // (float32: as drawn; geo() rounds to it the same)
      a.t.forEach((i, n) => t.set(tri.subarray ? tri.subarray(i, i + 9) : tri.slice(i, i + 9), n * 9));
      const r = pick(a.x, a.z);
      for (let s0 = 0; s0 < t.length; s0 += STEP_TRIS * 9) { const sub = t.subarray(s0, Math.min(t.length, s0 + STEP_TRIS * 9)); r.defer((pb) => pb.add(geo(sub), m(hex, o))); }
    }
  };
  for (const r of ROOFS) if (r.tri && !r.scenery) draw(r.tri, COL.roof, { cap: 0.4, ink: true });
  // PEAK PARK AAA (LOOK.aaa.props, PLAN_REV2 R2.4.2): each part in its material class's colour, the class in the junk `rust` slot (class / 8), no ink;
  // off (every other map, ?look=old, ?aaa=-props) the one grey as before, byte for byte
  const AP = LOOK?.aaa?.props || null;
  if (AP) {
    const names = new Map((BUILT.MANIFEST || []).map((x) => [x.id, x.name || '']));
    for (const v of VISUALS) for (const [tri, hex, cls, cap] of classify(AP, v, names.get(v.rec) || '')) draw(tri, hex, { cap, ink: false, rust: classValue(cls) });
  } else for (const v of VISUALS) draw(v.tri, COL.visual, { cap: 0.3, ink: true });
  // Peak Park's painted stamps (tools/threelines/peak_stamps.py): the take-off paint on every Jump Takeoff, the landing lines and the shape stamps, along their
  // connections as on the Glacier (render/props/glacier.js stamps(); the same colours: Shredders' paint colour is not in the pack)
  const STAMP_COL = { takeoff: '#E0359E', landing: '#3E7BE0', shape: '#E8EEF7', park: '#E0359E' };
  for (const st of LINES.peak ? PEAK_STAMPS : []) { // (MAPLE & PETROV has no Peak Park)
    const pts = st.nodes.map((q) => { const m3 = toMap(q[0], q[1], q[2]); return [m3[0], m3[2]]; });
    for (const [a, b] of st.conn) stroke(pick(pts[a][0], pts[a][1]), pts[a], pts[b], 0.2, STAMP_COL[st.kind], false);
  }
  // the route guidance (layout/threelines/guide.js): the piste markers, the arches' and the sign's frames (the faces are textured, buildGuideFaces)
  const G = GUIDANCE, V = (x, y, z) => new THREE.Vector3(x, y, -z), steel = m('#3b4150', { cap: 0, ink: true });
  for (const f of trailOn() ? [] : G.ROUTE_FLAGS) { // (the trail's gates replace the old 30 m flags)
    const y = snowAt(f.px, f.pz), pb = pick(f.px, f.pz);
    pb.rod(V(f.px, y - 0.3, f.pz), V(f.px, y + 2.3, f.pz), 0.045, m(f.hex, { ink: false }), 5);
    pb.rod(V(f.px, y + 1.6, f.pz), V(f.px, y + 2.3, f.pz), 0.06, m('#1b1f3b', { ink: false }), 5);
    const g = new THREE.BufferGeometry().setFromPoints([V(0, 2.25, 0), V(0.9, 2.0, 0), V(0, 1.7, 0)]);
    g.translate(f.px, y, -f.pz); g.computeVertexNormals();
    pb.add(g, m(f.hex, { ink: false, sway: 0.7 }));
    const g2 = g.clone(); g2.index = null; const a = g2.getAttribute('position'); [a.array[3], a.array[6]] = [a.array[6], a.array[3]]; [a.array[4], a.array[7]] = [a.array[7], a.array[4]]; [a.array[5], a.array[8]] = [a.array[8], a.array[5]]; g2.computeVertexNormals();
    pb.add(g2, m(f.hex, { ink: false, sway: 0.7 }));
  }
  // the target layer's own prayer-flag strings (src/park/targets/peakpark.js WIRES `own`: a WIRE TAP when touched): two poles, the cord, and a flag
  // every 0.55 m in the five prayer colours, hanging under the cord, both faces
  const FLAG_COLS = ['#2F5FB3', '#E6E6F0', '#B8323A', '#3D8C5A', '#E0B43A'];
  for (const w of WIRES) {
    if (!w.own) continue;
    const P = w.pts, pb = pick(P[0][0], P[0][2]), pole = m('#6b4a2e', { cap: 0, ink: false }), cord = m('#d8d2c4', { cap: 0, ink: false });
    for (const [x, y, z] of [P[0], P[P.length - 1]]) pb.rod(V(x, snowAt(x, z) - 0.3, z), V(x, y + 0.35, z), 0.08, pole, 6);
    let k = 0;
    for (let i = 0; i + 1 < P.length; i++) {
      const [ax, ay, az] = P[i], [bx, by, bz] = P[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.55));
      pb.rod(V(ax, ay, az), V(bx, by, bz), 0.02, cord, 4);
      for (let j = 0; j < n; j++, k++) {
        const q = (t) => [ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t], p0 = q((j + 0.1) / n), p1 = q((j + 0.9) / n);
        const A = V(p0[0], p0[1], p0[2]), B = V(p1[0], p1[1], p1[2]), C = V(p1[0], p1[1] - 0.42, p1[2]), D = V(p0[0], p0[1] - 0.42, p0[2]);
        const g = new THREE.BufferGeometry().setFromPoints([A, B, C, A, C, D, A, C, B, A, D, C]);
        g.computeVertexNormals();
        pb.add(g, m(FLAG_COLS[k % 5], { ink: false, sway: 0.5 }));
      }
    }
  }
  // the trail (src/park/trail, ?trail=0 hides it): drawn only, merged into these same cell builders
  // (streamed: one recipe per line that spans the whole map, so it is always near the rider and stays one mesh per line, as before streaming)
  if (trailOn()) {
    const tp = (line) => { const k = `trail:${line}`; let r = recipes.get(k); if (!r) recipes.set(k, r = new Recipe(-1e5, -1e5, 2e5)); return r; };
    const tr = getTrailRuntime(); drawTrail(tp, tr); drawMarkers(tp, tr);
  }
  const frame = (c, heading, half, y0, y1, hex) => {
    const rx = Math.cos(heading), rz = -Math.sin(heading), y = snowAt(c[0], c[1]), pb = pick(c[0], c[1]);
    for (const s of [-1, 1]) {
      const px = c[0] + rx * half * s, pz = c[1] + rz * half * s, gy = snowAt(px, pz);
      pb.rod(V(px, gy - 0.5, pz), V(px, y + y1 + 0.3, pz), 0.12, steel, 8);
      pb.rod(V(px, gy - 0.05, pz), V(px, gy + 0.9, pz), 0.16, m(hex, { cap: 0 }), 8);
    }
    pb.rod(V(c[0] - rx * half, y + y1 + 0.15, c[1] - rz * half), V(c[0] + rx * half, y + y1 + 0.15, c[1] + rz * half), 0.08, steel, 6);
  };
  if (G.HUB_SIGN) { const S = G.HUB_SIGN; frame(S.c, S.heading, ((S.slots || S.panels.length) * S.w) / 2 + 0.3, S.y0, S.y1, '#1b1f3b'); } // (slots: a cut map's sign keeps Three Lines' width)
  for (const a of G.EXIT_ARCHES) frame(a.c, a.heading, a.span / 2, 3.6, 5.0, a.hex);
  for (const a of G.FINISH_ARCHES || []) frame(a.c, a.heading, a.span / 2, 4.2, 6.0, a.hex);
  // the real scene dressing (data/dress.js: trees, fences, buildings, lift, flags from the game's scenes), one mesh per instance in its material's colour
  const D = dressData(), hex = (c) => '#' + c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  // guide.js's maples: the dressing's tree templates (bark and leaves) at each spot, turned and scaled (a Unity-frame 3x4, as the dressing's own)
  // guide.js's maples: a low-poly maple (a trunk and three crown clumps, about 70 triangles) in the bark and leaf colours of the game's own Maple_17m
  // of that colour (the dressing's templates); the real trees beside the line keep their real meshes
  // crowns as the screenshots show them: wide, round and full (five clumps on a short trunk), the top clumps lit a shade lighter than the lower ones
  const clump = new THREE.IcosahedronGeometry(1, 1);
  const lighter = (h, k) => { const c = new THREE.Color(h); c.lerp(new THREE.Color('#FFF2C0'), k); return '#' + c.getHexString(); };
  for (const t of G.MAPLES) {
    const T = DRESS_META.templates[t.kind]; if (!T) continue;
    const bark = hex(D.palette[T.parts[0][1]]), leaf = hex(D.palette[T.parts[T.parts.length - 1][1]]);
    const H = 15 * t.scale, y = snowAt(t.px, t.pz), pb = pick(t.px, t.pz);
    pb.rod(V(t.px, y - 0.3, t.pz), V(t.px, y + H * 0.5, t.pz), 0.16 * t.scale + 0.1, m2(bark), 5, 0.08);
    for (const [ox, oy, oz, r, lit] of [[0, 0.68, 0, 0.27, 0.18], [0.2, 0.52, 0.08, 0.22, 0], [-0.17, 0.55, -0.12, 0.22, 0], [0.04, 0.5, -0.22, 0.2, 0], [-0.06, 0.48, 0.2, 0.2, 0.08]]) {
      const a = t.rot, X = t.px + (ox * Math.cos(a) - oz * Math.sin(a)) * H, Z = t.pz + (ox * Math.sin(a) + oz * Math.cos(a)) * H;
      const g = clump.clone(); g.scale(r * H, r * H * 0.85, r * H); g.rotateY(a); g.translate(X, y + oy * H, -Z);
      pb.add(g, m2(lit ? lighter(leaf, lit) : leaf));
    }
  }
  for (const it of D.inst) {
    const { v, f } = D.meshes[it.mesh], m = it.m, n = f.length;
    let cx = 0, cz = 0;
    for (let i = 0; i < n; i++) { const j = f[i] * 3, x = v[j], y = v[j + 1], z = v[j + 2]; cx += m[0] * x + m[1] * y + m[2] * z + m[3]; cz += m[8] * x + m[9] * y + m[10] * z + m[11]; }
    // (Unity's clockwise front faces come out counter-clockwise with z flipped, as three.js wants: no re-winding)
    const col = hex(it.colour);
    pick(cx / n, cz / n).defer((pb) => {
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const j = f[i] * 3, x = v[j], y = v[j + 1], z = v[j + 2];
        pos[i * 3] = m[0] * x + m[1] * y + m[2] * z + m[3]; pos[i * 3 + 1] = m[4] * x + m[5] * y + m[6] * z + m[7]; pos[i * 3 + 2] = -(m[8] * x + m[9] * y + m[10] * z + m[11]);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals();
      pb.add(g, m2(col));
    });
  }
  for (const [k, r] of recipes) if (!r.ops.length) recipes.delete(k);
  for (const k of Object.keys(builders)) if (!builders[k].parts.length) delete builders[k];
  return { builders, recipes, extras: buildGuideFaces() };
}

// ---- the sign faces: a canvas per panel (the line's colour, its name, its kind and an arrow on the line's bearing), drawn both sides ----
function face(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function arrow(ctx, cx, cy, s, ang, ink) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.fillStyle = ink;
  ctx.beginPath(); ctx.moveTo(-0.16 * s, 0.5 * s); ctx.lineTo(0.16 * s, 0.5 * s); ctx.lineTo(0.16 * s, -0.05 * s); ctx.lineTo(0.42 * s, -0.05 * s); ctx.lineTo(0, -0.55 * s); ctx.lineTo(-0.42 * s, -0.05 * s); ctx.lineTo(-0.16 * s, -0.05 * s); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function fitText(ctx, text, x, y, maxW, size, weight = 900) {
  let sz = size; ctx.font = `${weight} ${sz}px "JJ Spray", Impact, system-ui, sans-serif`;
  const w = ctx.measureText(text).width; if (w > maxW) { sz *= maxW / w; ctx.font = `${weight} ${sz}px "JJ Spray", Impact, system-ui, sans-serif`; }
  ctx.fillText(text, x, y);
}
function buildGuideFaces() {
  const G = GUIDANCE, out = [], ink = '#1b1f3b';
  const plane = (tex, w, h, c, y, heading, along = 0) => {
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false, fog: true });
    const g = new THREE.PlaneGeometry(w, h), mesh = new THREE.Mesh(g, mat);
    const rx = Math.cos(heading), rz = -Math.sin(heading);
    mesh.position.set(c[0] + rx * along, y, -(c[1] + rz * along));
    mesh.rotation.y = -heading; // (the plane's front, +z, faces the rider coming along the heading; its +x is the rider's right)
    mesh.name = 'tl:guide-face'; mesh.userData.far = true;
    out.push(mesh);
  };
  if (G.HUB_SIGN) {
    const S = G.HUB_SIGN, n = S.panels.length, y = snowAt(S.c[0], S.c[1]);
    S.panels.forEach((p, i) => {
      const tex = face(512, 320, (ctx, w, h) => {
        ctx.fillStyle = p.hex; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = ink; ctx.lineWidth = 14; ctx.strokeRect(7, 7, w - 14, h - 14);
        ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        fitText(ctx, p.name, w / 2, h * 0.24, w * 0.86, 96);
        fitText(ctx, p.kind, w / 2, h * 0.47, w * 0.7, 48, 700);
        arrow(ctx, w / 2, h * 0.76, 110, p.arrow, ink);
      });
      plane(tex, S.w - 0.1, (S.w - 0.1) * 320 / 512, S.c, y + (S.y0 + S.y1) / 2, S.heading, (i - (n - 1) / 2) * S.w);
    });
  }
  for (const a of G.EXIT_ARCHES) {
    const tex = face(1024, 160, (ctx, w, h) => {
      ctx.fillStyle = a.hex; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = ink; ctx.fillRect(0, 0, w, 12); ctx.fillRect(0, h - 12, w, 12);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      fitText(ctx, `${a.name}  \u00b7  ${a.kind}`, w / 2, h / 2 + 4, w * 0.9, 104);
    });
    plane(tex, a.span - 0.4, (a.span - 0.4) * 160 / 1024 * 1.3, a.c, snowAt(a.c[0], a.c[1]) + 4.3, a.heading);
  }
  for (const a of G.FINISH_ARCHES || []) {
    const tex = face(1024, 200, (ctx, w, h) => {
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) { ctx.fillStyle = (i % 2) ? '#FFFFFF' : ink; ctx.fillRect(i * w / 16, 0, w / 16, 22); ctx.fillRect(((i + 1) % 16) * w / 16, h - 22, w / 16, 22); }
      ctx.fillStyle = a.hex; ctx.fillRect(0, 22, w, h - 44);
      ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      fitText(ctx, `FINISH  \u00b7  ${a.name}`, w / 2, h / 2 + 4, w * 0.9, 110);
    });
    plane(tex, a.span - 0.4, (a.span - 0.4) * 200 / 1024 * 1.2, a.c, snowAt(a.c[0], a.c[1]) + 5.0, a.heading);
  }
  return out;
}
