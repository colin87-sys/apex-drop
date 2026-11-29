// npm run budget -- [--tiers high,medium,low] [--ids ...|--set hero|gameplay|all] [--out file]
//                   [--fallback] [--strict]
// Renders shots on each tier with 63 remote riders where the shot asks for them and fails
// (exit 1) when any shot breaks budgets.json: GL draw calls and triangles across all passes,
// shader programs, zero console errors.
//
// Until WS4 / WS9 / WS10 replace the legacy course, riders and effects, their draws are
// reported separately ("legacy") and subtracted for the pass/fail decision unless --strict.
// --fallback also runs every shot with WEBGL_multi_draw disabled (BatchedMesh fallback path).

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { arg, captureShot, launch, openGame, PLAN_DIR, startServer } from './lib/harness.mjs';

const budgets = JSON.parse(readFileSync(path.join(PLAN_DIR, 'budgets.json'), 'utf8'));
const shots = JSON.parse(readFileSync(path.join(PLAN_DIR, 'shots.json'), 'utf8'));
const tiers = String(arg('tiers', 'high,medium,low')).split(',');
const set = arg('set', 'all');
let ids = arg('ids', '');
if (ids) ids = ids.split(',');
else if (set === 'hero') ids = shots.hero.map((s) => s.id);
else if (set === 'gameplay') ids = shots.gameplay.map((s) => s.id);
else ids = [...shots.hero, ...shots.gameplay].map((s) => s.id);
const strict = Boolean(arg('strict', false));
const fallback = Boolean(arg('fallback', false));
const outFile = arg('out', '/tmp/apex-budget.json');

const LEGACY = ['legacyCourse', 'legacyRiders', 'legacyFx'];

const { server, url } = await startServer();
const browser = await launch();
const report = { strict, tiers: {}, failures: [] };
try {
  for (const tier of tiers) {
    const lim = budgets.tiers[tier];
    for (const multiDraw of fallback ? [true, false] : [true]) {
      const key = multiDraw ? tier : `${tier}-fallback`;
      const g = await openGame(browser, { url, gfx: 'next', tier, multiDraw });
      report.tiers[key] = {};
      for (const id of ids) {
        const r = await captureShot(g.page, id, null);
        const b = r.stats.budget || {};
        let legacyCalls = 0;
        for (const c of LEGACY) if (b[c]) legacyCalls += b[c].main + b[c].shadow;
        let legacyTris = 0;
        for (const c of LEGACY) if (b[c]) legacyTris += b[c].tris;
        const calls = strict ? r.calls : r.calls - legacyCalls;
        const tris = strict ? r.tris : r.tris - legacyTris;
        const progs = r.stats.programs || 0;
        const row = { calls: r.calls, legacyCalls, gatedCalls: calls, tris: r.tris, gatedTris: tris, programs: progs, perCategory: b };
        const fails = [];
        if (calls > lim.drawCalls) fails.push(`calls ${calls} > ${lim.drawCalls}`);
        if (tris > lim.triangles) fails.push(`tris ${tris} > ${lim.triangles}`);
        if (strict && progs > lim.shaderPrograms) fails.push(`programs ${progs} > ${lim.shaderPrograms}`);
        row.fails = fails;
        report.tiers[key][id] = row;
        if (fails.length) report.failures.push(`${key} ${id}: ${fails.join(', ')}`);
        console.log(`${key.padEnd(15)} ${id.padEnd(12)} calls ${String(r.calls).padStart(4)} (legacy ${String(legacyCalls).padStart(4)}, gated ${String(calls).padStart(4)}/${lim.drawCalls})  tris ${Math.round(tris / 1000)}k/${lim.triangles / 1000}k  progs ${progs}${fails.length ? '  FAIL' : ''}`);
      }
      if (g.errors.length) report.failures.push(`${key}: ${g.errors.length} console errors: ${g.errors.slice(0, 3).join(' | ')}`);
      await g.page.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
writeFileSync(outFile, JSON.stringify(report, null, 2));
if (report.failures.length) {
  console.error(`BUDGET GATE FAILED (${report.failures.length}):\n` + report.failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log('BUDGET GATE PASSED');
}
console.log(`report: ${outFile}`);
