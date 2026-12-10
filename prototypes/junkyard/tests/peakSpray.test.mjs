// PEAK PARK AAA spray, WP4 (/mnt/project-files/aaa-peakpark/PLAN.md 2.9, 4/WP4; PLAN_REV2 R2.6): the surface planner against the acceptance numbers,
// the pool's caps and upload, the landing splash, one draw call, and the effects gate (Peak Park only; other maps and ?look=old keep today's points).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { planSpray, createSprayMem, createSprayRing } from '../src/render/peak/sprayPlan.js';
import { SPRAY } from '../src/render/peak/tables/spray.js';

const DT = 1 / 60, STRIDE_BYTES = 64;
/** A straight run at v m/s for `secs` s over powder weight d (carve 0..1), every spawn through the tier's ring like the pool does. */
function ride({ d, carve = 0, v = 20, secs = 10, tier = 'medium', lands = [] }) {
  const mem = createSprayMem(7), ring = createSprayRing({ cap: SPRAY.pool[tier], cloudCap: SPRAY.cloudCap[tier], spawnCap: SPRAY.spawnCap });
  let now = 0, mass = 0, emitted = 0, liveSum = 0, n = 0, maxLive = 0, maxClouds = 0, maxBytes = 0;
  const out = [];
  for (let f = 0; f < secs * 60; f++) {
    now += DT; out.length = 0; ring.beginFrame();
    const landImpact = lands.includes(f) ? 12 : 0;
    planSpray({ dt: DT, x: 0, y: -0.3 * v * now, z: -v * now, vx: 0, vy: -0.3 * v, vz: -v, speedReal: v, d, carve, side: 1, rock: 0, grounded: true, landImpact }, mem, SPRAY, out);
    for (const s of out) if (ring.alloc(s.kind, now - s.age, s.life) >= 0) { emitted++; mass += s.size * s.size * s.life; }
    maxBytes = Math.max(maxBytes, ring.frameN * STRIDE_BYTES);
    const live = ring.live(now);
    maxLive = Math.max(maxLive, live); maxClouds = Math.max(maxClouds, ring.liveClouds(now));
    if (f >= 120) { liveSum += live; n++; }
  }
  return { live: liveSum / n, maxLive, maxClouds, emitted, mass, maxBytes };
}

test('powder throws far more snow than groomed at 20 m/s for 10 s (live >= 10x, emitted mass >= 20x)', () => {
  const g = ride({ d: 0 }), p = ride({ d: 1 });
  assert.ok(g.live > 3 && g.live < 20, `groomed live ${g.live.toFixed(1)}`);
  assert.ok(p.live >= 10 * g.live, `live powder ${p.live.toFixed(1)} vs groomed ${g.live.toFixed(1)}`);
  assert.ok(p.mass >= 20 * g.mass, `mass (sum size^2 x life) powder ${p.mass.toFixed(1)} vs groomed ${g.mass.toFixed(2)}`);
  // a carve adds the plume in powder; on groomed snow a hard carve stays small
  const pc = ride({ d: 1, carve: 1 }), gc = ride({ d: 0, carve: 1 });
  assert.ok(pc.live > p.live, `powder carve ${pc.live.toFixed(0)} > straight ${p.live.toFixed(0)}`);
  assert.ok(gc.live < 50 && pc.live >= 3 * gc.live, `groomed carve ${gc.live.toFixed(1)}, powder carve ${pc.live.toFixed(1)}`);
  // the weight is powderAt's own (the game's groomed rule with a soft edge, peak/powder.js): no second curve here, so the emission rises with it
  assert.equal(SPRAY.powderCurve, null);
  const half = ride({ d: 0.5 });
  assert.ok(half.live > g.live && half.live < p.live, `half powder ${half.live.toFixed(1)} between ${g.live.toFixed(1)} and ${p.live.toFixed(1)}`);
});

test('the pool never exceeds its tier cap or cloud cap, and a frame uploads under 4 KB', () => {
  for (const tier of ['low', 'medium', 'high']) {
    const r = ride({ d: 1, carve: 1, v: 30, tier, lands: [100, 101, 300, 302, 500] });
    assert.ok(r.maxLive <= SPRAY.pool[tier], `${tier} live ${r.maxLive}`);
    assert.ok(r.maxClouds <= SPRAY.cloudCap[tier], `${tier} clouds ${r.maxClouds}`);
    assert.ok(r.maxBytes < 4096, `${tier} upload ${r.maxBytes} B`);
  }
  // the ring hands out ranges: at most two per frame, covering exactly the slots written
  const ring = createSprayRing({ cap: 8, cloudCap: 8, spawnCap: 6 });
  ring.beginFrame(); for (let i = 0; i < 6; i++) ring.alloc('clump', 0, 1);
  ring.beginFrame(); for (let i = 0; i < 9; i++) ring.alloc('clump', 0, 1);
  assert.deepEqual(ring.ranges(), [[6, 2], [0, 4]]);
  assert.equal(ring.capped, 3);
});

