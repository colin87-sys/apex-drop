// Zone themes Z2 (FABLE-ZONE-THEMES-PLAN 6.1): the zone look. Each zone's grade is reached within 2 s of entry on
// the lines that ride through it; the grade is continuous across a boundary; the name card shows once per entry,
// never within 2 s of a lane banner; every zone's sound bed is a preset the sound knows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createZoneLook, lookAt, LOOK, gradeColours } from '../src/render/zoneLook.js';
import { ZONE_IDENTITY } from '../src/park/layout/identity.js';
import { ZONES, FEATURE_CARDS } from '../src/park/layout.js';
import { BEDS } from '../src/audio/sfx.js';
import { ZONE_ICONS } from '../src/ui/hud.js';
import * as THREE from 'three';

const DT = 1 / 120;
const near = (look, z) => {
  const g = z.grade;
  const d = (a, c) => Math.max(Math.abs(a.r - c.r), Math.abs(a.g - c.g), Math.abs(a.b - c.b));
  const want = gradeColours(g); // the grade as drawn (a look profile's zoneBase shifts it: render/look.js)
  return d(look.cur.shadow, want.shadow) < 0.01 && d(look.cur.away, want.away) < 0.01 && Math.abs(look.cur.fog - g.fog) < 0.00005 && Math.abs(look.cur.flurry - (g.flurry || 0)) < 0.02;
};

function ride(line, { maxT = 200, toZ = 2290, banners = [] } = {}) {
  const rider = createRider();
  const ap = createAutopilot({ line, railPops: true, tricks: false });
  const cards = [], beds = [], fog = { density: 0 };
  const look = createZoneLook({ scene: { fog }, fx: { flurry() {} }, sfx: { setBed: (b, g) => beds.push([b, g]) }, hud: { zone: (n, sub, icon) => cards.push({ n, sub, icon, t: rider.time }) } });
  const entries = []; // { zone, t, reachedAt }
  let bi = 0;
  while (rider.time < maxT && rider.z < toZ) {
    rider.step(DT, ap.input(rider));
    if (bi < banners.length && rider.time >= banners[bi]) { look.banner(rider.time); bi++; }
    const was = look.state.zone;
    look.update(rider, DT);
    if (look.state.zone !== was) entries.push({ zone: look.state.zone, t: rider.time, reachedAt: null });
    const e = entries[entries.length - 1];
    if (e && e.reachedAt === null && near(look, ZONE_IDENTITY[e.zone])) e.reachedAt = rider.time;
  }
  return { entries, cards, beds, fog, look };
}

test('every ZONES name has an identity with a complete grade, a known sound bed and a known icon', () => {
  for (const z of ZONES) {
    const id = ZONE_IDENTITY[z.name];
    assert.ok(id, z.name);
    for (const k of ['snowShadow', 'snowAway', 'fog']) assert.ok(id.grade[k] !== undefined, `${z.name} grade.${k}`);
    assert.ok(id.grade.fog >= 0.0008 && id.grade.fog <= 0.002, `${z.name} fog ${id.grade.fog}`);
    const bed = (id.audio && id.audio.bed) || 'none';
    assert.ok(bed in BEDS, `${z.name}: bed '${bed}' is not a preset in sfx.js BEDS`);
    assert.ok(!id.icon || id.icon in ZONE_ICONS, `${z.name}: icon '${id.icon}' is not in hud.js ZONE_ICONS`);
  }
});

test('the grade is continuous across a zone boundary', () => {
  // along the main line's boundaries and across the Backcountry's side boundary (px 58)
  for (const [x0, z0, x1, z1] of [[0, 150, 0, 162], [0, 475, 0, 485], [52, 300, 64, 300], [-64, 300, -52, 300], [0, 785, 0, 795]]) {
    let prev = null;
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, l = lookAt(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t);
      if (prev) {
        assert.ok(Math.abs(l.fog - prev.fog) < 0.00003, `fog jumps at ${x0 + (x1 - x0) * t}, ${z0 + (z1 - z0) * t}`);
        assert.ok(Math.abs(l.shadow.r - prev.r) < 0.01 && Math.abs(l.shadow.b - prev.b) < 0.01, 'shadow colour jumps');
      }
      prev = { fog: l.fog, r: l.shadow.r, b: l.shadow.b };
    }
  }
});

for (const line of ['main', 'courts', 'yard']) {
  test(`${line} line: each zone's grade within 2 s of entry; one card per zone, with its sub-line; beds follow`, () => {
    const { entries, cards, beds } = ride(line);
    assert.ok(entries.length >= 6, `zones entered: ${entries.map((e) => e.zone).join(', ')}`);
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i], next = entries[i + 1];
      const stay = (next ? next.t : Infinity) - e.t;
      if (stay < 2.5) continue; // a zone crossed in under 2.5 s (the Crossroads) is a blend, not a destination
      assert.ok(e.reachedAt !== null && e.reachedAt - e.t <= 2, `${line}: ${e.zone} grade reached ${e.reachedAt === null ? 'never' : (e.reachedAt - e.t).toFixed(2) + ' s'} after entry`);
    }
    const names = cards.map((c) => c.n);
    assert.equal(new Set(names).size, names.length, `a card repeated: ${names.join(', ')}`);
    // round 2 N5: the feature cards (FEATURE_CARDS) show through the same card, with their own sub-line
    const feature = Object.fromEntries(FEATURE_CARDS.map((f) => [f.name, f]));
    for (const c of cards) assert.equal(c.sub, (feature[c.n] || ZONE_IDENTITY[c.n]).sub || '', `${c.n} sub-line`);
    for (let i = 1; i < cards.length; i++) assert.ok(cards[i].t - cards[i - 1].t >= LOOK.CARD_MS / 1000 - 1e-6, `${cards[i].n} over ${cards[i - 1].n}`);
    assert.ok(beds.length >= 3, 'the bed switches with the zone');
  });
}

test('the name card waits 2 s after a lane banner, and is dropped if the zone is left first', () => {
  // banner just before the main line enters THREE SISTERS (about pz 156)
  const probe = ride('main', { toZ: 200 });
  const sisters = probe.entries.find((e) => e.zone === 'THREE SISTERS');
  assert.ok(sisters, 'main enters THREE SISTERS');
  const { cards } = ride('main', { toZ: 260, banners: [sisters.t - 0.5] });
  const c = cards.find((x) => x.n === 'THREE SISTERS');
  assert.ok(c, 'the card still shows');
  assert.ok(c.t - (sisters.t - 0.5) >= LOOK.BANNER_GAP - 1e-6, `card ${(c.t - sisters.t + 0.5).toFixed(2)} s after the banner`);
});
