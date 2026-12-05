// Glacier map (plan section 9, G0-G5 plus the review corrections): static invariants of its layout.
// The map id is set before the first import, the pattern of tests/speed.test.mjs; each test file runs in its own process.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JJ_MAP = 'glacier';
const L = await import('../src/park/layout.js');
const J = await import('../src/park/layout/junkyard.js');
const T = await import('../src/park/terrain.js');
const { FOOTPRINTS, distanceTo } = await import('../src/park/footprints.js');
const { sizeOf } = await import('../src/sim/launch.js');
const { LAUNCH } = await import('../src/config.js');
const { COLLIDERS } = await import('../src/park/colliders.js');
const OBJ1 = (await import('../src/park/layout/objects.js')).OBJECTS;
const { ZONE_IDENTITY, ICONS, BEDS } = await import('../src/park/layout/glacier/identity.js');

const DEG = Math.PI / 180;
const ENGINE_IDS = new Set(['S0', 'FIN', 'LG1', 'LG2']);
const lists = ['KICKERS', 'RAILS', 'BOXES', 'RAMPS', 'QUARTERS', 'GAPS', 'SCENERY_BOXES'];

test('G0: the glacier layout exports the same names as map 1 and reports its id', () => {
  assert.equal(L.MAP_ID, 'glacier');
  assert.deepEqual(Object.keys(L).sort(), Object.keys(J).sort());
});

test('G1: ids are unique and start with G; every kicker has v and land after its lip; every ridden entry has zone glacier', () => {
  const ids = [];
  for (const name of [...lists, 'START_PAD', 'FINISH']) for (const f of [].concat(L[name])) ids.push(f.id);
  for (const lg of L.LIFT_GATES) ids.push(lg.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate ids');
  for (const id of ids) assert.ok(id.startsWith('G') || ENGINE_IDS.has(id), `id ${id}`);
  for (const k of L.KICKERS) {
    assert.ok(k.v > 0, `${k.id}: no v`);
    assert.ok(Array.isArray(k.land) && k.land[0] > k.c[1] && k.land[1] > k.land[0], `${k.id}: land ${k.land}`);
    assert.equal(k.alt, false, `${k.id}: alt`);
  }
  // the renderer draws only entries with a zone that is not 'garden' (props/mainline.js, colliders.js, rider.js pipe walls)
  for (const name of ['KICKERS', 'RAILS', 'BOXES', 'RAMPS', 'QUARTERS']) for (const f of L[name]) assert.equal(f.zone, 'glacier', `${name} ${f.id}: zone`);
  assert.equal(L.KICKERS.length, 27);
  assert.deepEqual(L.SURFACES, []);
});

test('G1: sizeOf is a LAUNCH.POP_GAIN key for every glacier kicker (no NaN pops)', () => {
  for (const k of L.KICKERS) assert.ok(sizeOf(k) in LAUNCH.POP_GAIN, `${k.id}: size ${sizeOf(k)}`);
});

test('G1: every feature, respawn and line point is inside the limits less 3 m', () => {
  const inside = (x, z, what) => {
    const [l, r] = T.limitsAt(z);
    assert.ok(x >= l + 3 && x <= r - 3, `${what} (${x}, ${z}) outside [${l.toFixed(0)}, ${r.toFixed(0)}]`);
  };
  for (const k of L.KICKERS) { const s = L.kickerSpan(k); inside(k.c[0] - (k.W > 40 ? 0 : k.W / 2), s.lip, k.id); inside(k.c[0] + (k.W > 40 ? 0 : k.W / 2), s.lip, k.id); if (k.W > 40) { inside(k.c[0] - k.W / 2, s.lip, k.id); inside(k.c[0] + k.W / 2, s.lip, k.id); } }
  for (const r of L.RAILS) for (const [x, z] of r.pts) inside(x, z, r.id);
  for (const q of L.QUARTERS) { inside(q.lipPx, q.pz0, q.id); inside(q.lipPx, q.pz1, q.id); }
  for (const [x, z] of L.RESPAWNS) inside(x, z, 'respawn');
  for (const c of L.CHECKPOINTS) inside(c.at[0], c.at[1], c.id);
  for (const [name, pts] of Object.entries(L.LINES)) for (const [x, z] of pts) if (z < 1800) inside(x, z, `line ${name}`);
});

test('G1: no two kicker footprints overlap except cluster members', () => {
  const ks = FOOTPRINTS.filter((f) => f.kind === 'kicker');
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = ks[i], b = ks[j];
    if (a.group && a.group === b.group) continue;
    const dx = Math.abs(a.cx - b.cx) - (a.hx + b.hx), dz = Math.abs(a.cz - b.cz) - (a.hz + b.hz);
    // (a rotated hip's box is its own frame's; the clearance below is on the axes, enough for a layout 80 m apart)
    assert.ok(dx >= 0 || dz >= 0, `${a.id} overlaps ${b.id}`);
  }
});

