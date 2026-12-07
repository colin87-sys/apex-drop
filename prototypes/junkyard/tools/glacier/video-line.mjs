// Rides line V (the owner's video) with the waypoint follower and prints the result as a markdown table.
// usage: [JJ_GLACIER_PLAY=0] node tools/glacier/video-line.mjs [--label before] [--inputs none|scripted] [--from 0] [--speed 14] [--out DIR]
// Writes <out>/video_line_<label>.md (default out /mnt/project-files/backcountry-flow/build/).
process.env.JJ_MAP = 'glacier';
import { writeFileSync, mkdirSync } from 'node:fs';
const { rideLine, MARKS, VIDEO_LINE } = await import('../../tests/glacierVideoLine.mjs');
const args = process.argv.slice(2), arg = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const label = arg('label', 'run'), inputs = arg('inputs', 'none'), from = +arg('from', 0), speed = arg('speed', null), out = arg('out', '/mnt/project-files/backcountry-flow/build');
const o = rideLine({ inputs, from, speed: speed == null ? null : +speed });
const play = process.env.JJ_GLACIER_PLAY === '0' ? 'off' : 'on';
const f = (v, d = 1) => (v == null ? '-' : v.toFixed(d));
let md = `# Line V ride: ${label}\n\nplay layer ${play}, inputs ${inputs}, start index ${from}${speed ? `, start speed ${speed}` : ''}; ride time ${f(o.t)} s, reached point ${o.reached} of ${VIDEO_LINE.pts.length - 1}, finish ${o.finishT == null ? 'NOT reached' : f(o.finishT) + ' s'}, respawns ${o.respawns}.\n\n`;
md += '## Airs\n\n| t | x, z | speed | air s | length m | max height m | from |\n|---|---|---|---|---|---|---|\n';
for (const a of o.airs) md += `| ${f(a.t)} | ${f(a.x)}, ${f(a.z)} | ${f(a.speed)} | ${f(a.dur, 2)} | ${f(a.len)} | ${f(a.maxH, 2)} | ${a.from || ''} |\n`;
md += '\n## Grinds\n\n| t | rail | how | held s | fraction of rail | ended |\n|---|---|---|---|---|---|\n';
for (const g of o.grinds) md += `| ${f(g.t0)} | ${g.rail} | ${g.how} | ${f(g.dur, 2)} | ${f(g.frac, 2)} | ${g.end} |\n`;
md += '\n## Speed (m/s) every 5 s\n\n' + o.samples.filter((s) => Math.abs(s[0] / 5 - Math.round(s[0] / 5)) < 1e-6).map((s) => `${s[0]} s: ${f(s[1])}`).join(', ') + '\n';
console.log(md);
try { mkdirSync(out, { recursive: true }); writeFileSync(`${out}/video_line_${label}.md`, md); } catch (e) { console.log('(not written: ' + e.message + ')'); }
