// Map selection (glacier plan M1-M7): the resolver's precedence and its failure modes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveMap, MAP_KEY, MAPS, MAP_LABEL, NEXT_MAP, OTHER_MAP, labelOf, MENU_MAPS, familyOf } from '../src/park/map.js';

const store = (init) => {
  const m = new Map(init ? [[MAP_KEY, init]] : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), m };
};

test('M1: nothing given resolves to junkyard', () => {
  assert.equal(resolveMap({}), 'junkyard');
  assert.equal(resolveMap(), 'junkyard');
  assert.deepEqual(MAPS, ['junkyard', 'glacier', 'indy540', 'frozenwood', 'peakpark', 'maplepetrov', 'threelines']);
});
test('M2: env wins over everything', () => {
  assert.equal(resolveMap({ env: 'glacier', workerName: 'jj-map:junkyard', search: '?map=junkyard', storage: store('junkyard') }), 'glacier');
  assert.equal(resolveMap({ env: 'junkyard', search: '?map=glacier' }), 'junkyard');
});
test('M3: a worker name with the prefix counts, others are ignored', () => {
  assert.equal(resolveMap({ workerName: 'jj-map:glacier' }), 'glacier');
  assert.equal(resolveMap({ workerName: 'foo' }), 'junkyard');
  assert.equal(resolveMap({ workerName: 'jj-map:moon' }), 'junkyard');
});
test('M4: ?map= is used and written to storage', () => {
  const s = store();
  assert.equal(resolveMap({ search: '?map=glacier', storage: s }), 'glacier');
  assert.equal(s.m.get(MAP_KEY), 'glacier');
  assert.equal(resolveMap({ search: '?x=1&map=junkyard', storage: s }), 'junkyard');
  assert.equal(s.m.get(MAP_KEY), 'junkyard');
});
test('M5: storage is used with no search', () => {
  assert.equal(resolveMap({ storage: store('glacier') }), 'glacier');
  assert.equal(resolveMap({ search: '', storage: store('glacier') }), 'glacier');
});
test('M6: unknown ids and a throwing storage give junkyard', () => {
  assert.equal(resolveMap({ env: 'moon' }), 'junkyard');
  assert.equal(resolveMap({ search: '?map=moon', storage: store() }), 'junkyard');
  assert.equal(resolveMap({ search: '?map=', storage: store() }), 'junkyard');
  assert.equal(resolveMap({ storage: store('moon') }), 'junkyard');
  const bad = { getItem() { throw new Error('private'); }, setItem() { throw new Error('private'); } };
  assert.equal(resolveMap({ storage: bad }), 'junkyard');
  assert.equal(resolveMap({ search: '?map=glacier', storage: bad }), 'glacier');
});

// ---- M7: per-map progress in the save ----
const { loadSave, writeSave, progressOf, recordBest } = await import('../src/ui/shell.js');
const memStore = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), m }; };

test('M7: a glacier best leaves save.best unchanged and sets save.maps.glacier.best', () => {
  const st = memStore();
  const save = loadSave(st);
  recordBest(save, 'junkyard', 4200);
  assert.equal(save.best, 4200);
  assert.equal(recordBest(save, 'glacier', 9000), true);
  assert.equal(save.best, 4200);
  assert.equal(save.maps.glacier.best, 9000);
  progressOf(save, 'glacier').spots.perfects = true;
  assert.deepEqual(save.spots, {});
  writeSave(save, st);
  const again = loadSave(st);
  assert.equal(again.best, 4200);
  assert.equal(again.maps.glacier.best, 9000);
  assert.equal(again.maps.glacier.spots.perfects, true);
  assert.equal(recordBest(again, 'glacier', 100), false);
});

test('M7: a junkyard save round-trips byte-identical when the glacier is never chosen', () => {
  const st = memStore();
  const save = loadSave(st);
  recordBest(save, 'junkyard', 1500);
  progressOf(save, 'junkyard').spots.bus = true;
  progressOf(save, 'junkyard').tags.push('T1');
  writeSave(save, st);
  const first = st.m.get('junkyard-jam-save-v1');
  const second = loadSave(st);
  writeSave(second, st);
  assert.equal(st.m.get('junkyard-jam-save-v1'), first);
  assert.equal('maps' in JSON.parse(first), false);
});

