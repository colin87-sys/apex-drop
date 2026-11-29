// PROTOTYPE (plan only, not wired into the game): a wingsuit membrane that is SKINNED to the shared toy
// rig, so its edges ride the arms, the torso and the legs instead of floating as a rigid shape.
//
// Arm wings: a Coons patch per side with four edges
//   top    v=0 : armpit -> elbow -> wrist        (leading edge, rides armL / elbowL)
//   bottom v=1 : hip -> knee -> ankle            (rides hipL / kneeL)
//   root   u=0 : armpit -> hip                   (side seam, rides torso / hips)
//   free   u=1 : wrist -> ankle                  (trailing edge, scalloped toward the body)
// Tail wing: one patch between the legs (left leg edge, right leg edge, crotch seam, free edge ankle->ankle).
//
// Skin weights use the same transfinite (Coons) blend as the positions: each edge carries 1-2 bones,
// the interior gets a blend of the four edges, top 4 influences kept, renormalised. Linear blend
// skinning of those weights reproduces the deformed edges exactly and interpolates the inside, so the
// sheet always spans arm-to-leg in any pose. Pure geometry: same code runs in Node and the browser.
import { TOY_BONES, toyBindWorld, toyBonePoint } from '../../../src/render/toy/rig.js';

const B = Object.fromEntries(TOY_BONES.map((b, i) => [b, i]));
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
// polyline through points, parameter t in 0..1 by arc length
function poly(pts) {
  const seg = [];
  let L = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])); seg.push(d); L += d; }
  return (t) => {
    let d = t * L;
    for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) return lerp3(pts[i], pts[i + 1], Math.min(1, d / seg[i])); d -= seg[i]; }
    return pts[pts.length - 1];
  };
}
// weight maps along an edge: list of [t, {bone: w}] stops, linear between stops
function wpoly(stops) {
  return (t) => {
    for (let i = 1; i < stops.length; i++) {
      if (t <= stops[i][0] || i === stops.length - 1) {
        const [t0, a] = stops[i - 1], [t1, b] = stops[i];
        const k = Math.max(0, Math.min(1, (t - t0) / (t1 - t0 || 1)));
        const out = {};
        for (const [n, w] of Object.entries(a)) out[n] = (out[n] || 0) + w * (1 - k);
        for (const [n, w] of Object.entries(b)) out[n] = (out[n] || 0) + w * k;
        return out;
      }
    }
    return stops[stops.length - 1][1];
  };
}
const wadd = (acc, w, s) => { for (const [n, v] of Object.entries(w)) acc[n] = (acc[n] || 0) + v * s; return acc; };

/** Coons patch on positions and weights. edges: top(u), bottom(u), left(v), right(v), each {p, w}. */
function coons(edges, nu, nv, scallop) {
  const { top, bottom, left, right } = edges;
  const P00 = top.p(0), P10 = top.p(1), P01 = bottom.p(0), P11 = bottom.p(1);
  const W00 = top.w(0), W10 = top.w(1), W01 = bottom.w(0), W11 = bottom.w(1);
  const verts = [], weights = [], uvs = [];
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const p = [0, 0, 0];
      const terms = [[top.p(u), 1 - v], [bottom.p(u), v], [left.p(v), 1 - u], [right.p(v), u], [P00, -(1 - u) * (1 - v)], [P10, -u * (1 - v)], [P01, -(1 - u) * v], [P11, -u * v]];
      for (const [q, s] of terms) { p[0] += q[0] * s; p[1] += q[1] * s; p[2] += q[2] * s; }
      if (scallop) { const s = scallop(u, v); p[0] += s[0]; p[1] += s[1]; p[2] += s[2]; }
      const w = {};
      wadd(w, top.w(u), 1 - v); wadd(w, bottom.w(u), v); wadd(w, left.w(v), 1 - u); wadd(w, right.w(v), u);
      wadd(w, W00, -(1 - u) * (1 - v)); wadd(w, W10, -u * (1 - v)); wadd(w, W01, -(1 - u) * v); wadd(w, W11, -u * v);
      verts.push(p); weights.push(w); uvs.push([u, v]);
    }
  }
  const idx = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  return { verts, weights, uvs, idx };
}

/**
 * Build the membrane in the toy BIND pose (root space). Returns flat arrays ready for a BufferGeometry:
 * { position, normal?, uv, skinIndex (TOY_BONES order), skinWeight, index, wingUV } — two-sided (front + back
 * copies with flipped winding), so it can share the body's single-sided palette material in one draw call.
 */
