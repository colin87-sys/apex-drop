// Look plan L3 (junkyard-proto/v2-look/FABLE-RIDER-AND-TRAIL-LOOK-PLAN.md, section 2.1): every skin meets the palette
// rules numerically. Primary: saturation 0.75 or more, relative luminance 0.12 to 0.60 (it separates from sunlit
// snow), hue outside the snow shadow's 195 to 265 degrees. Secondary: 90 degrees or more from the primary, same hue
// exclusion. Accent: saturated, and like every skin colour at least GOLD_HUE_MIN degrees from the reserved gold.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SKINS, DEFAULT_SKIN, GOLD, GOLD_HUE_MIN, hsv, luminance, hueDist, riderColours, paintColours } from '../src/render/skins.js';
import { PAINT } from '../src/config.js';

const inShadowHues = (h) => h >= 195 && h <= 265;
const gold = hsv(GOLD)[0];

for (const [key, s] of Object.entries(SKINS)) {
  test(`skin ${s.name}: the palette rules`, () => {
    const [ph, ps] = hsv(s.primary), [sh, ss] = hsv(s.secondary), [ah, as] = hsv(s.accent);
    assert.ok(ps >= 0.75, `primary saturation ${ps.toFixed(2)}`);
    const L = luminance(s.primary);
    assert.ok(L >= 0.12 && L <= 0.60, `primary luminance ${L.toFixed(3)}`);
    assert.ok(!inShadowHues(ph), `primary hue ${ph.toFixed(0)} is a snow-shadow hue`);
    assert.ok(ss >= 0.75, `secondary saturation ${ss.toFixed(2)}`);
    assert.ok(hueDist(ph, sh) >= 90, `secondary ${hueDist(ph, sh).toFixed(0)} degrees from the primary`);
    assert.ok(!inShadowHues(sh), `secondary hue ${sh.toFixed(0)} is a snow-shadow hue`);
    assert.ok(as >= 0.75, `accent saturation ${as.toFixed(2)}`);
    for (const [n, h] of [['primary', ph], ['secondary', sh], ['accent', ah]]) assert.ok(hueDist(h, gold) >= GOLD_HUE_MIN, `${key} ${n} is ${hueDist(h, gold).toFixed(1)} degrees from gold`);
  });
}

test('the rider wears the skin: jacket primary, trousers secondary, gloves and the board base in the accent; no cream', () => {
  const s = SKINS[DEFAULT_SKIN], c = riderColours(s);
  assert.equal(c.hoodie, s.primary);
  assert.equal(c.pants, s.secondary);
  assert.equal(c.glove, s.accent);
  assert.equal(c.board.base, s.accent);
  for (const [k, v] of Object.entries(c)) if (typeof v === 'string') assert.ok(hsv(v)[1] > 0.12 || hsv(v)[2] < 0.35, `${k} ${v} is a white, cream or grey block`);
});

test('the paint slots are the skin, and the default paint matches the default skin', () => {
  const s = SKINS[DEFAULT_SKIN];
  assert.deepEqual(paintColours(s), [s.primary, s.secondary, s.accent]);
  assert.deepEqual(PAINT.DEFAULT.slice(0, 3), paintColours(s));
  for (const h of Object.values(PAINT.LANE)) assert.ok(hueDist(hsv(h)[0], gold) >= GOLD_HUE_MIN, `zone paint ${h} is not gold`);
});
