// The full rail lock audit (PLAN backcountry-flow S2b): every rail of RAILS_Q, both ends of each free span, ride / drop / feed, aim and tap, over the grid of lateral offsets, heading errors and speeds.
// usage: node tools/glacier/rail-lock-audit.mjs [--grid full|sub|centre] [--out /mnt/project-files/backcountry-flow/build/rail_audit_<label>.md] [--label NAME]
// Prints a table per rail (centred line: down and up, ride aim, ride tap, drop, feed; "R" marks a lock by the rail's right neighbour: the neighbour's path miss is the smaller) and the grid's lock rates
// and well-off statistics (RA6). JJ_GLACIER_CAPTURE=0 gives the D17 to D19 windows for the before column.
process.env.JJ_MAP = 'glacier';
import { writeFileSync, mkdirSync } from 'node:fs';
const A = await import('../../tests/glacierRailAudit.mjs');
const args = process.argv.slice(2), arg = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const grid = arg('grid', 'centre'), label = arg('label', process.env.JJ_GLACIER_CAPTURE === '0' ? 'before' : 'after');
const G = grid === 'full' ? A.FULL : grid === 'sub' ? A.SUB : { offs: [0], herrs: [0], vk: [1] };
const E = A.entries();
const mark = (r, en) => (r.locked ? 'L' : r.first ? (r.misses && r.misses[r.first] !== undefined && r.misses[r.first] <= (r.misses[en.id] ?? 1e9) + 0.3 ? 'R' : 'S') : '.');
const rows = [];
for (const en of E) {
  const row = { en, ride: {}, drop: {}, feed: {} };
  for (const mode of ['aim', 'tap']) {
    row.ride[mode] = A.trial(en, { mode, wantMisses: true });
    row.drop[mode] = A.trial(en, { mode, approach: 'drop', wantMisses: true });
    if (en.kicker) row.feed[mode] = [1, 1.25].map((vk) => A.feedTrial(en, { mode, vk }));
  }
  rows.push(row);
}
let md = `# Rail lock audit: ${label} (grid ${grid})\n\nLegend: L = the audited rail locked, R = locked by its right neighbour (the neighbour's path miss is the smaller or equal within 0.3 m), S = stolen (a rail with the larger miss locked), . = nothing locked. Centred line, 14 m lead (drop: 6 m, 1.2 m above), speed by thirds of the mountain.\n\n`;
md += '| rail | end | rise | span | ride aim | ride tap | drop aim | drop tap | feed aim | feed tap |\n|---|---|---|---|---|---|---|---|---|---|\n';
const feedMark = (a) => (a ? a.map((x) => (x.locked ? 'L' : x.first ? 'x' : '.')).join('') : '-');
for (const r of rows) md += `| ${r.en.id} | ${r.en.dir} | ${r.en.rise.toFixed(1)} | ${r.en.span.toFixed(1)} | ${mark(r.ride.aim, r.en)} | ${mark(r.ride.tap, r.en)} | ${mark(r.drop.aim, r.en)} | ${mark(r.drop.tap, r.en)} | ${feedMark(r.feed.aim)} | ${feedMark(r.feed.tap)} |\n`;
const byRail = {};
for (const r of rows) { const b = (byRail[r.en.id] ||= { down: {}, any: false, noInput: false, tapDown: false, feedOrDrop: false }); const lk = (x) => x && x.locked; const lkf = (a) => a && a.some((x) => x.locked);
  if (lk(r.ride.aim) || lk(r.drop.aim) || lkf(r.feed.aim)) b.noInput = true;
  if (lk(r.ride.aim) || lk(r.ride.tap) || lk(r.drop.aim) || lk(r.drop.tap) || lkf(r.feed.aim) || lkf(r.feed.tap)) b.any = true;
  if (r.en.dir === 'down' && (lk(r.ride.tap) || lk(r.ride.aim))) b.tapDown = true;
  if (lk(r.drop.aim) || lk(r.drop.tap) || lkf(r.feed.aim) || lkf(r.feed.tap)) b.feedOrDrop = true; }
const ids = Object.keys(byRail);
const cnt = (f) => ids.filter((i) => f(byRail[i])).length;
md += `\n## Headline (centred line)\n\n- rails audited: ${ids.length}; entries ${rows.length}\n- locked in at least one direction by any approach, aim or tap: ${cnt((b) => b.any)} of ${ids.length}\n- locked with no input (ride, drop or feed): ${cnt((b) => b.noInput)} of ${ids.length}\n- locked in the down direction by ride (aim or tap): ${cnt((b) => b.tapDown)} of ${ids.length}\n- never locked: ${ids.filter((i) => !byRail[i].any).join(', ') || 'none'}\n- locked only from the air or a kicker (no ride lock in the down direction): ${ids.filter((i) => byRail[i].any && !byRail[i].tapDown).join(', ')}\n`;
if (grid !== 'centre') {
  const st = { n: 0, lock: 0, worst: 0, worstTap: 0, off75: 0, byOff: {} };
  for (const en of E.filter((e) => e.dir === 'down')) for (const mode of ['aim', 'tap']) for (const off of G.offs) for (const herr of G.herrs) for (const vk of G.vk) {
    const r = A.trial(en, { mode, off, herr, vk }); st.n++;
    if (r.first) { if (mode === 'aim') st.worst = Math.max(st.worst, r.miss ?? 0); else st.worstTap = Math.max(st.worstTap, r.miss ?? 0); if (Math.abs(herr) === 75 && !en.cross) st.off75++; }
    if (r.locked) { st.lock++; const k = `${mode} off ${Math.abs(off)}`; (st.byOff[k] ||= [0, 0])[0]++; }
    (st.byOff[`${mode} off ${Math.abs(off)}`] ||= [0, 0])[1]++;
  }
  md += `\n## Grid (${grid}): ${st.n} down-direction ride trials\n\n- locked the audited rail: ${st.lock} (${(100 * st.lock / st.n).toFixed(1)}%)\n- largest grind miss with no input: ${st.worst.toFixed(2)} m; with a tap: ${st.worstTap.toFixed(2)} m\n- locks at 75 degrees of heading error on a non-cross rail: ${st.off75}\n- lock rate by |offset|: ${Object.entries(st.byOff).map(([k, v]) => `${k} ${(100 * v[0] / v[1]).toFixed(0)}%`).join(', ')}\n`;
}
console.log(md);
const out = arg('out', `/mnt/project-files/backcountry-flow/build/rail_audit_${label}_${grid}.md`);
try { mkdirSync(out.replace(/\/[^/]*$/, ''), { recursive: true }); writeFileSync(out, md); } catch (e) { console.log('(not written: ' + e.message + ')'); }
