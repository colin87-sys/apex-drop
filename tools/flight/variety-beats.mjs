// Draws plans/flight-paths/variety-beats.svg (the beat-by-beat picture in VARIETY.md). Run from that folder: node ../../tools/flight/variety-beats.mjs
import fs from 'node:fs';
const C = { built: '#257de0', list: '#00b894', neu: '#f47230' };
const cols = [
  ['Dive', 4.9], ['Cliff face, first half', 3.5], ['Cliff face, second half', 3.5], ['Pull-out', 3.7],
  ['Canyon, first half', 3.5], ['Canyon, second half', 3.5], ['Finale', 0], ['Landing', 0],
];
const PX = 45, MINW = 128, X0 = 96, GAP = 3;
const w = cols.map(([, s]) => Math.max(MINW, s * PX));
const x = []; w.reduce((a, v, i) => (x[i] = a, a + v), X0);
const W = X0 + w.reduce((a, b) => a + b, 0) + 16;
// rows: [label, [ [colStart, colSpan, verb, detail, kind], ... ]]
const rows = [
  ['Today', [
    [0, 1, 'RINGS', '3 big rings', 'built'], [1, 2, 'DIVE, THEN A RING OR ARCH', '5 times: 3 rings, 2 low arches', 'built'],
    [3, 1, 'SHARD TRAIL', 'and one flare ring', 'built'], [4, 1, 'RINGS', '4, then a low arch', 'built'], [5, 1, 'RINGS', '3, and a low arch', 'built'],
    [6, 1, 'THREAD', 'bullseye ring', 'built'], [7, 1, 'LAND', 'pick a lane, flare', 'built']]],
  ['Lap 1', [
    [0, 1, 'RINGS', '3 big rings', 'built'], [1, 1, 'SWOOP', '2 dives for speed', 'built'], [2, 1, 'ARCH', 'low arch, then a swoop', 'built'],
    [3, 1, 'STREAM', 'straight, cannot miss', 'neu'], [4, 1, 'KISS', '4 spires, wide apart', 'neu'], [5, 1, 'BRIDGE + RACE', 'fly under, then 4 rings', 'neu'],
    [6, 1, 'THREAD', 'ice gate', 'built'], [7, 1, 'LAND', 'pick a lane, flare', 'built']]],
  ['Lap 2', [
    [0, 1, 'POP', '3 drifting balloons', 'neu'], [1, 1, 'SKIM', 'along the left wall', 'built'], [2, 1, 'WALL ARCH', 'half-circles, left then right', 'neu'],
    [3, 1, 'STREAM', 'one bend', 'neu'], [4, 1, 'BRIDGE x2', 'the second one lower', 'neu'], [5, 1, 'KISS + RACE', '4 spires, beat a rival', 'neu'],
    [6, 1, 'THREAD', 'rock window', 'list'], [7, 1, 'LAND', 'pick a lane, flare', 'built']]],
  ['Lap 3', [
    [0, 1, 'RINGS', '3 rings, off centre', 'built'], [1, 1, 'SWOOP + FEVER', '3 perfect in a row', 'neu'], [2, 1, 'KISS', '3 spires, close together', 'neu'],
    [3, 1, 'OVERHANG', 'under the shelf, or over', 'neu'], [4, 1, 'STREAM', 'through the S-bends', 'neu'], [5, 1, 'BRIDGE + RACE', 'under, then 5 rings', 'neu'],
    [6, 1, 'THREAD', 'cave', 'list'], [7, 1, 'LAND', 'smallest lanes', 'built']]],
];
const RH = 62, RG = 14, Y0 = 118;
const H = Y0 + rows.length * (RH + RG) + 56;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
let o = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif">`;
o += `<rect width="${W}" height="${H}" fill="#ffffff"/>`;
o += `<text x="16" y="30" font-size="19" font-weight="700" fill="#191919">One flight, beat by beat: today and the plan</text>`;
o += `<text x="16" y="52" font-size="13" fill="#666666">Each block is one beat. Every new beat uses the steer and pitch you already have. Seconds are from today's lap 1 flight.</text>`;
// legend
let lx = 16;
for (const [k, t] of [['built', 'In the game today'], ['list', 'Already on the build list (rock window, cave)'], ['neu', 'New in this plan']]) {
  o += `<rect x="${lx}" y="64" width="14" height="14" rx="3" fill="${C[k]}"/><text x="${lx + 20}" y="76" font-size="13" fill="#191919">${t}</text>`;
  lx += 34 + t.length * 7.1;
}
// column heads
cols.forEach(([name, s], i) => {
  o += `<text x="${x[i] + 2}" y="${Y0 - 20}" font-size="12" font-weight="600" fill="#191919">${esc(name)}</text>`;
  o += `<text x="${x[i] + 2}" y="${Y0 - 6}" font-size="11" fill="#666666">${s ? s.toFixed(1) + ' s' : (i === 6 ? 'one moment' : 'touchdown')}</text>`;
});
rows.forEach(([label, cells], r) => {
  const y = Y0 + r * (RH + RG);
  o += `<text x="16" y="${y + RH / 2 + 5}" font-size="15" font-weight="700" fill="#191919">${label}</text>`;
  if (r === 1) o += `<line x1="16" x2="${W - 16}" y1="${y - RG / 2}" y2="${y - RG / 2}" stroke="#e3e3e3" stroke-width="1"/>`;
  for (const [c0, span, verb, detail, kind] of cells) {
    const bx = x[c0], bw = w.slice(c0, c0 + span).reduce((a, b) => a + b, 0) - GAP;
    o += `<rect x="${bx}" y="${y}" width="${bw}" height="${RH}" rx="4" fill="${C[kind]}" fill-opacity="0.16"/>`;
    o += `<rect x="${bx}" y="${y}" width="5" height="${RH}" rx="2" fill="${C[kind]}"/>`;
    o += `<text x="${bx + 13}" y="${y + 26}" font-size="14" font-weight="700" fill="#191919">${esc(verb)}</text>`;
    o += `<text x="${bx + 13}" y="${y + 45}" font-size="11.5" fill="#444444">${esc(detail)}</text>`;
  }
});
const fy = Y0 + rows.length * (RH + RG) + 14;
o += `<text x="16" y="${fy}" font-size="12" fill="#666666">Today the three laps fly the same flight. After round 2 it has 13 rings, 4 low arches, a flare ring, a bullseye and a landing with lanes and a flare.</text>`;
o += `<text x="16" y="${fy + 18}" font-size="12" fill="#666666">In the plan, lap 1 has 10 rings and 9 different things to do. Laps 2 and 3 reorder them and each adds something the lap before did not have.</text>`;
o += `</svg>`;
fs.writeFileSync('variety-beats.svg', o);
console.log(W, H);
