#!/usr/bin/env node
// Pack the Blender-baked clip glbs into compact runtime packs (rider animation plan, section 5.4 step 4).
//
//   node tools/anim/pack-clips.mjs [board ski bike wing char react]
//
// in:  tools/models/blender/anim/out/anim_<pack>.glb (+ .json clip metadata), written by bake.py
// out: public/assets/anim/anim_<pack>.bin + anim_<pack>.json
//
// Every track is retargeted onto the GAME joints: the glTF bone nodes' world matrices are corrected by a
// constant per-bone matrix (rest node -> game bind joint), then turned into the joint's LOCAL rotation in
// src/render/toy/rig.js terms (plus the root / vehicle-root translations). Constant channels are stored once.
// Rotations are 16-bit (x32767), translations in 0.5 mm steps. The round trip is checked against the
// rig rest positions and reported (a bad axis or Euler order shows up as a large error here).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { TOY_BONES, TOY_PARENT, TOY_REST, toyBindWorld } from '../../src/render/toy/rig.js';
import { VEHICLE_RIGS, vehicleRestWorld } from '../../src/render/anim/vehicleRigs.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.join(root, 'tools/models/blender/anim/out');
const DST = path.join(root, 'public/assets/anim');
const PACKS = process.argv.slice(2).length ? process.argv.slice(2) : ['board', 'ski', 'bike', 'wing', 'char', 'react'];
export const POS_SCALE = 2000; // int16 units per metre (0.5 mm)

function readGLB(file) {
  const b = fs.readFileSync(file);
  const jlen = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + jlen).toString('utf8'));
  const binStart = 20 + jlen + 8;
  const bin = b.subarray(binStart, binStart + b.readUInt32LE(20 + jlen));
  const acc = (i) => {
    const a = json.accessors[i];
    const bv = json.bufferViews[a.bufferView];
    const n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
    if (a.componentType !== 5126) throw new Error('expected float accessors');
    const off = bin.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0);
    return { n, data: new Float32Array(bin.buffer.slice(off, off + a.count * n * 4)) };
  };
  return { json, acc };
}

