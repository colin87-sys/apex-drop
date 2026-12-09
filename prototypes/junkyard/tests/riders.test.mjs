// The rider select's roster and save (src/ui/riders.js) and the five riders' colours (RIDER_SKINS, src/render/skins.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RIDERS, DEFAULT_RIDER, RIDER_KEY, loadRider, saveRider, hasPicked, stepRider, riderById } from '../src/ui/riders.js';
import { RIDER_SKINS, SKINS, DEFAULT_SKIN, GOLD, GOLD_HUE_MIN, hsv, luminance, hueDist, skinOf, riderColours } from '../src/render/skins.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };

test('five riders, each with a name, a tag, a line, an accent, a skin and its two assets on disk', () => {
  assert.deepEqual(RIDERS.map((r) => r.id), ['kai', 'mia', 'dane', 'luna', 'freya']);
  for (const r of RIDERS) {
    assert.ok(r.name && r.tag && r.line.length > 20 && r.line.length < 110, r.id);
    assert.match(r.accent, /^#[0-9A-F]{6}$/i);
    assert.equal(skinOf(r.skin), RIDER_SKINS[r.id]);
    for (const f of [r.face, r.preview]) {
      const p = path.join(here, '..', 'public', f);
      assert.ok(existsSync(p), p);
      assert.ok(statSync(p).size < 600 * 1024, `${f} stays small for phones`);
    }
  }
});

test('the save: default Kai, a pick is kept, an unknown id or broken storage falls back', () => {
  const s = mem();
  assert.equal(loadRider(s), DEFAULT_RIDER);
  assert.equal(hasPicked(s), false);
  assert.equal(saveRider('luna', s), true);
  assert.equal(loadRider(s), 'luna');
  assert.equal(hasPicked(s), true);
  assert.equal(saveRider('nobody', s), false);
  s.setItem(RIDER_KEY, 'nobody');
  assert.equal(loadRider(s), DEFAULT_RIDER);
  const broken = { getItem() { throw new Error('private'); }, setItem() { throw new Error('private'); } };
  assert.equal(loadRider(broken), DEFAULT_RIDER);
  assert.equal(saveRider('mia', broken), false);
});

test('stepping wraps both ways', () => {
  assert.equal(stepRider('kai', -1), 'freya');
  assert.equal(stepRider('freya', 1), 'kai');
  assert.equal(stepRider('mia', 2), 'luna');
  assert.equal(riderById('x'), null);
});

test('Kai is the default skin: picking him leaves the game looking exactly as before', () => {
  const k = RIDER_SKINS.kai, m = SKINS[DEFAULT_SKIN];
  assert.deepEqual([k.primary, k.secondary, k.accent], [m.primary, m.secondary, m.accent]);
  assert.equal(skinOf(null), SKINS[DEFAULT_SKIN]);
});

const gold = hsv(GOLD)[0];
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
for (const [id, s] of Object.entries(RIDER_SKINS)) {
  test(`rider ${s.name}: the palette rules, with its named exceptions`, () => {
    const ex = s.except || [];
    const [ph, ps] = hsv(s.primary), [sh, ss] = hsv(s.secondary), [ah, as] = hsv(s.accent);
    assert.ok(ps >= 0.75, `primary saturation ${ps}`);
    const L = luminance(s.primary);
    assert.ok(L >= 0.12 && L <= 0.6, `primary luminance ${L}`);
    if (ex.includes('shadowHue')) assert.ok(contrast(s.primary, '#93A9E6') >= 2, `${id} primary separates from the snow shadow by value`);
    else assert.ok(!(ph >= 195 && ph <= 265), `primary hue ${ph}`);
    if (!ex.includes('secondary')) {
      assert.ok(ss >= 0.75, `secondary saturation ${ss}`);
      assert.ok(hueDist(ph, sh) >= 90, 'secondary hue distance');
      assert.ok(!(sh >= 195 && sh <= 265), `secondary hue ${sh}`);
    }
    assert.ok(as >= 0.75, `accent saturation ${as}`);
    for (const [n, h, sat] of [['primary', ph, ps], ['secondary', sh, ss], ['accent', ah, as]]) if (sat > 0.2) assert.ok(hueDist(h, gold) >= GOLD_HUE_MIN, `${id} ${n} is near gold`);
    const c = riderColours(s);
    assert.equal(c.hoodie, s.primary);
    assert.equal(c.pants, s.secondary);
  });
}
