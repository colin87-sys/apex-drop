// Step 11: the hints show only in context and stop after two successes; the save never throws; every tag spot can
// be reached by a rider.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHintLogic, loadSave, writeSave, HINT_SUCCESSES } from '../src/ui/shell.js';
import { TAG_ZONES, tagZoneAt, TAG_RADIUS } from '../src/park/zones.js';
import { SOLIDS } from '../src/park/solids.js';

const fresh = () => createHintLogic({ tap: 0, flick: 0, lean: 0 });

test('the TAP hint shows only riding into a gold zone and stops after two perfect pops', () => {
  const h = fresh();
  assert.equal(h.state({ mode: 'RIDE', zoneAhead: null }).tap, false, 'no zone ahead');
  assert.equal(h.state({ mode: 'AIR', zoneAhead: { id: 'K1' } }).tap, false, 'in the air');
  assert.equal(h.state({ mode: 'RIDE', zoneAhead: { id: 'K1' } }).tap, true);
  h.feed({ type: 'pop', perfect: false, zone: 'K1' });
  h.feed({ type: 'pop', perfect: true, zone: 'K1', rail: true });
  assert.equal(h.counts.tap, 0, 'a late pop or a rail pop does not count');
  for (let i = 0; i < HINT_SUCCESSES; i++) {
    assert.equal(h.state({ mode: 'RIDE', zoneAhead: { id: 'K1' } }).tap, true, `still shown after ${i}`);
    h.feed({ type: 'pop', perfect: true, zone: 'K1' });
  }
  assert.equal(h.state({ mode: 'RIDE', zoneAhead: { id: 'K1' } }).tap, false, 'gone after two');
});

test('the FLICK hint shows only on an air over 0.6 s and stops after two tricks', () => {
  const h = fresh();
  h.feed({ type: 'takeoff', kind: 'kicker', air: 0.4 });
  assert.equal(h.state({ mode: 'AIR' }).flick, false, 'short air');
  h.feed({ type: 'land' });
  h.feed({ type: 'takeoff', kind: 'rail', air: 1.2 });
  assert.equal(h.state({ mode: 'AIR' }).flick, false, 'off a rail');
  for (let i = 0; i < HINT_SUCCESSES; i++) {
    h.feed({ type: 'takeoff', kind: 'kicker', air: 1.1 });
    assert.equal(h.state({ mode: 'RIDE' }).flick, false, 'not on the snow');
    assert.equal(h.state({ mode: 'AIR' }).flick, true, `shown on air ${i}`);
    h.feed({ type: 'trick-start' });
    assert.equal(h.state({ mode: 'AIR' }).flick, false, 'hidden once the trick starts');
    h.feed({ type: 'land' });
  }
  h.feed({ type: 'takeoff', kind: 'kicker', air: 1.5 });
  assert.equal(h.state({ mode: 'AIR' }).flick, false, 'gone after two');
});

test('the LEAN hint shows only on a rail and stops after two style changes', () => {
  const h = fresh();
  assert.equal(h.state({ mode: 'GRIND' }).lean, false, 'not before a grind event');
  for (let i = 0; i < HINT_SUCCESSES; i++) {
    h.feed({ type: 'grind' });
    assert.equal(h.state({ mode: 'GRIND' }).lean, true, `shown on rail ${i}`);
    h.feed({ type: 'grind-style', style: '5050' });
    assert.equal(h.state({ mode: 'GRIND' }).lean, true, 'a 50-50 is not a lean');
    h.feed({ type: 'grind-style', style: 'board' });
    assert.equal(h.state({ mode: 'GRIND' }).lean, false);
    h.feed({ type: 'grind-end' });
  }
  h.feed({ type: 'grind' });
  assert.equal(h.state({ mode: 'GRIND' }).lean, false, 'gone after two');
});

test('hint counts carry over from the save', () => {
  const h = createHintLogic({ tap: 2, flick: 1, lean: 0 });
  assert.equal(h.state({ mode: 'RIDE', zoneAhead: { id: 'K1' } }).tap, false);
  h.feed({ type: 'takeoff', kind: 'kicker', air: 1 });
  assert.equal(h.state({ mode: 'AIR' }).flick, true);
});

test('the save round-trips and never throws', () => {
  const mem = new Map();
  const store = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) };
  const empty = loadSave(store);
  assert.deepEqual(empty, { best: 0, spots: {}, tags: [], hints: { tap: 0, flick: 0, lean: 0 }, settings: { sound: true, cues: true, buzz: true } });
  empty.best = 1234; empty.tags.push('TAG3'); empty.spots.S1 = true; empty.hints.tap = 1;
  assert.equal(writeSave(empty, store), true);
  assert.deepEqual(loadSave(store), empty);
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); } };
  assert.equal(loadSave(broken).best, 0);
  assert.equal(writeSave(empty, broken), false);
  assert.equal(loadSave(undefined).best, 0);
  store.setItem('junkyard-jam-save-v1', '{not json');
  assert.equal(loadSave(store).best, 0);
});

test('twelve tag spots, each reachable from snow outside every box', () => {
  assert.equal(TAG_ZONES.length, 12);
  for (const t of TAG_ZONES) {
    let reach = false;
    for (let a = 0; a < 32 && !reach; a++) {
      const px = t.tx + Math.cos(a / 32 * Math.PI * 2) * (TAG_RADIUS - 0.2), pz = t.tz + Math.sin(a / 32 * Math.PI * 2) * (TAG_RADIUS - 0.2);
      const inBox = SOLIDS.some((s) => px > s.px0 && px < s.px1 && pz > s.pz0 && pz < s.pz1);
      if (!inBox && tagZoneAt(px, pz)?.id === t.id) reach = true;
    }
    assert.ok(reach, `${t.id} reachable`);
    assert.equal(tagZoneAt(t.tx, t.tz, new Set([t.id]))?.id === t.id, false, 'a sprayed tag does not fire again');
  }
});

test('air plan L2: the TAP word stops after three kickers shown, the FLICK arrow after two airs shown, success or not', () => {
  const h = createHintLogic({ tap: 0, flick: 0, lean: 0 });
  for (const id of ['K1', 'K2', 'K3']) {
    assert.equal(h.state({ mode: 'RIDE', zoneAhead: { id } }).tap, true, id);
    assert.equal(h.state({ mode: 'RIDE', zoneAhead: { id } }).tap, true, `${id} still`);
    h.state({ mode: 'AIR', zoneAhead: null });
  }
  assert.equal(h.state({ mode: 'RIDE', zoneAhead: { id: 'K4' } }).tap, false, 'gone after three showings');
  for (let i = 0; i < 2; i++) { h.feed({ type: 'takeoff', kind: 'kicker', air: 1.1 }); assert.equal(h.state({ mode: 'AIR' }).flick, true); h.feed({ type: 'land' }); }
  h.feed({ type: 'takeoff', kind: 'kicker', air: 1.1 });
  assert.equal(h.state({ mode: 'AIR' }).flick, false, 'gone after two showings');
});

test('v2-circles2 A2: settings in the save: an old save reads all on; a saved off survives a round trip', () => {
  const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
  const old = mem(); old.setItem('junkyard-jam-save-v1', JSON.stringify({ best: 5, spots: {}, tags: [], hints: { tap: 1 } }));
  assert.deepEqual(loadSave(old).settings, { sound: true, cues: true, buzz: true });
  const s = mem(), v = loadSave(s);
  v.settings.cues = false; writeSave(v, s);
  assert.deepEqual(loadSave(s).settings, { sound: true, cues: false, buzz: true });
});