function packOne(name) {
  const glbFile = path.join(SRC, `anim_${name}.glb`);
  if (!fs.existsSync(glbFile)) { console.log(`skip ${name}: no ${path.relative(root, glbFile)}`); return null; }
  const meta = JSON.parse(fs.readFileSync(path.join(SRC, `anim_${name}.json`), 'utf8'));
  const vehicle = meta.vehicle;
  const vrig = VEHICLE_RIGS[vehicle];
  const vbones = vrig.bones.map((b) => b.name);
  const bones = [...TOY_BONES, ...vbones];
  const troots = ['root', ...vrig.roots];
  const { json, acc } = readGLB(glbFile);
  const nodes = json.nodes;
  const byName = new Map(nodes.map((n, i) => [n.name, i]));
  const parentOf = new Array(nodes.length).fill(-1);
  nodes.forEach((n, i) => (n.children || []).forEach((c) => { parentOf[c] = i; }));
  const restTRS = nodes.map((n) => ({
    t: new THREE.Vector3(...(n.translation || [0, 0, 0])),
    r: new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])),
    s: new THREE.Vector3(...(n.scale || [1, 1, 1])),
  }));
  const worldOf = (trs) => {
    const W = new Array(nodes.length);
    const done = new Array(nodes.length).fill(false);
    const go = (i) => {
      if (done[i]) return W[i];
      const L = new THREE.Matrix4().compose(trs[i].t, trs[i].r, trs[i].s);
      W[i] = parentOf[i] >= 0 ? go(parentOf[i]).clone().multiply(L) : L;
      done[i] = true;
      return W[i];
    };
    for (let i = 0; i < nodes.length; i++) go(i);
    return W;
  };
  const Nrest = worldOf(restTRS);

  // game bind world per bone
  const bind = toyBindWorld();
  const Jbind = {};
  for (const b of TOY_BONES) Jbind[b] = new THREE.Matrix4().fromArray(bind[b].m);
  for (const b of vbones) Jbind[b] = new THREE.Matrix4().makeTranslation(...vehicleRestWorld(vehicle, b));
  const Kp = {};
  for (const b of bones) {
    if (!byName.has(b)) throw new Error(`${name}: bone ${b} missing from the glb`);
    Kp[b] = Nrest[byName.get(b)].clone().invert().multiply(Jbind[b]);
  }
  const vb = Object.fromEntries(vrig.bones.map((b) => [b.name, b]));

  const clipsOut = [];
  const chunks = [];
  let offset = 0; // in int16 units
  let maxPosErr = 0;
  const animByName = new Map(json.animations.map((a) => [a.name, a]));
  const m = new THREE.Matrix4(), pinv = new THREE.Matrix4();
  const tq = new THREE.Quaternion(), tp = new THREE.Vector3(), ts = new THREE.Vector3();
  for (const cm of meta.clips) {
    const anim = animByName.get(cm.name);
    if (!anim) throw new Error(`${name}: clip ${cm.name} not in the glb`);
    const times = acc(anim.samplers[anim.channels[0].sampler].input).data;
    const F = times.length;
    // per-frame local TRS per node
    const tracks = anim.channels.map((ch) => ({ node: ch.target.node, path: ch.target.path, out: acc(anim.samplers[ch.sampler].output) }));
    const rotF = bones.map(() => new Float32Array(F * 4));
    const posF = troots.map(() => new Float32Array(F * 3));
    for (let f = 0; f < F; f++) {
      const trs = restTRS.map((x) => ({ t: x.t.clone(), r: x.r.clone(), s: x.s.clone() }));
      for (const tr of tracks) {
        const o = tr.out.data, k = tr.out.n;
        if (tr.path === 'translation') trs[tr.node].t.fromArray(o, f * k);
        else if (tr.path === 'rotation') trs[tr.node].r.fromArray(o, f * k);
        else if (tr.path === 'scale') trs[tr.node].s.fromArray(o, f * k);
      }
      const N = worldOf(trs);
      const J = {};
      for (const b of bones) J[b] = N[byName.get(b)].clone().multiply(Kp[b]);
      bones.forEach((b, bi) => {
        let parentJ = null;
        if (TOY_PARENT[b] !== undefined) parentJ = TOY_PARENT[b] ? J[TOY_PARENT[b]] : null;
        else if (vb[b].attach) parentJ = J[vb[b].attach.bone].clone().multiply(new THREE.Matrix4().makeTranslation(...vb[b].attach.offset));
        else parentJ = vb[b].parent ? J[vb[b].parent] : null;
        m.copy(J[b]);
        if (parentJ) m.premultiply(pinv.copy(parentJ).invert());
        m.decompose(tp, tq, ts);
        // keep consecutive quaternions in one hemisphere
        if (f > 0) {
          const o = (f - 1) * 4, a = rotF[bi];
          if (a[o] * tq.x + a[o + 1] * tq.y + a[o + 2] * tq.z + a[o + 3] * tq.w < 0) tq.set(-tq.x, -tq.y, -tq.z, -tq.w);
        }
        rotF[bi].set([tq.x, tq.y, tq.z, tq.w], f * 4);
        const ti = troots.indexOf(b);
        if (ti >= 0) posF[ti].set([tp.x, tp.y, tp.z], f * 3);
        else {
          // non-translating joints must sit at their rest offset (checks the retarget)
          const exp = TOY_PARENT[b] !== undefined ? TOY_REST[b] : vb[b].attach ? [0, 0, 0] : vb[b].rest;
          if (exp) maxPosErr = Math.max(maxPosErr, Math.hypot(tp.x - exp[0], tp.y - exp[1], tp.z - exp[2]));
        }
      });
    }
    // quantise; constant channels stored once
    const rotN = [], posN = [];
    const parts = [];
    rotF.forEach((a) => {
      let constant = true;
      for (let f = 1; f < F && constant; f++) for (let k = 0; k < 4; k++) if (Math.abs(a[f * 4 + k] - a[k]) > 2e-4) { constant = false; break; }
      const n = constant ? 1 : F;
      rotN.push(n);
      const q = new Int16Array(n * 4);
      for (let i = 0; i < n * 4; i++) q[i] = Math.round(Math.max(-1, Math.min(1, a[i])) * 32767);
      parts.push(q);
    });
    posF.forEach((a) => {
      let constant = true;
      for (let f = 1; f < F && constant; f++) for (let k = 0; k < 3; k++) if (Math.abs(a[f * 3 + k] - a[k]) > 2e-4) { constant = false; break; }
      const n = constant ? 1 : F;
      posN.push(n);
      const q = new Int16Array(n * 3);
      for (let i = 0; i < n * 3; i++) q[i] = Math.round(Math.max(-16, Math.min(16, a[i])) * POS_SCALE);
      parts.push(q);
    });
    const len = parts.reduce((s, p) => s + p.length, 0);
    clipsOut.push({
      name: cm.name, frames: F, duration: +(times[F - 1] - times[0]).toFixed(4), loop: cm.loop, mask: cm.mask,
      events: cm.events, hold: cm.hold, ik: cm.ik, tags: cm.tags, offset, rot: rotN, pos: posN,
    });
    chunks.push(...parts);
    offset += len;
  }
  const bin = new Int16Array(offset);
  let o = 0;
  for (const c of chunks) { bin.set(c, o); o += c.length; }
  fs.mkdirSync(DST, { recursive: true });
  fs.writeFileSync(path.join(DST, `anim_${name}.bin`), Buffer.from(bin.buffer));
  const index = { version: 1, pack: name, vehicle, fps: meta.fps, posScale: POS_SCALE, bones, troots, clips: clipsOut };
  fs.writeFileSync(path.join(DST, `anim_${name}.json`), JSON.stringify(index));
  console.log(`anim_${name}: ${clipsOut.length} clips, ${(bin.byteLength / 1024).toFixed(1)} KB bin, retarget rest error ${(maxPosErr * 1000).toFixed(3)} mm`);
  return { clips: clipsOut.length, bytes: bin.byteLength, maxPosErr };
}

for (const p of PACKS) packOne(p);
