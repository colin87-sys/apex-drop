// The map menu's data: every map in MAPS gets a card (src/park/map.js infoOf), and every map a spawn list
// (src/park/spawnList.js), the first its default start. The menu's DOM is driven in the browser by tools/dist-check.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnsOf, chosenSpawn, spawnName, spawnKey } from '../src/park/spawnList.js';
import { MAPS, infoOf } from '../src/park/map.js';
import { GLACIER_SPAWNS, SPAWN_KEY } from '../src/park/layout/glacier/spawns.js';

const store = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
const park = { SPAWN: { px: 0, pz: -22, heading: 0 }, GARDEN_SPAWN: { px: 0, pz: 90, heading: 0 } };

test('MM1: every map has a card with a label and an accent; a map with no info row still gets one', () => {
  for (const id of MAPS) { const c = infoOf(id); assert.equal(c.id, id); assert.ok(c.label && /^#[0-9A-F]{6}$/i.test(c.accent), id); }
  const c = infoOf('newmap');
  assert.equal(c.label, 'NEWMAP'); assert.ok(c.accent);
});

test('MM2: the Glacier lists its six spawns (the crest start first), in radians', () => {
  const l = spawnsOf('glacier');
  assert.deepEqual(l.map((s) => s.id), GLACIER_SPAWNS.map((s) => s.id));
  assert.equal(l[0].id, 'start');
  assert.ok(Math.abs(l[1].heading - GLACIER_SPAWNS[1].heading * Math.PI / 180) < 1e-9);
  assert.equal(spawnKey('glacier'), SPAWN_KEY); // the older saved choice still reads
});

test('MM3: map 1 offers the summit and the Scrap Garden; a map with only a start offers one', () => {
  assert.deepEqual(spawnsOf('junkyard', { park }).map((s) => s.id), ['start', 'garden']);
  assert.deepEqual(spawnsOf('indy540', { park: { SPAWN: { px: 0.2, pz: -6, heading: 0 }, GARDEN_SPAWN: { px: 0.2, pz: -6, heading: 0 } } }).map((s) => s.id), ['start']);
});

test('MM4: a layout SPAWNS list (Frozen Wood) is used as it is: labels named, ids unique, one point never twice, the default first', () => {
  const l = spawnsOf('frozenwood', { layoutSpawns: [
    { label: 'default', x: 6, z: 1, heading: 0.1 }, { label: 'LIFT (4) top', x: -258, z: 1572, heading: 1 }, { label: 'LIFT (2) top', x: 6.5, z: 1.2, heading: 0 },
    { label: 'SOFTPEAK_TOP', x: -212, z: 611, heading: 2 }, { label: 'SOFTPEAK TOP', x: 50, z: 50, heading: 2 },
  ], park });
  assert.deepEqual(l.map((s) => s.id), ['start', 'lift-4-top', 'softpeak-top', 'softpeak-top-2']);
  assert.deepEqual(l.map((s) => s.name), ['Start', 'Lift 4 top', 'Softpeak top', 'Softpeak top']);
  assert.equal(l[1].heading, 1);
  assert.equal(spawnName('KINGS_LOW'), 'Kings low');
});

test('MM5: the choice: ?spawn= (saved per map), then the saved one, then the first; an unknown id is ignored', () => {
  const l = spawnsOf('junkyard', { park }), s = store();
  assert.equal(chosenSpawn('junkyard', l, { storage: s }), 'start');
  assert.equal(chosenSpawn('junkyard', l, { search: '?spawn=garden', storage: s }), 'garden');
  assert.equal(s.m.get('junkyard-jam-spawn-junkyard'), 'garden');
  assert.equal(chosenSpawn('junkyard', l, { storage: s }), 'garden');
  assert.equal(chosenSpawn('junkyard', l, { search: '?spawn=nope', storage: store() }), 'start');
});
