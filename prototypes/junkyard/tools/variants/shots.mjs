// Move variants: stills of forced sub-branches (tools/variants/shots.html), from behind and from the side.
//   node tools/variants/shots.mjs --out /path/to/folder [--only indy.poke,land.deep]
// Each shot is a jank scenario (tests/jank.mjs) run with the sub-branch forced (?variant=<id> does the same in the game).
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { createServer } from 'vite';
import { SHOTS4 } from './shots4.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const out = arg('--out', path.join(root, 'shots', 'variants'));
const only = arg('--only', '') ? arg('--only').split(',') : null;

// grabs at the tweak's peak (0.9 s after the latch), spins mid-turn, landings at the lowest point
export const SHOTS = [
  ...['indy.main', 'indy.poke'].map((id) => ({ id, scenario: 'tapGrabIndy', at: 'tweak', after: 0.55 })),
  // the twist creeps on (0.6 s) and the stretch needs a long air: a whole long air held
  ...['indy.main', 'indy.twist', 'indy.stretch'].map((id) => ({ id, name: `${id}-long`, scenario: 'vIndyLong', at: 'tweak', after: 1.2 })),
  { id: 'indy.tuck', scenario: 'spin540', at: 'tweak', after: 0.3 }, { id: 'indy.main', name: 'indy.main-spin', scenario: 'spin540', at: 'tweak', after: 0.3 },
  ...['tail.main', 'tail.bone', 'tail.cross'].map((id) => ({ id, scenario: 'vTailTap', at: 'tweak', after: 0.55 })),
  // tail.quick: a fast reach and no tweak (its open shape after the let-go shows only when the sim lets go in the air)
  { id: 'tail.quick', scenario: 'vTailTap', at: 'tweak', after: 0.55 },
  { id: 'tail.tuck', scenario: 'vTailSpinLong', at: 'tweak', after: 0.6 }, { id: 'tail.main', name: 'tail.main-spin', scenario: 'vTailSpinLong', at: 'tweak', after: 0.6 },
  ...['spin.wrap', 'spin.open', 'spin.tight'].map((id) => ({ id: id === 'spin.wrap' ? 'main' : id, name: id, scenario: 'spinClean', at: 'spin', share: 0.5 })),
  ...['land.rise', 'land.light', 'land.reach', 'land.deep'].map((id) => ({ id: id === 'land.rise' ? 'main' : id, name: id, scenario: 'flowLandClean', at: 'land' })),
  // (slice 2) the two-hand grabs, 0.7 s after the second hand's tap, calm and in a spin; the lawn dart mid-stretch
  ...[['bloody', 'Tail'], ['rocket', 'Nose'], ['double-indy', 'Indy'], ['double-mute', 'Mute']].flatMap(([n, sc]) => [
    { id: 'main', name: `two.${n}`, scenario: `s2${sc}`, at: 1.63 }, { id: 'main', name: `two.${n}-spin`, scenario: `s2${sc}Spin`, at: 1.3 }]),
  ...['dart.main', 'dart.star', 'dart.pencil', 'dart.reach'].map((id) => ({ id: id === 'dart.main' ? 'main' : id, name: id, scenario: 's2Dart', at: 0.72 })),
  { id: 'dart.arch', scenario: 's2DartCork', at: 0.68 },
  // (slice 3) each remaining grab: the main and its two tweak ends 0.9 s after the latch in a calm air, the tuck and the main in a spin
  ...[['method', 'method', ['back', 'flat']], ['mute', 'mute', ['across', 'crank']], ['melon', 'melon', ['poke', 'open']], ['stalefish', 'stale', ['up', 'down']],
    ['nose', 'nose', ['tw1', 'tw2']], ['japan', 'japan', ['in', 'out']], ['crail', 'crail', ['tw1', 'tw2']], ['seatbelt', 'seatbelt', ['tw1', 'tw2']]].flatMap(([g, p, ends]) => [
    { id: 'main', name: `${p}.main`, scenario: `s3_${g}`, at: 'tweak', after: 0.9 },
    ...ends.map((e) => ({ id: `${p}.${e}`, scenario: `s3_${g}`, at: 'tweak', after: 0.9 })),
    { id: `${p}.tuck`, scenario: `s3_${g}_spin`, at: 'tweak', after: 0.5 }, { id: 'main', name: `${p}.main-spin`, scenario: `s3_${g}_spin`, at: 'tweak', after: 0.5 }]),
];