test('a landing splash over 5 m/s real impact, scaled by the impact, a quarter on groomed snow', () => {
  const splash = (impact, d) => planSpray({ dt: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: -15, speedReal: 15, d, carve: 0, grounded: false, landImpact: impact }, createSprayMem(3), SPRAY, []);
  const hard = splash(15, 1), mid = splash(7, 1), soft = splash(4, 1), groomed = splash(15, 0);
  assert.ok(hard.length >= 15 && hard.length <= 30, `hard ${hard.length}`);
  assert.ok(mid.length >= 15 && mid.length < hard.length, `mid ${mid.length}`);
  assert.ok(soft.length <= SPRAY.splash.soft, `under 5 m/s only a soft puff in powder (${soft.length})`);
  assert.equal(splash(4, 0).length, 0);
  assert.ok(Math.abs(groomed.length - hard.length * SPRAY.splash.groomedShare) <= 1, `groomed ${groomed.length}`);
  // velocities doubled: the splash is thrown well clear of the board
  assert.ok(hard.some((s) => Math.hypot(s.vx, s.vz + 15 * 0.4) > 4));
});

test('rock throws short sparks, no powder cloud', () => {
  const mem = createSprayMem(5), out = [];
  for (let f = 0; f < 60; f++) planSpray({ dt: DT, x: 0, y: 0, z: -20 * f * DT, vx: 0, vy: 0, vz: -20, speedReal: 20, d: 0, carve: 0, rock: 1, grounded: true }, mem, SPRAY, out);
  assert.ok(out.length > 50 && out.every((s) => s.kind === 'spark' || s.kind === 'dust'));
  assert.ok(out.filter((s) => s.kind === 'spark').every((s) => s.life <= 0.3 && s.size <= 0.06));
});

// effects.js in a child process (it reads the map and the page query at load), with a minimal document
const fxProbe = (map, search) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
  globalThis.document = { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {} }), createElement: () => ({ style: {}, getContext: () => new Proxy({}, { get: () => () => {} }) }), body: { appendChild() {} } };
  globalThis.innerWidth = 390; globalThis.innerHeight = 844;
  ${search ? `globalThis.location = { search: ${JSON.stringify(search)} };` : ''}
  const THREE = await import(${JSON.stringify(new URL('../node_modules/three/build/three.module.js', import.meta.url).href)});
  const { createEffects } = await import(${JSON.stringify(new URL('../src/render/effects.js', import.meta.url).href)});
  const scene = new THREE.Scene(); scene.userData.shadowInfo = { tier: 'medium' };
  const fx = createEffects(scene, { quality: 1 });
  const draws = []; scene.traverse((o) => { if ((o.isMesh || o.isPoints) && /^fx:/.test(o.name)) draws.push(o.name); });
  const pts = scene.getObjectByName('fx:particles'), spray = scene.getObjectByName('fx:spray');
  // a few frames of riding straight through the event path: the landing event's plume goes to the pool when it is on
  const r = { x: 0, y: 0, z: 0, vx: 0, vz: 20, vy: -3, speedNow: 20, heading: 0, lean: 0, steer: 0, mode: 'RIDE' };
  fx.event({ type: 'land', drop: 2 }, r);
  for (let i = 0; i < 30; i++) { r.z += 20 / 60; r.y -= 3 / 60; fx.update(1 / 60, r, {}); }
  process.stdout.write(JSON.stringify({ draws, sprayDraws: draws.filter((n) => n === 'fx:spray').length, vs: pts.material.vertexShader, peak: !!fx.peakSpray,
    upload: fx.peakSpray ? fx.peakSpray.stats.uploadBytes : 0, instances: spray ? spray.geometry.instanceCount : 0, legacy: fx.parts.length }));`],
{ env: { ...process.env, JJ_MAP: map }, maxBuffer: 1 << 24 }).toString());

test('effects: one spray draw on Peak Park with the legacy puffs clamped (R2.6); other maps and ?look=old keep today\'s points', () => {
  const peak = fxProbe('peakpark', null), old = fxProbe('peakpark', '?look=old'), tl = fxProbe('threelines', null), mp = fxProbe('maplepetrov', null), off = fxProbe('peakpark', '?aaa=-spray');
  assert.equal(peak.sprayDraws, 1);
  assert.equal(peak.instances, SPRAY.pool.medium);
  assert.ok(peak.peak && peak.upload < 4096);
  assert.equal(peak.legacy, 0, 'no white snow left in the legacy points while the pool is on');
  assert.match(peak.vs, /gl_PointSize = min\(gl_PointSize, 0\.100 \* uScale\)/);
  assert.match(peak.vs, /smoothstep\(0\.80, 2\.50, -mvPosition\.z\)/);
  // ?aaa=-spray: the legacy emitters carry the snow, still clamped (the look is on)
  assert.equal(off.sprayDraws, 0); assert.ok(off.legacy > 0); assert.match(off.vs, /min\(gl_PointSize/);
  for (const o of [old, tl, mp]) {
    assert.equal(o.sprayDraws, 0); assert.equal(o.peak, false); assert.ok(o.legacy > 0);
    assert.equal(o.vs, tl.vs); assert.doesNotMatch(o.vs, /min\(gl_PointSize/);
  }
});
