// Parity report generator: runs every parity row (tools/glacier/parity*.mjs) and writes JSON and markdown, per-grade counts and
// every deviation, honestly (nothing is left out, nothing is re-toleranced).
//   node tools/glacier/parity-report.mjs [--out /path/dir] [--write-known]
// --write-known rewrites tests/fixtures/glacier-known-parity-failures.json from the current failures (review the diff before committing).
import fs from 'node:fs';
import path from 'node:path';
import { runParity, SPEC } from './parity.mjs';

const arg = (n, d = null) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
const out = path.resolve(arg('out', '/mnt/project-files/glacier-faithful/build'));
const KNOWN = new URL('../../tests/fixtures/glacier-known-parity-failures.json', import.meta.url);

import { CAUSES, causeOf, keyOf } from './parity-causes.mjs';
const { rows, summary, manifest } = await runParity();
const failed = rows.filter((r) => r.gated && !r.pass);

// counts per grade and status against the spec
const byGrade = {};
for (const m of manifest) { const k = `${m.cls}/${m.grade}`; (byGrade[k] ||= { spec: 0, built: 0, marker: 0, notBuilt: 0, duplicate: 0, hidden: 0, approx: 0 }); const c = byGrade[k]; c.spec++; if (m.status === 'built') c.built++; else if (m.status === 'marker') c.marker++; else if (m.status === 'not built') c.notBuilt++; else if (m.status === 'duplicate') c.duplicate++; else if (m.status === 'hidden') c.hidden++; if (m.approx) c.approx++; }
const tier = { 'built exact': 0, 'built derived': 0, 'built placeholder (approx)': 0, 'marker only': 0, 'not built': 0, 'duplicate': 0 };
for (const m of manifest) {
  if (m.status === 'built') tier[m.grade === 'EXACT' ? 'built exact' : (m.grade === 'DERIVED' ? 'built derived' : 'built placeholder (approx)')]++;
  else if (m.status === 'marker') tier['marker only']++; else if (m.status === 'not built') tier['not built']++; else if (m.status === 'duplicate') tier.duplicate++;
}
const stamp = { generated: new Date().toISOString(), spec_version: SPEC.version, rows: rows.length, gated_rows: rows.filter((r) => r.gated).length, failed: failed.length };
const json = { stamp, tiers: tier, byGrade, byCheck: summary.byCheck, failures: failed.map((r) => ({ key: keyOf(r), id: r.id, cls: r.cls, check: r.check, quantity: r.quantity, spec: r.spec, built: r.built, diff: r.diff, tol: r.tol, cause: causeOf(r), note: r.note })), manifest, rows };
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'parity_report.json'), JSON.stringify(json));

const f = (v) => (typeof v === 'number' ? (Math.abs(v) >= 100 ? v.toFixed(1) : +v.toFixed(3)) : v);
let md = `# Glacier parity report\n\nGenerated ${stamp.generated} from \`feature_spec.json\` v${SPEC.version} by \`tools/glacier/parity-report.mjs\`. Tolerances are the plan's (section 10); none was loosened. ${stamp.rows} rows, ${stamp.gated_rows} gated, **${stamp.failed} gated rows fail** (every one listed below with its diagnosed cause).\n\n`;
md += `## What was built, by grade (436 spec records)\n\n| tier | records |\n|---|---|\n${Object.entries(tier).map(([k, v]) => `| ${k} | ${v} |`).join('\n')}\n\n`;
md += `| class/grade | spec | built | marker | not built | duplicate | approx flagged |\n|---|---|---|---|---|---|---|\n${Object.entries(byGrade).map(([k, c]) => `| ${k} | ${c.spec} | ${c.built} | ${c.marker} | ${c.notBuilt} | ${c.duplicate} | ${c.approx} |`).join('\n')}\n\n`;
md += `## Rows per check\n\n| check | rows | pass | fail | not gated |\n|---|---|---|---|---|\n${Object.entries(summary.byCheck).map(([k, c]) => `| ${k} | ${c.rows} | ${c.pass} | ${c.fail} | ${c.notGated} |`).join('\n')}\n\n`;
md += `## Every failing gated row (${failed.length})\n\n| check | id | quantity | spec | built | tolerance | cause |\n|---|---|---|---|---|---|---|\n`;
for (const r of failed) md += `| ${r.check} | ${r.id} | ${r.quantity.replace(/\|/g, '/')} | ${f(r.spec)} | ${f(r.built)} | ${f(r.tol)} | ${causeOf(r).slice(0, 90)} |\n`;
md += `\n## Causes\n\n${[...new Set(failed.map(causeOf))].map((c) => `- ${c} (${failed.filter((r) => causeOf(r) === c).length} rows)`).join('\n')}\n\n`;
const notGated = rows.filter((r) => !r.gated);
md += `## Reported, not gated (${notGated.length} rows)\n\nPlaceholder take-off angles and curvature (NOT AVAILABLE in the pack) and informational rows; see the JSON.\n\n`;
md += `## Derived and approximate records (every non-EXACT record, with the spec's reason)\n\n| id | class | grade | status | built as | reason |\n|---|---|---|---|---|---|\n`;
for (const m of manifest.filter((m) => m.approx || m.grade !== 'EXACT')) md += `| ${m.id} | ${m.cls} | ${m.grade} | ${m.status} | ${String(m.as || '').replace(/\|/g, '/').slice(0, 70)} | ${String(m.reason || '').replace(/\|/g, '/').slice(0, 110)} |\n`;
md += `\n## Not measured by these rows\n\n- Footprint IoU of hips, pads, structures (the mesh footprint is not in the pack); lip spacing of the pipes (built from the exact coping lines); drawn-mesh P2 (tests/tiles.test.mjs, dist-check D2); overlay P7 (\`parity_overlay.png\`, tools/glacier/overlay.mjs).\n`;
fs.writeFileSync(path.join(out, 'parity_report.md'), md);

if (process.argv.includes('--write-known')) {
  fs.writeFileSync(KNOWN, JSON.stringify({ note: 'Gated parity rows known to fail, with the diagnosed cause (BUILD_NOTES, Parity findings). tests/glacierParity.test.mjs asserts the plan tolerance on each as a todo test and fails on any gated failure not listed here.', rows: failed.map((r) => ({ key: keyOf(r), spec: r.spec, built: r.built, tol: r.tol, cause: causeOf(r) })) }, null, 1));
}
console.log(`${rows.length} rows, ${failed.length} gated failures, tiers ${JSON.stringify(tier)}`);