fs.mkdirSync(out, { recursive: true });
// (slice 5) the rail and ground moves (tests/slice5Scenarios.mjs; `jib`: the library limited to the id's move). The
// lock is at 1.05 s of the rail windows, the rail's end at 2.15 s; the presses start at 0.25 s of theirs
const J = (id, name, scenario, at) => ({ id, name, scenario, at, jib: true });
SHOTS.push(
  J('main', 'railon.land', 's5Rail5050', 1.17), J('railon.soft', 'railon.soft', 's5Rail5050', 1.17),
  ...['5050.idle', '5050.tall', '5050.low', '5050.wobble'].map((n) => J(n === '5050.idle' ? 'main' : n, n, 's5Rail5050', 1.9)),
  ...['bs.std', 'bs.low', 'bs.tall', 'bs.back'].flatMap((n) => [J(n === 'bs.std' ? 'main' : n, n, 's5RailBoardslide', 1.9), J(n === 'bs.std' ? 'main' : n, `${n}-lip`, 's5RailLipslide', 1.9)]),
  ...['railpress.std', 'railpress.deep', 'railpress.quiet'].flatMap((n) => [J(n === 'railpress.std' ? 'main' : n, `${n}-nose`, 's5RailNosepress', 2.1), J(n === 'railpress.std' ? 'main' : n, `${n}-tail`, 's5RailTailpress', 2.1)]),
  ...['slide.std', 'slide.tweak', 'slide.square'].flatMap((n) => [['noseslide', 's5RailNoseslide'], ['tailslide', 's5RailTailslide'], ['noseblunt', 's5RailNoseblunt'], ['bluntslide', 's5RailBluntslide']].map(([st, sc]) => J(n === 'slide.std' ? 'main' : n, `${n}-${st}`, sc, 2.0))),
  J('main', 'railoff.pop-end', 's5Rail5050', 2.27), J('railoff.drop', 'railoff.drop', 's5Rail5050', 2.27),
  J('main', 'railoff.pop', 's5RailPop', 1.93), J('railoff.kick', 'railoff.kick', 's5RailPop', 1.93),
  ...['tailpress.std', 'tailpress.cruise', 'tailpress.slow'].map((n) => J(n === 'tailpress.std' ? 'main' : n, n, 's5PressTail', 1.35)),
  J('main', 'tailpress.std-late', 's5PressTail', 1.62), J('tailpress.deep', 'tailpress.deep', 's5PressTail', 1.62),
  ...['nosepress.std', 'nosepress.cruise', 'nosepress.slow'].map((n) => J(n === 'nosepress.std' ? 'main' : n, n, 's5PressNose', 1.35)),
  J('main', 'nosepress.std-late', 's5PressNose', 1.8), J('nosepress.deep', 'nosepress.deep', 's5PressNose', 1.8),
  ...['butter.std', 'butter.whip', 'butter.slow'].flatMap((n) => [J(n === 'butter.std' ? 'main' : n, `${n}-tail`, 's5ButterTail', 1.12), J(n === 'butter.std' ? 'main' : n, `${n}-nose`, 's5ButterNose', 1.12)]),
  J('main', 'pressoff.std', 's5ButterPop', 1.54), J('butter.pop', 'butter.pop', 's5ButterPop', 1.54),
);
const server = await createServer({ configFile: path.join(root, 'vite.config.js'), server: { port: 5193, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
SHOTS.push(...SHOTS4); // (slice 4) the air body and the landings
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 520 }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => console.error('page error', e.message));
  await page.goto(`http://127.0.0.1:${server.config.server.port}/tools/variants/shots.html`);
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  for (const s of SHOTS) {
    const name = s.name || s.id;
    if (only && !only.includes(name)) continue;
    const r = await page.evaluate((spec) => window.__render(spec), s);
    const file = path.join(out, `${name.replace(/\./g, '-')}.png`);
    await page.screenshot({ path: file });
    console.log(file, JSON.stringify(r));
  }
} finally { await browser.close(); await server.close(); }
