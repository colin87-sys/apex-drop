// APEX DROP — wingsuit membrane for toy riders (rider animation plan, section 9).
//
// The fabric is SKINNED to the shared toy rig (skeleton v2), so its edges ride the arms, the torso and the
// legs in any pose instead of floating as a rigid shape:
//
//   arm wing, per side, a Coons patch with four edges
//     top    v=0 : armpit -> shoulder -> elbow -> wrist   (leading edge: chest, armX, elbowX, handX)
//     bottom v=1 : seat -> hip -> knee -> ankle           (leg edge: hips, hipX, kneeX, footX)
//     root   u=0 : armpit -> waist -> seat                (side seam: chest, torso, hips)
//     free   u=1 : wrist -> ankle                         (trailing edge, scalloped toward the body)
//   tail wing: one patch between the legs, crotch to both ankles, scalloped free edge.
//
// Skin weights use the same transfinite (Coons) blend as the positions: each edge carries one or two bones,
// the inside blends the four edges, top 4 influences kept and renormalised. Linear blend skinning of those
// weights moves the edges exactly with the limbs and interpolates the inside, so the sheet always spans
// arm to leg: it opens when the arms spread and folds when they come down.
//
// Colours: each character's own top piece (primary body, secondary leading edge, trim piping), plan
// decision C4. Billow and trailing-edge flutter run in the vertex shader (no CPU cost).
import * as THREE from 'three';
import { TOY_BONES, toyBindWorld, toyBonePoint } from './rig.js';

const B = Object.fromEntries(TOY_BONES.map((b, i) => [b, i]));
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Polyline through points; t in 0..1 by arc length. */
function poly(pts) {
  const seg = [];
  let L = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
    seg.push(d);
    L += d;
  }
  return (t) => {
    let d = t * L;
    for (let i = 0; i < seg.length; i++) {
      if (d <= seg[i] || i === seg.length - 1) return lerp3(pts[i], pts[i + 1], Math.min(1, d / (seg[i] || 1)));
      d -= seg[i];
    }
    return pts[pts.length - 1];
  };
}

