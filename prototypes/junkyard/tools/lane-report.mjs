// Lane identity report (junkyard-proto/v2-lanes/FABLE-LANE-THEMES-PLAN.md, stage L0): rides every named line with
// the autopilot (tests/flow.mjs) and prints, as Markdown, the plan's section 2.1 table (what each line rides), its
// 2.2 table (the three lanes stretch by stage), the sub-splits, and each lane against its final theme target.
//   node tools/lane-report.mjs            the eight lines
//   node tools/lane-report.mjs --boxes    box-top rides count as JIB hits (tests/flow.mjs `boxes`)
//   node tools/lane-report.mjs --json     the raw hits as JSON instead
import { rideFlow } from '../tests/flow.mjs';
import * as L from '../src/park/layout.js';
import { buildFamilyIndex, familyOf, mix, cosine, checkLane, checkSplit, fmtMix } from '../src/park/families.js';
import { LANE_ROLES, THEMES, THEME_TARGETS, LANE_WINDOW, MAX_COSINE, RATCHET, RATCHET_STAGE, SPLIT_THEMES, splitTheme } from '../src/park/layout/themes.js';

const boxes = process.argv.includes('--boxes');
const json = process.argv.includes('--json');
const idx = buildFamilyIndex(L);
const LANES = Object.keys(LANE_ROLES);
const lines = Object.keys(L.LINES).filter((l) => !/^garden/.test(l));
const STRETCHES = [
  ['Ridge', -30, 156], ['Face', 156, 480], ['Crossroads', 480, 530], ['Middle', 530, 790], ['Fork', 790, 900],
  ['Lower A', 900, 1296], ['Lower B', 1296, 1620], ['Garden', 1620, 1829], ['Last Send', 1829, 2400],
];

const rides = {};
for (const line of lines) rides[line] = rideFlow(line, { boxes });
if (json) {
  const out = {};
  for (const [line, o] of Object.entries(rides)) out[line] = { time: o.time, respawns: o.respawns, hits: o.hits.map((h) => ({ id: h.id, kind: h.kind, fam: familyOf(h, idx).fam, z0: +h.z0.toFixed(1), x0: +h.x0.toFixed(1), air: +(h.airTime || 0).toFixed(2), dur: +(h.t1 - h.t0).toFixed(2) })) };
  console.log(JSON.stringify(out));
  process.exit(0);
}

const cls = (h) => {
  const e = familyOf(h, idx);
  if (h.kind === 'box') return 'box';
  if (e.size) return e.hip ? 'hip' : `k${e.size}`;
  if (e.railKind) return e.railKind === 'wall' ? 'wall ride' : /ledge/.test(e.railKind) ? 'ledge' : 'rail';
  if (e.fam === 'TRANS') return L.SPINES.some((s) => s.id === h.id) ? 'spine' : 'quarter';
  return e.fam === 'OTHER' ? (h.kind === 'tow' ? 'tow' : 'other') : e.fam.toLowerCase();
};
const COLS = ['kS', 'kM', 'kL', 'kXL', 'hip', 'spine', 'quarter', 'wall ride', 'rail', 'ledge', 'box', 'tow'];

console.log(`## What each line rides${boxes ? ' (box rides counted)' : ''}\n`);
console.log(`| Line | Lap s | Respawns | Hits | ${COLS.join(' | ')} | air s | grind s | airs of 1.5 s+ |`);
console.log(`|---|---|---|---|${COLS.map(() => '---').join('|')}|---|---|---|`);
for (const line of lines) {
  const o = rides[line], c = {};
  for (const h of o.hits) c[cls(h)] = (c[cls(h)] || 0) + 1;
  const air = o.hits.filter((h) => h.kind !== 'rail').reduce((s, h) => s + (h.airTime || 0), 0);
  const grind = o.hits.filter((h) => h.kind === 'rail').reduce((s, h) => s + (h.t1 - h.t0), 0);
  const long = o.hits.filter((h) => (h.airTime || 0) >= 1.5).length;
  console.log(`| ${line} | ${o.time ? o.time.toFixed(1) : 'no finish'} | ${o.respawns} | ${o.hits.length} | ${COLS.map((k) => c[k] || 0).join(' | ')} | ${air.toFixed(1)} | ${grind.toFixed(1)} | ${long} |`);
}

console.log('\n## The three lanes, stretch by stretch (AIR / JIB / TRANS)\n');
console.log(`| Stretch (pz) | ${LANES.join(' | ')} | How alike (cosine) |`);
console.log(`|---|${LANES.map(() => '---').join('|')}|---|`);
const row = (name, z0, z1) => {
  const ms = LANES.map((l) => mix(rides[l].hits, idx, z0, z1));
  const cos = [];
  for (let i = 0; i < LANES.length; i++) for (let j = i + 1; j < LANES.length; j++) if (ms[i].total && ms[j].total) cos.push(`${LANES[i]}~${LANES[j]} ${cosine(ms[i].share, ms[j].share).toFixed(2)}`);
  console.log(`| ${name}, ${z0} to ${z1} | ${ms.map((m) => `${m.n.AIR} / ${m.n.JIB} / ${m.n.TRANS}: ${m.ids.join(', ') || 'none'}`).join(' | ')} | ${cos.join(', ')} |`);
};
for (const [name, z0, z1] of STRETCHES) row(name, z0, z1);
row('**Lanes apart**', ...LANE_WINDOW);

console.log(`\n## Each lane against its theme, pz ${LANE_WINDOW.join(' to ')} (ratchet stage ${RATCHET_STAGE})\n`);
const ms = {};
for (const lane of LANES) {
  const T = LANE_ROLES[lane], m = (ms[lane] = mix(rides[lane].hits, idx, ...LANE_WINDOW));
  const floor = checkLane(m, THEMES[T], RATCHET[RATCHET_STAGE].band[T]);
  const fin = checkLane(m, THEMES[T], THEME_TARGETS[T].band, THEME_TARGETS[T]);
  console.log(`- ${lane} (${T}): ${fmtMix(m, false)}, rail kinds ${m.railKinds.length}. Ratchet: ${floor.length ? 'FAIL ' + floor.join('; ') : 'ok'}. Final target: ${fin.length ? fin.join('; ') : 'met'}`);
}
for (let i = 0; i < LANES.length; i++) for (let j = i + 1; j < LANES.length; j++) {
  const c = cosine(ms[LANES[i]].share, ms[LANES[j]].share);
  console.log(`- cosine ${LANES[i]} ~ ${LANES[j]}: ${c.toFixed(2)} (ratchet ${RATCHET[RATCHET_STAGE].maxCosine.toFixed(2)}, final ${MAX_COSINE.toFixed(2)})`);
}

console.log('\n## Sub-splits\n');
for (const [name, S] of Object.entries(SPLIT_THEMES)) {
  const line = S.line || name, T = splitTheme(S);
  if (!rides[line]) { console.log(`- ${name} (${T}): line ${line} not in LINES`); continue; }
  const m = mix(rides[line].hits, idx, ...S.win), bad = checkSplit(m, THEMES[T], S);
  const on = RATCHET[RATCHET_STAGE].splits.includes(name) ? 'checked' : 'not checked yet';
  console.log(`- ${name} (${T}, ${S.name}, ${line}, pz ${S.win.join(' to ')}, ${on}): ${fmtMix(m)}: ${bad.length ? bad.join('; ') : 'ok'}`);
}