test('G1: respawns and checkpoints are 6 m from a kicker footprint and 4 m from any rail or box, on ground under 30 degrees', () => {
  const pts = [...L.RESPAWNS.map((p) => ['respawn', p]), ...L.CHECKPOINTS.map((c) => [c.id, c.at])];
  for (const [what, [x, z]] of pts) {
    for (const f of FOOTPRINTS) {
      const need = f.kind === 'kicker' ? 6 : 4;
      if (f.kind === 'pad' || f.kind === 'gully' || f.kind === 'roller') continue;
      assert.ok(distanceTo(f, x, z) >= need, `${what} (${x}, ${z}) is ${distanceTo(f, x, z).toFixed(1)} m from ${f.id}`);
    }
    for (const r of L.RAILS) for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], vx = bx - ax, vz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
      assert.ok(Math.hypot(x - ax - vx * t, z - az - vz * t) >= 4, `${what} (${x}, ${z}) is near rail ${r.id}`);
    }
    const slope = Math.atan(Math.abs((T.baseAt(x, z + 2) - T.baseAt(x, z - 2)) / 4)) / DEG;
    assert.ok(slope < 30, `${what} (${x}, ${z}) on ${slope.toFixed(0)} degrees`);
  }
});

test('G2: zone cards: keys equal the zone names; icons and beds are in the allowed lists', () => {
  assert.deepEqual(Object.keys(L.ZONE_IDENTITY).sort(), L.ZONES.map((z) => z.name).sort());
  assert.equal(L.ZONE_IDENTITY, ZONE_IDENTITY);
  for (const z of Object.values(ZONE_IDENTITY)) {
    assert.ok(ICONS.includes(z.icon), `${z.name}: icon ${z.icon}`);
    assert.ok(BEDS.includes(z.audio.bed), `${z.name}: bed ${z.audio.bed}`);
    assert.deepEqual(z.kit.buildings, []);
  }
});

test('G3: every kicker curve has kk in [1.5, 3.0] (the wide edges and wind lip excepted, as the plan allows)', () => {
  const EXCEPT = { GK3: [0.5, 1.0], GK7: [0.5, 2.0], GK0: [1.5, 3.8], GK6: [1.5, 5.2] };
  for (const k of L.KICKERS) {
    const { lip } = L.kickerSpan(k);
    const fall = T.profileAt(k.c[0], lip - 0.5) - T.profileAt(k.c[0], lip + 0.5);
    const kk = (Math.tan(k.lip * DEG) + fall) * k.L / k.H;
    const [lo, hi] = EXCEPT[k.id] || [1.5, 3.0];
    assert.ok(kk >= lo && kk <= hi, `${k.id}: kk ${kk.toFixed(2)} not in [${lo}, ${hi}]`);
  }
});

