// THREE LINES feature audit (coin, 9 Dec: "some just have random pipes or rails in the air ... if it's a feature in the shredders game, it must be
// functional"): every Peak Park feature is grounded or supported, has a collider, and a high rail has a kicker that feeds it.
// Tool: tools/threelines/featureaudit.mjs (report: tools/threelines/reports/featureaudit.md, before: featureaudit-before.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
process.env.JJ_MAP = 'threelines';
const TL = await import('../src/park/layout/threelines/index.js');
const BL = await import('../src/park/layout/threelines/build.js');
const { RECORDS } = await import('../src/park/layout/threelines/data/features.real.js');
const T = await import('../src/park/terrain.js');
const B = TL.BUILT;

test('FA1: the audit flags no Peak Park feature (float, buried, no collider, unfed high rail, junk kicker record, molder)', () => {
  const out = execFileSync(process.execPath, ['tools/threelines/featureaudit.mjs', 'peak', '--strict'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  const sum = JSON.parse(out.slice(0, out.indexOf('\n}') + 2));
  assert.equal(sum.flagged, 0, out.split('\n').filter((l) => /^[A-Z]{4,}/.test(l)).join('\n'));
  assert.ok(sum.features >= 230, `features ${sum.features}`);
});

test('FA2: the terrain molder Rail Platform 02 is not built; the lean kicker BCM_Left_Kicker01 is ridden', () => {
  assert.ok(BL.isMolder(RECORDS.find((r) => r.id === 'PEAK-go5847')));
  assert.ok(!B.VISUALS.some((v) => v.rec === 'PEAK-go5847'));
  const s = B.MESH_SURFACES.find((q) => q.id === 'PEAK-go796');
  assert.ok(s, 'go796 is a ride mesh');
  assert.ok(!B.VISUALS.some((v) => v.rec === 'PEAK-go796'));
});

test('FA3: ParkKickFeature08 (106) beside the hub stands on our snow as on Shredders\' (its lip under 3 m, not a 9 m wall)', () => {
  const k = B.KICKERS.find((q) => q.id === 'PEAK-go1100');
  assert.ok(k.H < 3.5, `H ${k.H}`);
  assert.ok(RECORDS.find((r) => r.id === 'PEAK-go1100').groundShift < -5);
});

test('FA4: the leg-less pipe go8158 is drawn as a tube with posts; Jump Takeoff 05 Large has a take-off along its ramp', () => {
  const q = B.RAILS.find((r) => r.id === 'PEAK-go8158');
  assert.equal(q.meshDrawn, false);
  const k = B.KICKERS.find((r) => r.id === 'PEAK-go7619');
  assert.ok(k.L > 10 && k.lip > 15 && k.lip < 40 && k.W < 20, JSON.stringify({ L: k.L, lip: k.lip, W: k.W }));
});

test('FA5: the rainbow go8395 is set down: its low end within 0.8 m of the snow', () => {
  const q = B.RAILS.find((r) => r.id === 'PEAK-go8395');
  const low = Math.min(...[q.pts[0], q.pts[q.pts.length - 1]].map((p) => p[2] - T.groundTopAt(p[0], p[1])));
  assert.ok(low < 0.8 && low > 0, `low end ${low}`);
});
