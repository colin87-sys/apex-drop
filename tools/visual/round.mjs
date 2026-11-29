// node tools/visual/round.mjs --ws WS1-sky --round 3 --out /home/user/aaa-rounds/WS1-sky/round-03 [--contact]
//
// Runs everything the lead needs for one critic round of one piece, from the current worktree:
//   1. npm test
//   2. hero + gameplay shots on tier high (PNG), budget gate on high and medium
//   3. side-by-side sheets for every crop of the piece (compare.py)
//   4. optional temporal contact sheet
// and writes <out>/manifest.json listing every image and number. Exit code 0 even on a failed
// gate: read manifest.gate.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { arg, captureShot, launch, openGame, PLAN_DIR, ROOT, startServer } from './lib/harness.mjs';

const ws = arg('ws');
const round = Number(arg('round', 1));
const out = path.resolve(arg('out', `/home/user/aaa-rounds/${ws}/round-${String(round).padStart(2, '0')}`));
const wantContact = Boolean(arg('contact', false));
const pieces = JSON.parse(readFileSync(path.join(PLAN_DIR, 'pieces.json'), 'utf8'));
const crops = JSON.parse(readFileSync(path.join(PLAN_DIR, 'targets/crops.json'), 'utf8'));
const budgets = JSON.parse(readFileSync(path.join(PLAN_DIR, 'budgets.json'), 'utf8'));
const piece = pieces[ws];
if (!piece) throw new Error(`unknown piece ${ws}`);
mkdirSync(out, { recursive: true });

const manifest = { ws, round, piece: piece.name, focus: piece.focus, out, gate: { pass: true, failures: [] }, sheets: [], gameplay: [], heroFull: [], budget: {}, compare: {} };
const fail = (m) => {
  manifest.gate.pass = false;
  manifest.gate.failures.push(m);
};
manifest.commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT }).toString().trim();
const dirty = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT }).toString().trim();
if (dirty) manifest.dirty = dirty.split('\n').slice(0, 20);

// 1. tests
const t = spawnSync('npm', ['test', '--silent'], { cwd: ROOT, encoding: 'utf8' });
const passLine = (t.stdout || '').match(/# pass (\d+)/);
const failLine = (t.stdout || '').match(/# fail (\d+)/);
manifest.tests = { pass: passLine ? +passLine[1] : 0, fail: failLine ? +failLine[1] : -1 };
if (t.status !== 0 || (failLine && +failLine[1] > 0)) fail(`npm test failed: ${manifest.tests.fail} failing`);

// 2. shots + budget
const heroIds = [...new Set(Object.keys(piece.crops).map((tn) => crops[tn].shot))];
const ids = [...heroIds, ...piece.gameplay];
const LEGACY = ['legacyCourse', 'legacyRiders', 'legacyFx'];
const { server, url } = await startServer();
const browser = await launch();
try {
  for (const tier of ['high', 'medium']) {
    const lim = budgets.tiers[tier];
    const g = await openGame(browser, { url, gfx: 'next', tier });
    manifest.budget[tier] = {};
    for (const id of ids) {
      const file = tier === 'high' ? path.join(out, `${id}.png`) : null;
      let r;
      try {
        r = await captureShot(g.page, id, file);
      } catch (e) {
        fail(`${tier} ${id}: shot threw ${String(e.message || e).slice(0, 300)}`);
        continue;
      }
      const b = r.stats.budget || {};
      let lc = 0;
      let lt = 0;
      for (const c of LEGACY) if (b[c]) { lc += b[c].main + b[c].shadow; lt += b[c].tris; }
      const row = { calls: r.calls, legacyCalls: lc, gatedCalls: r.calls - lc, tris: r.tris, gatedTris: r.tris - lt, programs: r.stats.programs, perCategory: b };
      manifest.budget[tier][id] = row;
      if (row.gatedCalls > lim.drawCalls) fail(`${tier} ${id}: ${row.gatedCalls} draw calls (non-legacy) > ${lim.drawCalls}`);
      if (row.gatedTris > lim.triangles) fail(`${tier} ${id}: ${row.gatedTris} triangles > ${lim.triangles}`);
      if (tier === 'high' && file) {
        if (heroIds.includes(id)) manifest.heroFull.push(file);
        else manifest.gameplay.push(file);
      }
    }
    if (g.errors.length) fail(`${tier}: ${g.errors.length} console errors: ${g.errors.slice(0, 4).join(' | ')}`);
    await g.page.close();
  }
} finally {
  await browser.close();
  await server.close();
}

// 3. compare sheets
for (const [tn, list] of Object.entries(piece.crops)) {
  const shot = crops[tn].shot;
  const ours = path.join(out, `${shot}.png`);
  if (!existsSync(ours)) continue;
  const cdir = path.join(out, 'cmp', tn);
  try {
    execFileSync('python3', [path.join(ROOT, 'tools/visual/compare.py'), '--target', tn, '--ours', ours, '--out', cdir, '--crops', list.join(',')], { encoding: 'utf8' });
    const res = JSON.parse(readFileSync(path.join(cdir, 'compare.json'), 'utf8'));
    for (const c of list) {
      manifest.sheets.push({ target: tn, crop: c, sheet: path.join(cdir, `${c}_sheet.png`), targetCrop: path.join(cdir, `${c}_target.png`), oursCrop: path.join(cdir, `${c}_ours.png`) });
      manifest.compare[`${tn}/${c}`] = res[c];
    }
  } catch (e) {
    fail(`compare ${tn}: ${String(e.message).slice(0, 200)}`);
  }
}

// 4. temporal
if (wantContact && piece.temporal) {
  const cdir = path.join(out, 'contact');
  const r = spawnSync('node', [path.join(ROOT, 'tools/visual/contact.mjs'), '--id', piece.temporal, '--out', cdir], { cwd: ROOT, encoding: 'utf8' });
  if (r.status === 0) manifest.contact = path.join(cdir, 'contact.png');
  else fail(`contact sheet failed: ${(r.stderr || '').slice(0, 300)}`);
}

writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
const hb = manifest.budget.high || {};
console.log(JSON.stringify({
  gate: manifest.gate,
  commit: manifest.commit,
  dirty: Boolean(manifest.dirty),
  tests: manifest.tests,
  maxGatedCallsHigh: Math.max(0, ...Object.values(hb).map((r) => r.gatedCalls)),
  maxGatedCallsMedium: Math.max(0, ...Object.values(manifest.budget.medium || {}).map((r) => r.gatedCalls)),
  manifest: path.join(out, 'manifest.json'),
}, null, 1));
