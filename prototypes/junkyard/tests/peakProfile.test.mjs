// PEAK PARK AAA look, WP0 (/mnt/project-files/aaa-peakpark/PLAN.md 2.1, 4/WP0): the profile switch, the identical-fields rule the tile worker relies on
// (it cannot see ?look=), the pure tables, powderAt against the game's surface rule, and one snow tile byte-identical under both profiles.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const src = (p) => new URL(`../src/${p}`, import.meta.url).href;
// a fresh process per map and query: look.js reads both once, at load
const run = (map, search, body) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e',
  `${search !== null ? `globalThis.location = { search: ${JSON.stringify(search)} };` : ''}
   const { LOOK, LOOK_PROFILES } = await import(${JSON.stringify(src('render/look.js'))});
   ${body}`], { env: { ...process.env, JJ_MAP: map }, maxBuffer: 1 << 26 }).toString());
const which = `process.stdout.write(JSON.stringify({ aaa: LOOK && LOOK.aaa ? Object.fromEntries(Object.entries(LOOK.aaa).map(([k, v]) => [k, !!v])) : null }));`;

test('PEAK_LOOK keeps every key the tile worker and the park read identical to Three Lines', () => {
  const r = run('peakpark', null, `const { THREELINES_LOOK: T, PEAK_LOOK: P } = LOOK_PROFILES; const out = {};
    for (const k of new Set([...Object.keys(T), ...Object.keys(P)])) if (k !== 'aaa') out[k] = JSON.stringify(T[k]) === JSON.stringify(P[k]);
    process.stdout.write(JSON.stringify(out));`);
  for (const k of ['palette', 'light', 'camera', 'zoneGrade', 'comp', 'rock', 'haze', 'snow', 'sky', 'backdrop']) assert.equal(r[k], true, k);
  assert.ok(Object.values(r).every(Boolean), JSON.stringify(r));
});

test('profile selection: Peak Park gets the AAA block, ?look=old takes it away, ?look=aaa puts it on the family, ?aaa= turns parts off', () => {
  assert.ok(run('peakpark', null, which).aaa?.snow);
  assert.ok(run('peakpark', '?map=peakpark', which).aaa?.grade);
  assert.equal(run('peakpark', '?look=old', which).aaa, null);
  assert.equal(run('maplepetrov', null, which).aaa, null);
  assert.equal(run('threelines', null, which).aaa, null);
  assert.ok(run('maplepetrov', '?look=aaa', which).aaa?.sky);
  assert.equal(run('glacier', '?look=aaa', which).aaa, null);
  const off = run('peakpark', '?aaa=-snow,-spray,-mountains', which).aaa;
  assert.deepEqual([off.snow, off.spray, off.mountains, off.sky, off.grade, off.deep, off.props], [false, false, false, true, true, true, true]);
  const none = run('peakpark', '?aaa=none', which).aaa;
  for (const p of ['sky', 'grade', 'snow', 'deep', 'spray', 'props', 'mountains']) assert.equal(none[p], false, p);
});

test('the peak tables are pure data and profile.js imports only them', async () => {
  const dir = new URL('../src/render/peak/tables/', import.meta.url);
  for (const f of fs.readdirSync(dir)) {
    const text = fs.readFileSync(new URL(f, dir), 'utf8');
    assert.ok(!/^\s*import\s/m.test(text), `${f} imports nothing`);
    const mod = await import(new URL(f, dir).href);
    for (const [k, v] of Object.entries(mod)) assert.deepEqual(JSON.parse(JSON.stringify(v)), v, `${f} ${k} is JSON data`);
  }
  const prof = fs.readFileSync(new URL('../src/render/peak/profile.js', import.meta.url), 'utf8');
  for (const m of prof.matchAll(/from '([^']+)'/g)) assert.match(m[1], /^\.\/tables\//);
});

test('powderAt agrees with surfaceAt (the game\'s groomed / deep rule) on Peak Park', () => {
  const r = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
    const L = await import(${JSON.stringify(src('park/layout.js'))});
    const { surfaceAt } = await import(${JSON.stringify(src('park/terrain.js'))});
    const { powderAt } = await import(${JSON.stringify(src('render/peak/powder.js'))});
    let n = 0, agree = 0, clearN = 0, clearAgree = 0; const o = {}, t = [0, 0];
    for (const [x, z] of L.LINES.peak.filter((_, i) => i % 6 === 0)) for (let dx = -90; dx <= 90; dx += 15) {
      const k = surfaceAt(x + dx, z); if (k === 'rock') continue;
      powderAt(x + dx, z, o); n++;
      const mine = o.groomed >= 0.5 ? 'groomed' : 'deep'; if (mine === k) agree++;
      L.SURFACE_MAP.at(x + dx, z, t);
      if (t[0] > 0.6 || t[0] < 0.38) { clearN++; if (mine === k) clearAgree++; }
      if (Math.abs(o.powder + o.groomed - 1) > 1e-9) throw new Error('weights');
    }
    process.stdout.write(JSON.stringify({ n, agree, clearN, clearAgree }));`], { env: { ...process.env, JJ_MAP: 'peakpark' } }).toString());
  assert.ok(r.n > 1000, JSON.stringify(r));
  assert.equal(r.clearAgree, r.clearN, 'away from the threshold band they agree everywhere');
  assert.ok(r.agree / r.n > 0.97, JSON.stringify(r));
});

test('one snow tile is byte-identical under the AAA profile and ?look=old', () => {
  const body = `const T = await import(${JSON.stringify(src('render/tilebuild.js'))}); const { createHash } = await import('node:crypto');
    const out = []; for (const [x, z] of [[0, -64], [-768, -640], [-512, -1280]]) { const a = T.runToEnd(T.buildTile(x, z)); const h = createHash('sha1');
      for (const k of ['position', 'normal', 'groom', 'ao', 'surface', 'index']) if (a[k]) h.update(Buffer.from(a[k].buffer, a[k].byteOffset, a[k].byteLength)); out.push(h.digest('hex')); }
    process.stdout.write(JSON.stringify({ aaa: !!LOOK.aaa, out }));`;
  const a = run('peakpark', null, body), b = run('peakpark', '?look=old', body);
  assert.equal(a.aaa, true); assert.equal(b.aaa, false);
  assert.deepEqual(a.out, b.out);
});

test('WP0 stubs: identity grade, deep-snow fallback is the old binary sink', async () => {
  const { gradeGLSL } = await import(src('render/peak/grade.js'));
  assert.match(gradeGLSL({ identity: true }), /return c;/);
  assert.match(gradeGLSL({ identity: false, knee: 0.55 }), /jjGrade/);
  const { createDeepSnow } = await import(src('render/peak/deepSnow.js'));
  const f = createDeepSnow({ lift: 0.7 });
  let o; for (let i = 0; i < 60; i++) o = f.step({ dt: 1 / 60, d: 1, mode: 'RIDE' });
  assert.ok(Math.abs(o.sink - 0.1) < 1e-9);
  o = f.step({ dt: 1 / 60, d: 0, mode: 'RIDE' }); assert.ok(Math.abs(o.sink - (0.1 - 0.7 / 60)) < 1e-9);
  o = f.step({ dt: 1 / 60, d: 1, mode: 'AIR', airTime: 0.1 }); assert.equal(o.sink, 0);
});
