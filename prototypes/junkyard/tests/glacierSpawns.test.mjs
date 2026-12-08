// The Glacier spawn selector's data (src/park/layout/glacier/spawns.js) and the selector map's hit test (src/ui/spawnMap.js).
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'glacier';
const { GLACIER_SPAWNS, chosenSpawnId, spawnPoint, SPAWN_KEY } = await import('../src/park/layout/glacier/spawns.js');
const { worldToMap, hfAt, HF } = await import('../src/park/heightfield.js');
const { START } = await import('../src/park/layout/glacier/play.js');
const { groundAt } = await import('../src/park/terrain.js');
const { createRider } = await import('../src/sim/rider.js');
const { toCanvas, spawnAtCanvas, VIEW } = await import('../src/ui/spawnMap.js');
const DEG = Math.PI / 180;

// the game yaws of the spawns turned to face their line (top: -149.6 -> -159, bx: -50.1 -> 8): a rider goes straight and meets the first feature
const FACED = { top: 1, bx: 1 };
test('SP1: the five game spawns sit where the game puts them: map point = worldToMap(world), heading = the game yaw, on the snow (within 0.5 m)', () => {
  const game = GLACIER_SPAWNS.filter((s) => s.game);
  assert.equal(game.length, 5);
  for (const s of game) {
    const [x, y, z] = s.game.world, m = worldToMap(x, z);
    assert.ok(Math.abs(m[0] - s.px) < 0.1 && Math.abs(m[1] - s.pz) < 0.1, `${s.id} position`);
    const f = worldToMap(x + Math.sin(s.game.yaw * DEG), z + Math.cos(s.game.yaw * DEG));
    const h = Math.atan2(f[0] - m[0], f[1] - m[1]) / DEG;
    if (!FACED[s.id]) assert.ok(Math.abs(((h - s.heading + 540) % 360) - 180) < 0.2, `${s.id} heading`); // (top and bx are turned to face their line, see SP-line below)
    assert.ok(Math.abs(y - HF.y0 - hfAt(s.px, s.pz)) < 0.5, `${s.id} on the snow`);
    // every one faces downhill: the snow 10 m ahead is lower
    const r = s.heading * DEG;
    if (!FACED[s.id]) assert.ok(hfAt(s.px + Math.sin(r) * 10, s.pz + Math.cos(r) * 10) < hfAt(s.px, s.pz) - 1, `${s.id} faces downhill`);
  }
  const st = GLACIER_SPAWNS[0];
  assert.deepEqual([st.id, st.px, st.pz], ['start', START.px, START.pz]);
});

test('SP2: the choice: ?spawn= wins and is saved, then the saved one, else the crest start; unknown ids are ignored', () => {
  const mem = {}, storage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  assert.equal(chosenSpawnId({ search: '', storage }), 'start');
  assert.equal(chosenSpawnId({ search: '?spawn=pipe', storage }), 'pipe');
  assert.equal(mem[SPAWN_KEY], 'pipe');
  assert.equal(chosenSpawnId({ search: '?spawn=nowhere', storage }), 'pipe');
  assert.equal(chosenSpawnId({ search: '', storage: null }), 'start');
});

test('SP3: a rider respawned at each spawn rides 6 s with no input: no NaN, no respawn, moving', () => {
  for (const s of GLACIER_SPAWNS) {
    const p = spawnPoint(s, groundAt);
    const r = createRider({ spawn: p });
    r.respawn('restart', p);
    let resp = 0, seen = r.events.length;
    for (let i = 0; i < 720; i++) {
      r.step(1 / 120, { steer: 0 });
      assert.ok(Number.isFinite(r.x + r.y + r.z + r.speed), `${s.id} NaN`);
      for (; seen < r.events.length; seen++) if (r.events[seen].type === 'respawn') resp++;
    }
    assert.equal(resp, 0, `${s.id} respawned`);
    assert.ok(Math.hypot(r.x - p.x, r.z - p.z) > 20, `${s.id} moved`);
  }
});

test('SP4: the selector map shows every spawn inside its view, and a tap finds the dot under it', () => {
  const w = 236, h = 382;
  for (const s of GLACIER_SPAWNS) {
    assert.ok(s.px > VIEW.px0 && s.px < VIEW.px1 && s.pz > VIEW.pz0 && s.pz < VIEW.pz1, s.id);
    const [x, y] = toCanvas(s.px, s.pz, w, h);
    assert.equal(spawnAtCanvas(GLACIER_SPAWNS, x + 1, y - 1, w, h, 9)?.id, s.id);
  }
  assert.equal(spawnAtCanvas(GLACIER_SPAWNS, 2, h - 2, w, h, 9), null);
});

test('SP-line: from every Glacier spawn but the pipe ridge, riding straight with no input meets a feature within 14 s and never respawns', async () => {
  const { createRider } = await import('../src/sim/rider.js');
  const { groundAt } = await import('../src/park/terrain.js');
  const { GLACIER_SPAWNS } = await import('../src/park/layout/glacier/spawns.js');
  for (const s of GLACIER_SPAWNS) {
    if (s.id === 'pipe') continue; // (the ridge above the halfpipe: its line is a design decision, listed in the thread)
    const r = createRider({ spawn: { x: s.px, z: s.pz, y: groundAt(s.px, s.pz), heading: s.heading * Math.PI / 180 } });
    let seen = 0, first = null;
    for (let t = 0; t < 14 && !first; t += 1 / 60) {
      r.step(1 / 60, { steer: 0 });
      for (; seen < r.events.length; seen++) { const e = r.events[seen]; assert.notEqual(e.type, 'respawn', `${s.id} respawned`); if (!first && ((e.type === 'takeoff' && e.from) || e.type === 'grind')) first = e; }
    }
    assert.ok(first, `${s.id}: no feature within 14 s straight ahead`);
  }
});