export function buildWingMembrane({ nu = 10, nv = 8, tailNu = 8, tailNv = 6, thickness = 0.012, scallopDepth = 0.08 } = {}) {
  const bind = toyBindWorld();
  const P = (bone, x = 0, y = 0, z = 0) => toyBonePoint(bind, bone, x, y, z);
  const patches = [];
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? -1 : 1;
    const arm = `arm${side}`, elbow = `elbow${side}`, hip = `hip${side}`, knee = `knee${side}`;
    const armpit = P('torso', sx * 0.17, 0.2, 0);
    const shoulder = P(arm, 0, -0.04, 0);
    const elbowP = P(elbow);
    const wrist = P(elbow, 0, -0.2, 0);
    const hipP = P(hip, sx * 0.02, -0.04, 0);
    const kneeP = P(knee);
    const ankle = P(knee, 0, -0.28, 0);
    const top = { p: poly([armpit, shoulder, elbowP, wrist]), w: wpoly([[0, { torso: 1 }], [0.2, { [arm]: 1 }], [0.55, { [arm]: 0.5, [elbow]: 0.5 }], [0.62, { [elbow]: 1 }], [1, { [elbow]: 1 }]]) };
    const bottom = { p: poly([P('hips', sx * 0.1, -0.02, 0), hipP, kneeP, ankle]), w: wpoly([[0, { hips: 1 }], [0.15, { [hip]: 1 }], [0.5, { [hip]: 0.5, [knee]: 0.5 }], [0.58, { [knee]: 1 }], [1, { [knee]: 1 }]]) };
    const left = { p: poly([armpit, P('torso', sx * 0.16, 0.0, 0), P('hips', sx * 0.1, -0.02, 0)]), w: wpoly([[0, { torso: 1 }], [0.7, { torso: 0.6, hips: 0.4 }], [1, { hips: 1 }]]) };
    const right = { p: poly([wrist, ankle]), w: wpoly([[0, { [elbow]: 1 }], [1, { [knee]: 1 }]]) };
    // free edge scallops toward the body (classic wingsuit trailing edge)
    const scallop = (u, v) => { const k = Math.sin(Math.PI * v) * Math.pow(u, 2.2) * scallopDepth; return [-sx * k * 0.55, k * 0.25, 0]; };
    patches.push(coons({ top, bottom, left, right }, nu, nv, scallop));
  }
  // tail wing between the legs
  {
    const crotchL = P('hipL', 0.04, -0.08, 0), crotchR = P('hipR', -0.04, -0.08, 0);
    const ankL = P('kneeL', 0, -0.28, 0), ankR = P('kneeR', 0, -0.28, 0);
    const top = { p: poly([crotchL, crotchR]), w: wpoly([[0, { hips: 0.5, hipL: 0.5 }], [0.5, { hips: 1 }], [1, { hips: 0.5, hipR: 0.5 }]]) };
    const bottom = { p: poly([ankL, ankR]), w: wpoly([[0, { kneeL: 1 }], [1, { kneeR: 1 }]]) };
    const left = { p: poly([crotchL, P('kneeL'), ankL]), w: wpoly([[0, { hips: 0.5, hipL: 0.5 }], [0.5, { hipL: 0.4, kneeL: 0.6 }], [1, { kneeL: 1 }]]) };
    const right = { p: poly([crotchR, P('kneeR'), ankR]), w: wpoly([[0, { hips: 0.5, hipR: 0.5 }], [0.5, { hipR: 0.4, kneeR: 0.6 }], [1, { kneeR: 1 }]]) };
    const scallop = (u, v) => [0, Math.sin(Math.PI * u) * Math.pow(v, 2) * 0.12, 0];
    patches.push(coons({ top, bottom, left, right }, tailNu, tailNv, scallop));
  }
  // flatten, two-sided
  const position = [], skinIndex = [], skinWeight = [], uv = [], index = [];
  let base = 0;
  for (const side of [1, -1]) {
    for (const pt of patches) {
      for (let i = 0; i < pt.verts.length; i++) {
        const p = pt.verts[i];
        position.push(p[0], p[1], p[2] + side * thickness * 0.5);
        const ws = Object.entries(pt.weights[i]).filter(([, w]) => w > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4);
        const sum = ws.reduce((s, [, w]) => s + Math.max(0, w), 0) || 1;
        for (let k = 0; k < 4; k++) {
          skinIndex.push(ws[k] ? B[ws[k][0]] : 0);
          skinWeight.push(ws[k] ? Math.max(0, ws[k][1]) / sum : 0);
        }
        uv.push(pt.uvs[i][0], pt.uvs[i][1]);
      }
      for (let i = 0; i < pt.idx.length; i += 3) {
        const a = pt.idx[i] + base, b = pt.idx[i + 1] + base, c = pt.idx[i + 2] + base;
        if (side > 0) index.push(a, b, c); else index.push(a, c, b);
      }
      base += pt.verts.length;
    }
  }
  return { position, skinIndex, skinWeight, uv, index, tris: index.length / 3, verts: position.length / 3 };
}
