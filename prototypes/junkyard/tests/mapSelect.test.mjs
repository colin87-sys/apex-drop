// Map selection (glacier plan M1-M7): the resolver's precedence and its failure modes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveMap, MAP_KEY, MAPS } from '../src/park/map.js';

const store = (init) => {
  const m = new Map(init ? [[MAP_KEY, init]] : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), m };
};

test('M1: nothing given resolves to junkyard', () => {
  assert.equal(resolveMap({}), 'junkyard');
  assert.equal(resolveMap(), 'junkyard');
  assert.deepEqual(MAPS, ['junkyard', 'glacier']);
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