/** Weight map along an edge: [t, {bone: w}] stops, linear between stops. */
function wpoly(stops) {
  return (t) => {
    for (let i = 1; i < stops.length; i++) {
      if (t <= stops[i][0] || i === stops.length - 1) {
        const [t0, a] = stops[i - 1];
        const [t1, b] = stops[i];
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
const wadd = (acc, w, s) => {
  for (const [n, v] of Object.entries(w)) acc[n] = (acc[n] || 0) + v * s;
  return acc;
};

/** Coons patch on positions and weights. edges: top(u), bottom(u), left(v), right(v), each { p, w }. */
function coons(edges, nu, nv, scallop, kind) {
  const { top, bottom, left, right } = edges;
  const P00 = top.p(0), P10 = top.p(1), P01 = bottom.p(0), P11 = bottom.p(1);
  const W00 = top.w(0), W10 = top.w(1), W01 = bottom.w(0), W11 = bottom.w(1);
  const verts = [], weights = [], uvs = [];
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const p = [0, 0, 0];
      const terms = [
        [top.p(u), 1 - v], [bottom.p(u), v], [left.p(v), 1 - u], [right.p(v), u],
        [P00, -(1 - u) * (1 - v)], [P10, -u * (1 - v)], [P01, -(1 - u) * v], [P11, -u * v],
      ];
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
  return { verts, weights, uvs, idx, kind };
}

/** Landmarks the membrane edges follow, in the bind pose (also used by the edge test). */
export function membraneLandmarks(bind = toyBindWorld()) {
  const P = (bone, x = 0, y = 0, z = 0) => toyBonePoint(bind, bone, x, y, z);
  const out = {};
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? -1 : 1;
    out[side] = {
      armpit: P('chest', sx * 0.17, 0.0, 0),
      shoulder: P(`arm${side}`, 0, -0.04, 0),
      elbow: P(`elbow${side}`),
      wrist: P(`hand${side}`, 0, -0.06, 0), // the glove, so the wingtip reaches the hand
      seat: P('hips', sx * 0.1, -0.02, 0),
      hip: P(`hip${side}`, sx * 0.02, -0.04, 0),
      knee: P(`knee${side}`),
      ankle: P(`foot${side}`),
      waist: P('torso', sx * 0.16, 0.0, 0),
    };
  }
  out.crotchL = P('hipL', 0.04, -0.08, 0);
  out.crotchR = P('hipR', -0.04, -0.08, 0);
  return out;
}

/**
 * Build the membrane in the toy BIND pose (rider body space). Returns flat arrays for a BufferGeometry:
 * { position, uv, skinIndex (TOY_BONES order), skinWeight, index, side, edge } — two-sided (front and back
 * copies with flipped winding) so it works with a single-sided material and casts a clean shadow.
 * `edge` per vertex: 0 inside, 1 leading edge (arm), 2 leg edge, 3 side seam, 4 free trailing edge.
 */
export function buildWingMembrane({ nu = 12, nv = 9, tailNu = 8, tailNv = 6, thickness = 0.012, scallopDepth = 0.08 } = {}) {
  const L = membraneLandmarks();
  const patches = [];
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? -1 : 1;
    const m = L[side];
    const arm = `arm${side}`, elbow = `elbow${side}`, hand = `hand${side}`, hip = `hip${side}`, knee = `knee${side}`, foot = `foot${side}`;
    const top = {
      p: poly([m.armpit, m.shoulder, m.elbow, m.wrist]),
      w: wpoly([[0, { chest: 1 }], [0.2, { [arm]: 1 }], [0.55, { [arm]: 0.5, [elbow]: 0.5 }], [0.62, { [elbow]: 1 }], [0.97, { [elbow]: 0.3, [hand]: 0.7 }], [1, { [hand]: 1 }]]),
    };
    const bottom = {
      p: poly([m.seat, m.hip, m.knee, m.ankle]),
      w: wpoly([[0, { hips: 1 }], [0.15, { [hip]: 1 }], [0.5, { [hip]: 0.5, [knee]: 0.5 }], [0.58, { [knee]: 1 }], [0.97, { [knee]: 0.3, [foot]: 0.7 }], [1, { [foot]: 1 }]]),
    };
    const left = { p: poly([m.armpit, m.waist, m.seat]), w: wpoly([[0, { chest: 1 }], [0.45, { torso: 1 }], [1, { hips: 1 }]]) };
    const right = { p: poly([m.wrist, m.ankle]), w: wpoly([[0, { [hand]: 1 }], [1, { [foot]: 1 }]]) };
    // free edge scallops toward the body (classic wingsuit trailing edge)
    const scallop = (u, v) => {
      const k = Math.sin(Math.PI * v) * Math.pow(u, 2.2) * scallopDepth;
      return [-sx * k * 0.55, k * 0.25, 0];
    };
    patches.push(coons({ top, bottom, left, right }, nu, nv, scallop, 'arm'));
  }
  {
    const ankL = L.L.ankle, ankR = L.R.ankle;
    const top = { p: poly([L.crotchL, L.crotchR]), w: wpoly([[0, { hips: 0.5, hipL: 0.5 }], [0.5, { hips: 1 }], [1, { hips: 0.5, hipR: 0.5 }]]) };
    const bottom = { p: poly([ankL, ankR]), w: wpoly([[0, { footL: 1 }], [1, { footR: 1 }]]) };
    const left = { p: poly([L.crotchL, L.L.knee, ankL]), w: wpoly([[0, { hips: 0.5, hipL: 0.5 }], [0.5, { hipL: 0.4, kneeL: 0.6 }], [0.97, { kneeL: 0.3, footL: 0.7 }], [1, { footL: 1 }]]) };
    const right = { p: poly([L.crotchR, L.R.knee, ankR]), w: wpoly([[0, { hips: 0.5, hipR: 0.5 }], [0.5, { hipR: 0.4, kneeR: 0.6 }], [0.97, { kneeR: 0.3, footR: 0.7 }], [1, { footR: 1 }]]) };
    const scallop = (u, v) => [0, Math.sin(Math.PI * u) * Math.pow(v, 2) * 0.12, 0];
    patches.push(coons({ top, bottom, left, right }, tailNu, tailNv, scallop, 'tail'));
  }
  const position = [], skinIndex = [], skinWeight = [], uv = [], index = [], sideAttr = [], edge = [];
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
        const [u, v] = pt.uvs[i];
        // the tail patch uses the upper half of the texture's v range so its panels read differently
        uv.push(u, pt.kind === 'tail' ? 1 - v * 0.5 : v);
        sideAttr.push(side);
        const e = pt.kind === 'arm'
          ? (v < 1e-6 ? 1 : v > 1 - 1e-6 ? 2 : u < 1e-6 ? 3 : u > 1 - 1e-6 ? 4 : 0)
          : (u < 1e-6 || u > 1 - 1e-6 ? 2 : v < 1e-6 ? 3 : v > 1 - 1e-6 ? 4 : 0);
        edge.push(e);
      }
      for (let i = 0; i < pt.idx.length; i += 3) {
        const a = pt.idx[i] + base, b = pt.idx[i + 1] + base, c = pt.idx[i + 2] + base;
        if (side > 0) index.push(a, b, c); else index.push(a, c, b);
      }
      base += pt.verts.length;
    }
  }
  return { position, skinIndex, skinWeight, uv, index, side: sideAttr, edge, tris: index.length / 3, verts: position.length / 3 };
}

