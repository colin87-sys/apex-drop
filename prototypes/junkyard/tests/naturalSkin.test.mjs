// Zone themes Z3a (junkyard-proto/v2-zones/FABLE-ZONE-THEMES-PLAN.md, 2.2 and 6.1): the natural skin. A kicker with
// `skin: 'natural'` keeps its ramp, lip and back face; only its outer edges fall away over SKINS.natural.sideFall m
// (a drift) instead of 0.6 m, and it is drawn with no paint and no flags. Ridden on twin fixtures on the bare lane
// (tests/fixtures/natural-fixture.js) for the shapes, and ridden with each skin in turn at the same spot
// (tests/fixtures/natural-ride.mjs): same lip height, air within 0.05 s, and a rider coming at the soft shoulder from
// the side is not thrown off it any harder than off the park skin's crisp side.
process.env.JJ_BARE_LANE = '1';
const { FIXTURE_KICKERS, NATURAL_TWINS } = await import('./fixtures/natural-fixture.js');
globalThis.JJ_FIXTURE_KICKERS = FIXTURE_KICKERS;

const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const L = await import('../src/park/layout.js');
const T = await import('../src/park/terrain.js');
const { SKINS } = await import('../src/park/layout/identity.js');
const { COLLIDERS } = await import('../src/park/colliders.js');

test('natural skin: the fixture is in the layout, and no park feature is marked natural yet', () => {
  for (const k of FIXTURE_KICKERS) assert.ok(L.KICKERS.find((q) => q.id === k.id), k.id);
  // (the park's own features take the skin from stage Z3b on; until then the park is unchanged)
  assert.deepEqual(L.KICKERS.filter((k) => k.skin && k.zone !== 'fixture').map((k) => k.id), []);
});

test('natural skin: the same ramp and lip inside the width, a soft shoulder outside it', () => {
  const fall = SKINS.natural.sideFall;
  for (const { park: p, natural: n } of NATURAL_TWINS) {
    const s = L.kickerSpan(n);
    // inside the width (and on the back face) the shapes are the same
    for (let du = -n.W / 2; du <= n.W / 2 + 1e-9; du += 0.5) {
      for (let z = s.z0; z <= s.lip + n.H; z += 0.25) {
        const hp = T.shapeInfo(p.c[0] + du, z).h, hn = T.shapeInfo(n.c[0] + du, z).h;
        assert.ok(Math.abs(hp - hn) < 1e-9, `${n.id} at du ${du}, pz ${z}: ${hn} against ${hp}`);
      }
    }
    assert.ok(Math.abs(T.shapeInfo(n.c[0], s.lip).h - n.H) < 1e-6, `${n.id}: lip height`);
    // outside it: the park twin is gone 0.6 m out, the natural one falls away over `fall` m, monotonically
    const zl = s.lip - 0.2;
    assert.equal(T.shapeInfo(p.c[0] + p.W / 2 + 0.7, zl).h, 0);
    const out = [0.3, 0.8, 1.2, 1.6, 1.9].map((d) => T.shapeInfo(n.c[0] + n.W / 2 + d, zl).h);
    assert.ok(out[1] > 0.2 * out[0] && out[3] > 0, `${n.id}: the shoulder ${out.map((v) => v.toFixed(2)).join(' ')}`);
    for (let i = 1; i < out.length; i++) assert.ok(out[i] <= out[i - 1] + 1e-9, `${n.id}: the shoulder rises outward`);
    assert.equal(T.shapeInfo(n.c[0] + n.W / 2 + fall + 0.05, zl).h, 0, `${n.id}: nothing beyond ${fall} m`);
  }
});

// the rides: the right-hand kicker of each pair with each skin in turn, at the same spot (natural-ride.mjs)
const { execFileSync } = await import('node:child_process');
const rideWith = (skin) => JSON.parse(execFileSync(process.execPath, [new URL('./fixtures/natural-ride.mjs', import.meta.url).pathname, skin], { encoding: 'utf8' }));
const RIDES = { park: rideWith('park'), natural: rideWith('natural') };

test('natural skin: ridden straight, the same take-off and air (within 0.05 s) as with the park skin', () => {
  for (const { natural: n } of NATURAL_TWINS) {
    RIDES.park[n.id].straight.forEach((a, i) => {
      const b = RIDES.natural[n.id].straight[i];
      assert.equal(a.air == null, b.air == null, `${n.id} at ${a.v} m/s: lands with one skin only`);
      if (a.air == null) return; // (the 2.6 m stump at 20 m/s flies past the fixture's 8 s with both skins)
      assert.ok(Math.abs(a.air - b.air) <= 0.05, `${n.id} at ${a.v} m/s: air ${b.air.toFixed(2)} s against ${a.air.toFixed(2)} s`);
      assert.ok(Math.abs(a.vy - b.vy) < 0.2, `${n.id} at ${a.v} m/s: vy ${b.vy.toFixed(2)} against ${a.vy.toFixed(2)}`);
    });
  }
});

// Crossing the kicker from the side (30 to 75 degrees, below, at and just past the lip, 8 to 16 m/s). The park skin's
// crisp 0.6 m side is a step the rider is stopped by; the natural shoulder is snow the rider rides over, so a fast
// crossing at the lip pops off its crest as off a roller (an unnamed terrain air, up to about 7 m/s up). What must not
// happen: a respawn, ending up under the snow, a launch off the lip itself (named after the kicker) harder than with
// the park skin, or a pop harder than SIDE_POP.
const SIDE_POP = 7.5; // m/s up: the park skin's own side crossings of the 2.6 m stump reach 7.2
test('natural skin: from the side, no climb onto the lip and no launch harder than the park skin\'s', () => {
  const bad = [];
  for (const { natural: n } of NATURAL_TWINS) {
    const a = RIDES.park[n.id].side, b = RIDES.natural[n.id].side;
    console.log(`${n.id}: hardest side take-off ${b.worst.toFixed(1)} m/s up (park skin ${a.worst.toFixed(1)}), off the lip ${b.named.toFixed(1)} (park skin ${a.named.toFixed(1)}); ${JSON.stringify(b.worstAt)}`);
    bad.push(...b.bad.map((m) => `${n.id} ${m}`));
    if (b.named > a.named + 0.5) bad.push(`${n.id}: launched off the lip from the side at ${b.named.toFixed(1)} m/s against ${a.named.toFixed(1)}`);
    if (b.worst > SIDE_POP) bad.push(`${n.id}: side pop ${b.worst.toFixed(1)} m/s`);
  }
  assert.deepEqual([...new Set(bad)].slice(0, 12), []);
});

test('natural skin: no lip flags on a natural kicker', () => {
  const flags = COLLIDERS.filter((c) => /^FLAG-/.test(c.id)).map((c) => c.id);
  for (const { park: p, natural: n } of NATURAL_TWINS) {
    if (p.H >= 2.5 && p.W >= 5) assert.ok(flags.some((f) => f.startsWith(`FLAG-${p.id}`)), `${p.id} has its flags`);
    assert.ok(!flags.some((f) => f.startsWith(`FLAG-${n.id}`)), `${n.id} has no flags`);
  }
});
