// Zone identity (junkyard-proto/v2-zones/FABLE-ZONE-THEMES-PLAN.md, stage Z0, section 6.2), modelled on
// laneIdentity.test.mjs. A ratchet: it asserts the row ZONE_RATCHET[ZONE_RATCHET_STAGE] of src/park/layout/identity.js,
// which starts at today's layout as a floor. Each stage of the plan (Z1, Z3, Z4) moves the stage one row on, so the
// floors only rise. `node tools/zone-report.mjs` prints the whole picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/park/layout.js';
import { ZONE_IDENTITY, SKINS, DEFAULT_GRADE, ZONE_RATCHET, ZONE_RATCHET_STAGES, ZONE_RATCHET_STAGE, ISLANDS } from '../src/park/layout/identity.js';
import { zoneAt, zoneBlend, skinOf, ZONE_BLEND } from '../src/park/zones.js';
import { zoneSignatures, touchingZones, cosineOf } from './zonestats.mjs';

const row = ZONE_RATCHET[ZONE_RATCHET_STAGE];
const sig = zoneSignatures();

test('zone identity: every zone has a whole card', () => {
  assert.deepEqual(Object.keys(ZONE_IDENTITY).sort(), L.ZONES.map((z) => z.name).sort(), 'one card per name in ZONES');
  const keys = new Set();
  for (const [name, c] of Object.entries(ZONE_IDENTITY)) {
    assert.ok(c.key && !keys.has(c.key), `${name}: a unique key`); keys.add(c.key);
    for (const f of ['theme', 'sub', 'icon']) assert.equal(typeof c[f], 'string', `${name}: ${f}`);
    assert.ok(SKINS[c.skin], `${name}: skin ${c.skin}`);
    for (const f of Object.keys(DEFAULT_GRADE)) assert.ok(c.grade[f] !== undefined, `${name}: grade.${f}`);
    assert.ok(c.grade.fog >= 0.0008 && c.grade.fog <= 0.0022, `${name}: fog ${c.grade.fog} stays near today's 0.0014`);
    assert.ok(c.grade.flurry >= 0 && c.grade.flurry <= 1, `${name}: flurry`);
    for (const col of ['snowShadow', 'snowAway']) assert.match(c.grade[col], /^#[0-9A-F]{6}$/i, `${name}: ${col}`);
    for (const k of ['natural', 'builtSnow', 'steel']) {
      const [lo, hi] = c.mix[k];
      assert.ok(lo >= 0 && hi <= 1 && lo <= hi, `${name}: mix.${k}`);
    }
    assert.ok(c.mix.natural[0] + c.mix.builtSnow[0] + c.mix.steel[0] <= 1 + 1e-9, `${name}: the mix floors fit in 1`);
    assert.ok(c.mix.natural[1] + c.mix.builtSnow[1] + c.mix.steel[1] >= 1 - 1e-9, `${name}: the mix caps reach 1`);
    assert.ok(Array.isArray(c.kit.trees) && typeof c.kit.minTreesPerHa === 'number' && Array.isArray(c.islands), `${name}: kit and islands`);
    assert.ok(c.audio && 'bed' in c.audio, `${name}: audio`);
  }
});

test('zone identity: every island lies in its own zone and the ids are unique', () => {
  const ids = new Set();
  for (const i of ISLANDS) {
    assert.ok(!ids.has(i.id), `island ${i.id} twice`); ids.add(i.id);
    const [x0, x1, z0, z1] = i.box;
    assert.ok(x0 < x1 && z0 < z1, `${i.id}: box`);
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1 - 0.01], [x1, z1 - 0.01]]) assert.equal(zoneAt(x, z)?.name, i.zone, `${i.id}: corner (${x}, ${z}) outside ${i.zone}`);
  }
});

test('zone identity: zoneAt, zoneBlend and skinOf', () => {
  assert.equal(zoneAt(115, 300).name, 'BACKCOUNTRY');
  assert.equal(zoneAt(115, 300).sub, ZONE_IDENTITY.BACKCOUNTRY.sub);
  assert.equal(zoneAt(0, -100), null);
  // deep in a zone: no blend; on a boundary: half and half, from either side
  assert.deepEqual([zoneBlend(115, 300).b.name, zoneBlend(115, 300).w], ['BACKCOUNTRY', 0]);
  // the Sisters / Backcountry boundary (px 44 since zone themes Z3b moved it onto the spur's far side)
  const B = L.ZONES.find((z) => z.name === 'BACKCOUNTRY').px[0];
  const l = zoneBlend(B - 0.1, 300), r = zoneBlend(B + 0.1, 300);
  assert.equal(l.a.name, 'THREE SISTERS'); assert.equal(l.b.name, 'BACKCOUNTRY');
  assert.equal(r.a.name, 'BACKCOUNTRY'); assert.equal(r.b.name, 'THREE SISTERS');
  assert.ok(Math.abs(l.w - 0.5) < 0.01 && Math.abs(r.w - 0.5) < 0.01, `w ${l.w} ${r.w}`);
  const mid = zoneBlend(B + ZONE_BLEND / 2, 300);
  assert.ok(Math.abs(mid.w - 0.25) < 0.01, `w ${mid.w} half way in`);
  assert.equal(zoneBlend(B + ZONE_BLEND + 1, 300).w, 0);
  // continuity of the blended weight of a zone across a boundary
  const wOf = (bl, name) => (bl.a.name === name ? 1 - bl.w : 0) + (bl.b.name === name && bl.b !== bl.a ? bl.w : 0);
  for (let x = B - 28; x < B + 32; x += 0.5) {
    const d = Math.abs(wOf(zoneBlend(x + 0.5, 300), 'BACKCOUNTRY') - wOf(zoneBlend(x, 300), 'BACKCOUNTRY'));
    assert.ok(d < 0.02, `BACKCOUNTRY's weight jumps by ${d.toFixed(3)} at px ${x}`);
  }
  assert.equal(skinOf({}), 'park');
  assert.equal(skinOf({ skin: 'natural' }), 'natural');
});