let _geo = null;
/** Shared BufferGeometry (bind pose), built once. */
export function getWingMembraneGeometry() {
  if (_geo) return _geo;
  const g = buildWingMembrane();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(g.position, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(g.skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(g.skinWeight, 4));
  geo.setAttribute('wingSide', new THREE.Float32BufferAttribute(g.side, 1));
  geo.setIndex(g.index);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  _geo = geo;
  return geo;
}

/** Panel texture from the character's top colours: body panels, a leading-edge band, chevrons, piping. */
function makeMembraneTexture(c) {
  const W = 64, H = 64;
  const cv = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (!cv) return null;
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const body = c.primary || '#4f6be0';
  const lead = c.secondary || '#f1e9dc';
  const accent = c.tertiary || c.detail1 || lead;
  const pipe = c.trim || c.dark || '#1c1f27';
  // u -> x (body seam .. wingtip / trailing edge), v -> y (arm edge at the top .. leg edge at the bottom)
  g.fillStyle = body; g.fillRect(0, 0, W, H);
  g.fillStyle = lead; g.fillRect(0, 0, W, 14); // leading edge band under the arm
  g.fillStyle = accent; // two chevrons fanning toward the trailing edge
  for (const x0 of [22, 40]) {
    g.beginPath(); g.moveTo(x0, 14); g.lineTo(x0 + 9, 39); g.lineTo(x0, 64); g.lineTo(x0 - 6, 64); g.lineTo(x0 + 3, 39); g.lineTo(x0 - 6, 14); g.closePath(); g.fill();
  }
  g.fillStyle = pipe; g.fillRect(0, 13, W, 2); g.fillRect(W - 3, 0, 3, H); // piping: under the arm and on the free edge
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 2;
  return t;
}

/** Material with billow (sag toward the back as air fills the cells) and trailing-edge flutter. */
export function makeWingMembraneMaterial(topColours = {}) {
  const map = makeMembraneTexture(topColours);
  const mat = new THREE.MeshStandardMaterial({
    name: 'WingMembrane', map, color: map ? 0xffffff : (topColours.primary || '#4f6be0'), roughness: 0.62, metalness: 0.0,
  });
  const uniforms = { uWingTime: { value: 0 }, uWingBillow: { value: 0.03 }, uWingFlutter: { value: 0.012 } };
  mat.userData.wingUniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float wingSide;\nuniform float uWingTime;\nuniform float uWingBillow;\nuniform float uWingFlutter;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          // bind-space normal of this copy, flipped so both copies move together toward the flyer's back
          float wu = uv.x, wv = uv.y;
          float bulge = sin(3.14159 * clamp(wu, 0.0, 1.0)) * sin(3.14159 * clamp(wv, 0.0, 1.0));
          float flap = sin(uWingTime * 23.0 + wv * 9.0 + wu * 3.0) * pow(clamp(wu, 0.0, 1.0), 3.0);
          transformed += normal * wingSide * (uWingBillow * bulge + uWingFlutter * flap);
        }`);
  };
  mat.customProgramCacheKey = () => 'toy-wing-membrane';
  return mat;
}

/**
 * Attach a membrane to a built toy rider (toyRider.js buildToyRider result). Returns a controller:
 *   update({ visible, time, speed, flare })  per frame
 *   dispose()
 */
export function attachWingMembrane(rider) {
  const geo = getWingMembraneGeometry();
  const mat = makeWingMembraneMaterial(rider.colours?.[1] || {});
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.name = 'toy:wingMembrane';
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.visible = false;
  rider.group.add(mesh);
  mesh.updateMatrixWorld(true);
  mesh.bind(rider.skeleton, rider.mesh.bindMatrix.clone()); // same bind space as the body
  const u = mat.userData.wingUniforms;
  return {
    mesh,
    update({ visible = false, time = 0, speed = 50, flare = 0 } = {}) {
      mesh.visible = visible;
      if (!visible) return;
      const sp = Math.max(0, Math.min(1.6, speed / 55));
      u.uWingTime.value = time;
      u.uWingBillow.value = 0.018 + 0.02 * sp + 0.018 * flare;
      u.uWingFlutter.value = 0.004 + 0.012 * sp;
    },
    setColours(topColours) {
      const m2 = makeWingMembraneMaterial(topColours || {});
      mesh.material.map?.dispose();
      mesh.material.dispose();
      mesh.material = m2;
      Object.assign(u, m2.userData.wingUniforms);
    },
    dispose() {
      mesh.parent?.remove(mesh);
      mesh.material.map?.dispose();
      mesh.material.dispose();
    },
  };
}
