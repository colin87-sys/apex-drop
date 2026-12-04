// The ride-all report: problems grouped by cause, then one line per feature. Used by tools/ride-all.mjs.
const CAUSES = {
  'no-approach': 'No way to reach it from a line',
  'garden-scripted': 'Scrap Garden gap target or prop (no line approach; ridden by acceptance.test.mjs)',
  unreached: 'Not reached',
  'conflict-before': 'Another feature in the way',
  respawn: 'Respawn (wipeout)',
  crash: 'Ran into a box or building',
  'air-crash': 'Hit something in the air',
  'no-launch': 'Reached but no take-off',
  'no-rail': 'Reached but never on the rail',
  'long-air': 'Air too long',
  'flat-landing': 'Long air onto flat snow',
  short: 'Landed short of the landing',
  overshoot: 'Landed past the landing',
  'land-on-rail': 'Landed on a rail',
  'land-on-feature': 'Landed on another feature',
  'slow-out': 'Left the feature too slow',
  'dead-after': 'Dead space after it (over 5 s to the next hit)',
  'dead-marginal': 'Slightly long to the next hit (4 to 5 s)',
  'crash-after': 'Ran into a box steering back to the line',
  'ramp-hop': 'Pop wasted: came down on its own run-up',
};
const caseName = (r) => `${r.speed}${r.off ? ` ${r.off > 0 ? '+' : ''}${r.off} m` : ''}${r.pop !== 'none' ? ` pop ${r.pop}` : ''}`;
const base0 = (rs) => rs[0];
const kmh = (v) => (v === null || v === undefined ? '-' : (v * 3.6).toFixed(0));

export function report(rows) {
  const L = [];
  const feats = [...new Set(rows.map((r) => r.id))];
  const bad = rows.filter((r) => r.problems.length);
  L.push('# Ride-all: every feature at three speeds, on and off its line', '');
  L.push(`${feats.length} features, ${rows.length} rides. ${bad.length} rides (${new Set(bad.map((r) => r.id)).size} features) have at least one problem.`, '');
  L.push('Speeds: the line\'s speed where the rider leaves the line, x0.75 (slow) and x1.25 (fast); the speed rule pulls part of it back on the way. Offsets: the whole approach moved 1.5 m left or right. Pops: none (the idle rider), a tap in the gold zone, a tap 0.3 s before the lip (kickers) or halfway along (rails).', '');
  const by = {};
  for (const r of rows) for (const p of r.problems) (by[p.cause] ||= []).push({ r, p });
  L.push('## Problems by cause', '');
  L.push('| Cause | Rides | Features |', '| --- | --- | --- |');
  for (const [c, list] of Object.entries(by).sort((a, b) => b[1].length - a[1].length)) {
    const ids = [...new Set(list.map((x) => x.r.id))];
    L.push(`| ${CAUSES[c] || c} | ${list.length} | ${ids.length}: ${ids.slice(0, 30).join(', ')}${ids.length > 30 ? ', ...' : ''} |`);
  }
  L.push('');
  for (const [c, list] of Object.entries(by).sort((a, b) => b[1].length - a[1].length)) {
    L.push(`### ${CAUSES[c] || c}`, '');
    const perFeat = {};
    for (const x of list) (perFeat[x.r.id] ||= []).push(x);
    for (const [id, xs] of Object.entries(perFeat)) {
      const r0 = xs[0].r;
      L.push(`- **${id}** (${r0.kind}${r0.alt ? ', alt' : ''}${r0.onLine ? ', on a line' : ''}): ${xs.length} of ${rows.filter((r) => r.id === id).length} rides. ${xs[0].p.what} [${xs.map((x) => caseName(x.r)).join('; ')}]`);
    }
    L.push('');
  }
  L.push('## Every feature', '');
  L.push('Line-speed ride on the approach centre with no pop; ranges over all nine speed and offset rides.', '');
  L.push('| Feature | Kind | Reached | Launch | Air s | Landing | Rail | In km/h | Out km/h | Next s | Problems |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const id of feats) {
    const rs = rows.filter((r) => r.id === id);
    const nine = rs.filter((r) => r.pop === (base0(rs).kind === 'bonk' ? 'gold' : 'none'));
    const base = nine.find((r) => r.speed === 'line' && r.off === 0) || rs[0];
    const rng = (f) => { const v = nine.map(f).filter((x) => x !== null && x !== undefined); return v.length ? `${Math.min(...v).toFixed(1)}-${Math.max(...v).toFixed(1)}` : '-'; };
    const reached = `${nine.filter((r) => r.reached).length}/${nine.length}`;
    const probs = [...new Set(rs.flatMap((r) => r.problems.map((p) => p.cause)))].join(', ');
    L.push(`| ${id} | ${base.kind}${base.alt ? ' alt' : ''} | ${reached} | ${base.takeoff ? base.takeoff.kind : '-'} | ${rng((r) => r.air)} | ${base.land ? `${base.land.surface} ${base.land.slope} deg${base.land.zone ? ` ${base.land.zone}` : ''}` : '-'} | ${base.rail ? `${base.rail.how} ${base.rail.time ?? ''} s` : '-'} | ${kmh(base.speedIn)} | ${kmh(base.speedOut)} | ${rng((r) => r.next && r.next.s)} | ${probs || 'ok'} |`);
  }
  return L.join('\n') + '\n';
}