test('zone identity: the ratchet only tightens', () => {
  for (let i = 1; i < ZONE_RATCHET_STAGES.length; i++) {
    const a = ZONE_RATCHET[ZONE_RATCHET_STAGES[i - 1]], b = ZONE_RATCHET[ZONE_RATCHET_STAGES[i]], st = ZONE_RATCHET_STAGES[i];
    if (a.maxCosine != null) assert.ok(b.maxCosine != null && b.maxCosine <= a.maxCosine, `${st}: cosine limit loosened`);
    if (a.minTreesFromKit) assert.ok(b.minTreesFromKit, `${st}: the kit's tree floor dropped`);
    for (const [zone, z] of Object.entries(a.zones)) {
      const n = b.zones[zone];
      assert.ok(n, `${st}: ${zone} dropped`);
      for (const f of ['natural', 'treesPerHa', 'rocks', 'verbs']) if (z[f] != null) assert.ok(n[f] >= z[f], `${st}: ${zone} ${f} lowered`);
      if (z.parkKickers != null) assert.ok(n.parkKickers <= z.parkKickers, `${st}: ${zone} parkKickers raised`);
      if (z.kickers != null) assert.ok(n.kickers != null && n.kickers <= z.kickers, `${st}: ${zone} kickers raised`);
    }
  }
});

for (const [zone, z] of Object.entries(row.zones)) {
  test(`zone identity: ${zone} within ratchet ${ZONE_RATCHET_STAGE}`, () => {
    const s = sig[zone];
    const bad = [];
    if (z.natural != null && s.share.natural < z.natural - 1e-9) bad.push(`natural ${s.share.natural.toFixed(2)} < ${z.natural}`);
    if (z.parkKickers != null && s.parkKickers > z.parkKickers) bad.push(`park-skin kickers ${s.parkKickers} > ${z.parkKickers}`);
    if (z.treesPerHa != null && s.treesPerHa < z.treesPerHa) bad.push(`trees per ha ${s.treesPerHa.toFixed(1)} < ${z.treesPerHa}`);
    if (z.rocks != null && s.rocks < z.rocks) bad.push(`rocks ${s.rocks} < ${z.rocks}`);
    const kick = s.kickers.S + s.kickers.M + s.kickers.L + s.kickers.XL;
    if (z.kickers != null && kick > z.kickers) bad.push(`kickers ${kick} > ${z.kickers}`);
    if (z.verbs != null && s.verbs.size < z.verbs) bad.push(`verbs ${[...s.verbs].join(' ')} (${s.verbs.size} < ${z.verbs})`);
    console.log(`${zone}: natural ${s.share.natural.toFixed(2)}, park-skin kickers ${s.parkKickers}, trees ${s.trees} (${s.treesPerHa.toFixed(1)}/ha), rocks ${s.rocks}, verbs ${[...s.verbs].sort().join(' ')}`);
    assert.deepEqual(bad, []);
  });
}

test(`zone identity: zones meet their kit's tree floor${row.minTreesFromKit ? '' : ' (from a later stage)'}`, { skip: row.minTreesFromKit ? false : `from a later ratchet stage than ${ZONE_RATCHET_STAGE}` }, () => {
  const bad = [];
  for (const s of Object.values(sig)) if (s.card.kit.trees.length && s.treesPerHa < s.card.kit.minTreesPerHa) bad.push(`${s.name} ${s.treesPerHa.toFixed(1)} < ${s.card.kit.minTreesPerHa}`);
  assert.deepEqual(bad, []);
});

test(`zone identity: touching zones differ${row.maxCosine == null ? ' (printed, no limit yet)' : ` (cosine at most ${row.maxCosine})`}`, () => {
  const bad = [];
  for (const [a, b] of touchingZones()) {
    const c = cosineOf(sig[a].vector, sig[b].vector);
    if (row.maxCosine != null && c > row.maxCosine + 1e-9) bad.push(`${a} ~ ${b} ${c.toFixed(2)}`);
  }
  assert.deepEqual(bad, []);
});

test(`zone identity: every zone within its mix bands${row.mixBands ? '' : ' (from a later stage)'}`, { skip: row.mixBands ? false : `from a later ratchet stage than ${ZONE_RATCHET_STAGE}` }, () => {
  const bad = [];
  for (const s of Object.values(sig)) for (const [k, [lo, hi]] of Object.entries(s.card.mix)) if (s.share[k] < lo - 1e-9 || s.share[k] > hi + 1e-9) bad.push(`${s.name} ${k} ${s.share[k].toFixed(2)} not in ${lo}-${hi}`);
  assert.deepEqual(bad, []);
});