// ---- M8: the third map, indy540 (540 INDY) ----
test('M8: indy540 resolves from env, worker name, ?map=, #map-indy540 and storage', () => {
  assert.equal(resolveMap({ env: 'indy540', search: '?map=glacier' }), 'indy540');
  assert.equal(resolveMap({ workerName: 'jj-map:indy540' }), 'indy540');
  const s = store();
  assert.equal(resolveMap({ search: '?map=indy540', storage: s }), 'indy540');
  assert.equal(s.m.get(MAP_KEY), 'indy540');
  assert.equal(resolveMap({ hash: '#map-indy540' }), 'indy540');
  assert.equal(resolveMap({ hash: '#indy540' }), 'indy540');
  assert.equal(resolveMap({ storage: store('indy540') }), 'indy540');
});
test('M8: the chip cycles junkyard > glacier > indy540 > frozenwood > peakpark > maplepetrov > junkyard (THREE LINES, off the menu, goes on to junkyard) and labels read 540 INDY', () => {
  assert.equal(NEXT_MAP('junkyard'), 'glacier'); assert.equal(NEXT_MAP('glacier'), 'indy540'); assert.equal(NEXT_MAP('indy540'), 'frozenwood'); assert.equal(NEXT_MAP('frozenwood'), 'peakpark'); assert.equal(NEXT_MAP('peakpark'), 'maplepetrov'); assert.equal(NEXT_MAP('maplepetrov'), 'junkyard'); assert.equal(NEXT_MAP('threelines'), 'junkyard');
  assert.equal(OTHER_MAP, NEXT_MAP);
  assert.deepEqual(MAP_LABEL, { junkyard: 'JUNKYARD', glacier: 'GLACIER', indy540: '540 INDY', frozenwood: 'FROZEN WOOD', peakpark: 'PEAK PARK', maplepetrov: 'MAPLE & PETROV', threelines: 'THREE LINES' });
  assert.deepEqual(MENU_MAPS, ['junkyard', 'glacier', 'indy540', 'frozenwood', 'peakpark', 'maplepetrov']);
  assert.equal(familyOf('peakpark'), 'threelines'); assert.equal(familyOf('maplepetrov'), 'threelines'); assert.equal(familyOf('glacier'), 'glacier');
  for (const id of ['peakpark', 'maplepetrov']) assert.equal(resolveMap({ search: `?map=${id}` }), id);
  assert.equal(labelOf('indy540'), '540 INDY');
});
test('M8: a 540 best is stored in save.maps.indy540 and leaves the others unchanged', () => {
  const st = memStore();
  const save = loadSave(st);
  recordBest(save, 'junkyard', 4200); recordBest(save, 'glacier', 9000);
  assert.equal(recordBest(save, 'indy540', 12000), true);
  assert.equal(save.best, 4200); assert.equal(save.maps.glacier.best, 9000); assert.equal(save.maps.indy540.best, 12000);
  progressOf(save, 'indy540').tags.push('T1');
  assert.deepEqual(save.maps.glacier.tags, []); assert.deepEqual(save.tags, []);
  writeSave(save, st);
  const again = loadSave(st);
  assert.equal(again.maps.indy540.best, 12000); assert.deepEqual(again.maps.indy540.tags, ['T1']);
  assert.equal(recordBest(again, 'indy540', 5), false);
});

// ---- M9: the fourth map, frozenwood (FROZEN WOOD) ----
test('M9: frozenwood resolves from env, worker name, ?map=, #map-frozenwood and storage', () => {
  assert.equal(resolveMap({ env: 'frozenwood', search: '?map=glacier' }), 'frozenwood');
  assert.equal(resolveMap({ workerName: 'jj-map:frozenwood' }), 'frozenwood');
  const s = store(null);
  assert.equal(resolveMap({ search: '?map=frozenwood', storage: s }), 'frozenwood');
  assert.equal(s.m.get(MAP_KEY), 'frozenwood');
  assert.equal(resolveMap({ hash: '#map-frozenwood' }), 'frozenwood');
  assert.equal(resolveMap({ hash: '#frozenwood' }), 'frozenwood');
  assert.equal(resolveMap({ storage: store('frozenwood') }), 'frozenwood');
  assert.equal(labelOf('frozenwood'), 'FROZEN WOOD');
});
test('M9: a Frozen Wood best is stored in save.maps.frozenwood and leaves the other maps unchanged', () => {
  const save = { best: 4200, maps: { glacier: { best: 9000, spots: [], tags: [] }, indy540: { best: 7000, spots: [], tags: [] } } };
  assert.equal(recordBest(save, 'frozenwood', 15000), true);
  assert.equal(save.best, 4200); assert.equal(save.maps.glacier.best, 9000); assert.equal(save.maps.indy540.best, 7000); assert.equal(save.maps.frozenwood.best, 15000);
  progressOf(save, 'frozenwood').tags.push('T1');
  assert.deepEqual(save.maps.indy540.tags, []);
  assert.equal(recordBest(save, 'frozenwood', 5), false);
});