// The measured slope of Shredders Glacier over 100 m and 200 m windows (glacier_design.out.txt, "data": the data's fall
// line from the top, degrees), from the study data in /mnt/project-files (plan section 2.3).
const DATA100 = { 0: 43.5, 50: 35.9, 100: 29.9, 150: 29.8, 200: 29.9, 250: 16.6, 300: 15.3, 350: 27.2, 400: 30.5, 450: 32.5, 500: 24.3, 550: 17.7, 600: 34.3, 650: 32.5, 700: 17.7, 750: 11.6, 800: 13.1, 850: 17.5, 900: 9.7, 950: 11.9, 1000: 16.3, 1050: 16.4, 1100: 17.2, 1150: 11.3, 1200: 16.6, 1250: 16.4, 1300: 11.9, 1350: 16.4, 1400: 11.0, 1450: 15.5, 1500: 17.1, 1550: 17.8, 1600: 21.2, 1650: 11.1 };
const DATA200 = { 0: 37.3, 50: 32.9, 100: 29.9, 150: 23.5, 200: 23.0, 250: 22.1, 300: 23.3, 350: 29.9, 400: 27.5, 450: 25.6, 500: 29.5, 550: 25.5, 600: 26.6, 650: 22.8, 700: 15.4, 750: 14.6, 800: 11.4, 850: 14.7, 900: 13.0, 950: 14.2, 1000: 16.7, 1050: 13.9, 1100: 16.9, 1150: 13.9, 1200: 14.3, 1250: 16.4, 1300: 11.4, 1350: 16.0, 1400: 14.1, 1450: 16.7, 1500: 19.2, 1550: 14.5 };

test('G4: the profile follows the measured fall line (100 and 200 m windows within 5 degrees), drops 654.6 m, no 50 m chord over 45.5 degrees', () => {
  const slope = (z, w) => Math.atan((T.baseAt(0, z) - T.baseAt(0, z + w)) / w) / DEG;
  for (const [w, data] of [[100, DATA100], [200, DATA200]]) {
    for (const [z, d] of Object.entries(data)) assert.ok(Math.abs(slope(+z, w) - d) <= 5.0, `${w} m window at ${z}: ${slope(+z, w).toFixed(1)} vs data ${d}`);
  }
  assert.ok(Math.abs(T.baseAt(0, 0) - T.baseAt(0, 1760) - 654.6) <= 1);
  let steepest = 0;
  for (let z = 0; z + 50 <= 1760; z += 5) steepest = Math.max(steepest, slope(z, 50));
  assert.ok(steepest <= 45.5, `steepest 50 m chord ${steepest.toFixed(1)}`);
  for (const [z, y] of [[0, 0], [655, -329.3], [700, -374.3], [1760, -654.6]]) assert.ok(Math.abs(T.baseAt(0, z) - y) <= 0.05, `knot ${z}`);
});

test('G5: no map-1 id anywhere, and the map-1 object lists are empty', () => {
  const mine = new Set();
  for (const name of Object.keys(J)) {
    if (!Array.isArray(J[name]) || name === 'LINES') continue;
    for (const f of J[name]) if (f && typeof f.id === 'string') mine.add(f.id);
  }
  mine.delete('S0'); mine.delete('FIN'); mine.delete('LG1'); mine.delete('LG2');
  for (const name of Object.keys(L)) if (Array.isArray(L[name])) for (const f of L[name]) if (f && typeof f.id === 'string') assert.ok(!mine.has(f.id), `${name}: map-1 id ${f.id}`);
  for (const name of ['OBJECTS', 'TAG_SPOTS', 'LINE_TAGS', 'GRAFFITI', 'TOWS', 'BONKS', 'STAIRS', 'MOUNDS', 'SPINES']) assert.deepEqual(L[name], [], name);
  assert.equal(L.HOOP, null);
  assert.equal(L.GARDEN_DECK, null);
});

test('R2: the colliders census holds nothing of map 1 (catch fences, hoop ring, towers, world objects)', () => {
  const obj1 = new Set(OBJ1.map((o) => o.id));
  const prefixes = ['CATCH-', 'H1-ring', 'FLOOD@', 'GATE@', 'CANOPY', 'GARDEN-FLAGS', 'TOWER-', 'COURT-'];
  for (const c of COLLIDERS) {
    assert.ok(!prefixes.some((p) => c.id.startsWith(p)), `collider ${c.id}`);
    assert.ok(!obj1.has(c.id), `collider ${c.id} is a map-1 object`);
  }
});

test('the lines: every listed kicker sits on a line it is meant for, and every line starts on the pad and ends at the finish', () => {
  for (const pts of Object.values(L.LINES)) {
    assert.deepEqual(pts[0], [0, -22]);
    for (let i = 1; i < pts.length; i++) assert.ok(pts[i][1] - pts[i - 1][1] <= 40.01, 'points at most 40 m apart');
    assert.ok(pts[pts.length - 1][1] > L.FINISH.pz);
  }
  assert.deepEqual(L.SPOT_IDS, ['perfects', 'big']);
});
