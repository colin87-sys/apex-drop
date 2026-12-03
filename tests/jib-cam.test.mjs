// jib=2 rail camera (plans/course-pacing/JIB-PLAN.md 3.9): the real ChaseCamera over real planned jib
// lines. On a line the rail ahead and the next segment sit beside the rider, not behind them.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ChaseCamera } from '../src/render/camera.js';
import { ApexGame } from '../src/sim/game.js';
import { TICK } from '../src/sim/constants.js';
import { BIOME_DESIGN } from '../src/sim/grammar.js';
import { railH, railU } from '../src/sim/rails.js';

const FLAGS = { handling: 2, balance: 2, boss: true };
const W = 844;
const H = 390;

function lines() {
  const out = [];
  for (const seed of [1337, 229, 77, 12]) {
    for (const lap of [0, 1]) {
      const plan = new ApexGame({ seed, ...FLAGS }).terrain.planner.plan(lap);
      const byId = new Map();
      for (const f of plan.features) if (f.type === 'rail' && f.chainId !== undefined && !f.alt) (byId.get(f.chainId) || byId.set(f.chainId, []).get(f.chainId)).push(f);
      for (const segs of byId.values()) if (segs[0].biomeId === 'alpine') out.push({ seed, segs: segs.sort((a, b) => a.chainIdx - b.chainIdx) });
    }
  }
  return out.slice(0, 6);
}

function rideCam(seed, segs, jib = 2) {
  const g = new ApexGame({ seed, vehicle: 'board', jib, ...FLAGS });
  const v = BIOME_DESIGN[segs[0].biomeId].paceSpeed;
  g.s = segs[0].s - 90;
  g.u = segs[0].u;
  g.speed = v;
  g.course.update(g.s);
  const cam = new THREE.PerspectiveCamera(64, W / H, 0.3, 2200);
  const cc = new ChaseCamera(cam);
  const rp = new THREE.Vector3();
  const riderAt = () => {
    const wp = g.terrain.toWorld(g.s, g.u, g.h);
    return rp.set(wp.x, wp.y, wp.z);
  };
  cc.snap(g, riderAt());
  const recs = [];
  const last = segs[segs.length - 1];
  const proj = (p) => {
    const v3 = new THREE.Vector3(p.x, p.y, p.z);
    const d = v3.distanceTo(cam.position);
    v3.project(cam);
    return { x: (v3.x * 0.5 + 0.5) * W, y: (1 - (v3.y * 0.5 + 0.5)) * H, d, front: v3.z < 1 };
  };
  for (let i = 0; i < 60 * 8 && g.s < last.sEnd + 60; i++) {
    if (g.s < segs[0].s - 5) g.speed = v;
    const nxt = segs.find((r) => r.sEnd > g.s + 2) || last;
    const tu = railU(nxt, Math.min(1, Math.max(0, (g.s - nxt.s) / nxt.length)));
    g.shields = 3;
    g.step(TICK, { steer: Math.max(-1, Math.min(1, (tu - g.u) * 0.5)) });
    g.consumeEvents();
    const r = riderAt().clone();
    cc.update(g, r, TICK, 'play');
    cam.updateMatrixWorld();
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    const feet = proj(r);
    const head = proj({ x: r.x, y: r.y + 2.35, z: r.z });
    const half = Math.abs(proj({ x: r.x + 0.85, y: r.y + 0.9, z: r.z }).x - proj({ x: r.x, y: r.y + 0.9, z: r.z }).x);
    const box = { x0: feet.x - half, x1: feet.x + half, y0: Math.min(head.y, feet.y), y1: Math.max(head.y, feet.y) };
    // the line 0.3 s to 2.0 s ahead (points on its segments only)
    const pts = [];
    for (let k = 0.3; k <= 2.0001; k += 0.1) {
      const sA = g.s + g.speed * k;
      const seg = segs.find((x) => sA >= x.s && sA <= x.sEnd);
      if (!seg) continue;
      const t = (sA - seg.s) / seg.length;
      const q = proj(g.terrain.toWorld(sA, railU(seg, t), railH(seg, t)));
      pts.push({ hidden: q.front && q.d > feet.d && q.x >= box.x0 && q.x <= box.x1 && q.y >= box.y0 && q.y <= box.y1, on: q.front && q.x >= 0 && q.x <= W && q.y >= 0 && q.y <= H });
    }
    const minY = cc._minClearanceY(g, cam.position.x, cam.position.z, r, 2.35);
    recs.push({ mode: g.mode, lb: cc.lineBlend, feetY: feet.y / H, feetX: feet.x / W, riderH: (box.y1 - box.y0) / H, pts, camY: cam.position.y, minY, fl: !!g.fl });
  }
  return recs;
}

test('jib camera: at lineBlend 1 the line ahead is beside the rider, the board sits low and off-centre', () => {
  const L = lines();
  assert.ok(L.length >= 4, `lines ${L.length}`);
  let n = 0;
  let hidden = 0;
  let off = 0;
  const feetY = [];
  const feetX = [];
  const riderH = [];
  for (const { seed, segs } of L) {
    const recs = rideCam(seed, segs);
    assert.ok(recs.some((r) => r.mode === 'rail' && r.lb > 0.95), `seed ${seed}: the blend reaches 1 on the line`);
    for (const r of recs) {
      assert.ok(r.camY >= r.minY - 1e-6, `camera under the clearance floor by ${(r.minY - r.camY).toFixed(2)} m`);
      if (r.mode !== 'rail' || r.lb < 0.95) continue;
      for (const p of r.pts) {
        n++;
        if (p.hidden) hidden++;
        if (!p.on) off++;
      }
      feetY.push(r.feetY);
      feetX.push(r.feetX);
      riderH.push(r.riderH);
    }
  }
  const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
  assert.ok(hidden / n <= 0.05, `line points 0.3-2.0 s ahead behind the rider: ${((hidden / n) * 100).toFixed(1)}%`);
  assert.ok(off / n <= 0.05, `line points off screen: ${((off / n) * 100).toFixed(1)}%`);
  assert.ok(med(feetY) >= 0.68 && med(feetY) <= 0.8, `board at ${(med(feetY) * 100).toFixed(0)}% of screen height`);
  const mx = med(feetX);
  assert.ok((mx >= 0.4 && mx <= 0.46) || (mx >= 0.54 && mx <= 0.6), `board at ${(mx * 100).toFixed(0)}% across`);
  assert.ok(med(riderH) >= 0.15 && med(riderH) <= 0.2, `rider ${(med(riderH) * 100).toFixed(0)}% of screen height`);
});

test('jib camera: lineBlend stays 0 with jib=1, in flight, in boss air and on the wingsuit', () => {
  const [{ seed, segs }] = lines();
  assert.ok(rideCam(seed, segs, 1).every((r) => r.lb === 0), 'jib=1');
  const cc = new ChaseCamera(new THREE.PerspectiveCamera(64, W / H, 0.3, 2200));
  const g = new ApexGame({ seed, vehicle: 'board', jib: 2, ...FLAGS });
  g.mode = 'rail';
  g.activeRail = segs[0];
  assert.ok(cc._lineFeature(g), 'on a rail with jib=2 the line camera is on');
  for (const patch of [{ fl: { phase: 'wing' } }, { bossAir: { T: 2 } }, { vehicle: 'wing' }]) {
    const stub = Object.assign(Object.create(Object.getPrototypeOf(g)), g, patch);
    assert.equal(cc._lineFeature(stub), null, JSON.stringify(Object.keys(patch)));
  }
  cc.bossBlend = 0.5;
  assert.equal(cc._lineFeature(g), null, 'boss air blend');
});
