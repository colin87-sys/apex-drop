// The rider jank report (FABLE-ANIM-ASSESSMENT.md, stage 0): runs the real simulation, the displayed rider frame
// (src/render/riderFrame.js, the same code game.frame() runs) and the chase camera headlessly on scripted airs and
// prints the smoothness metrics J1 to J14 against their pass marks. The engine is tests/jank.mjs.
//
//   node tools/rider-jank.mjs                          the full report (every scenario, J10 and J11 runs), a table
//   node tools/rider-jank.mjs --scenario cork1440,spin540 --fps 30,60,120 [--jitter 0.3]   per-scenario metrics
//   node tools/rider-jank.mjs --json out.json          also write the numbers
//   node tools/rider-jank.mjs --strip dir [--landscape] [--scenario ...]   PNG frame strips (every 2nd frame,
//                                                       rider-centred 260 px crops at 3x a phone's CSS size)
//   --trick [--scenario spinClean,flipStomp] [--step 3]   the trick windows (FABLE-TRICK-JUMP-LANDING-ANIMATION-PLAN, T0): J35 to J48 and, with --step N, the
//                                                       per-frame table of the plan's section 1 (hips, spine, chest, head to the travel, hands, board)
//   --trickoff                                          run without the trick layer (?tricklayer=0), as --flowoff does for the flow layer
//   --flowoff                                          run with the flow layer off (?flowlayer=0); --every N: every Nth frame in a strip, --zoom Z: its scale (default 1.6, the whole rider)
//   node tools/rider-jank.mjs --ride                   only the ride report (FABLE-RIDE-LEAN-AND-FLOW-PLAN: J17 to
//                                                       J25 on the ground windows: carveWeave, popCarve, ...)
//   node tools/rider-jank.mjs --flow [--scenario flowLandStomp,flowPop] [--step 3]
//                                                       the flow windows (FABLE-FLOW-LAYER-PORT-PLAN, F0): J27 to J33, the
//                                                       landings' table, and with --step N the hips' height, the spine's
//                                                       pitch and the legs every Nth frame (the phase table)
// Ground windows (GROUND_NAMES) work with --scenario too, in --fps (their ride numbers) and --strip.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { runScenario, scenarioMetrics, fullReport, verdicts, METRICS, JUDGED, SCENARIO_NAMES, SCENARIOS, groundMetrics, groundReport, rideVerdicts, RIDE_METRICS, FLOW_NAMES, TRICK_NAMES, FLOW_METRICS, flowVerdicts, flowRun, landingOf } from '../tests/jank.mjs';
import { groundAt } from '../src/park/terrain.js';
import * as CONFIG from '../src/config.js';
import { trickRows, trickVerdicts, TRICK_METRICS } from '../tests/trickJank.mjs';
const { FLOWLAYER } = CONFIG;

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(`--${k}`); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : d; };
const scen = opt('scenario', 'all');
const names = scen === 'all' ? (opt('flow') ? FLOW_NAMES : opt('trick') ? TRICK_NAMES : SCENARIO_NAMES) : String(scen).split(',');
const fpsList = opt('fps') ? String(opt('fps')).split(',').map(Number) : null;
const jitter = +opt('jitter', 0);
const json = opt('json');
const strip = opt('strip');
const landscape = !!opt('landscape');
const rideOnly = !!opt('ride');
const flowOnly = !!opt('flow');
const trickOnly = !!opt('trick');
if (opt('trickoff') && CONFIG.TRICKLAYER) CONFIG.TRICKLAYER.ON = false; // --trickoff: the body without the trick layer (the before of a strip)
const trickOff = !!opt('trickoff');
const lookName = opt('look'); if (lookName && CONFIG.applyLook) CONFIG.applyLook(String(lookName)); // --look big: the strongest settings (?look=big)
if (opt('animold') && CONFIG.POSEANIM) CONFIG.POSEANIM.ON = false; // --animold: the old clip animator and its layers (?anim=old)
if (opt('carveroll') && CONFIG.POSEANIM) CONFIG.POSEANIM.CARVE_ROLL = +opt('carveroll'); // --carveroll 45: the pose animator's carve roll
const animOld = !!opt('animold');
if (opt('flowoff')) FLOWLAYER.ON = false; // --flowoff: today's body (the before of a strip)
const every = +opt('every', 2);
const zoom = +opt('zoom', 1.6); // strips: the camera's picture at this times a phone's CSS size (1.6 frames the whole rider; 3 the torso)

const result = {};
if (fpsList) {
  console.log('| scenario | fps | J1 | J1all | J2 | J3 | J4 | J5 | J6 | J7 move; bone | J8 | J9 thigh; arm | J12 | J13 | J14 | ms/frame |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const s of names) for (const fps of fpsList) {
    if (SCENARIOS[s].ground) {
      const g = groundMetrics(runScenario(s, { fps, jitter, portrait: !landscape }));
      result[`${s}@${fps}${jitter ? 'j' : ''}`] = g;
      console.log(`| ${s} | ${fps} | roll max ${g.roll.toFixed(1)} deg, per frame ${g.dRoll.toFixed(2)}, 2nd diff ${g.ddRoll.toFixed(2)}; landmark per frame ${g.move.toFixed(1)} cm, 2nd diff ${g.acc.toFixed(1)}; hand-overs: roll step ${g.hand.toFixed(2)}, move ${g.handMove.toFixed(1)} cm |`);
      continue;
    }
    const m = scenarioMetrics(runScenario(s, { fps, jitter, portrait: !landscape }));
    result[`${s}@${fps}${jitter ? 'j' : ''}`] = m;
    const f = (v, n = 1) => v.toFixed(n);
    console.log(`| ${s} | ${fps}${jitter ? ` +-${jitter * 100}%` : ''} | ${f(m.J1)} | ${f(m.J1all)} | ${f(m.J2)} | ${f(m.J3)} | ${f(m.J4)} | ${f(m.J5)} | ${f(m.J6)} | ${f(m.J7move)}; ${f(m.J7bone)} | ${f(m.J8, 3)} | ${f(m.J9thigh, 0)}; ${f(m.J9arm, 0)} | ${f(m.J12, 2)} | ${f(m.J13)} | ${f(m.J14, 2)} | ${f(m.ms, 3)} |`);
  }
} else if (flowOnly) {
  printFlow();
} else if (trickOnly) {
  printTrick();
} else if (rideOnly) {
  printRide();
} else if (!strip || opt('report')) {
  const rep = fullReport({ portrait: !landscape });
  const v = verdicts(rep);
  result.report = rep; result.verdicts = v;
  console.log(`Rider jank report (${landscape ? 'landscape' : 'portrait'}, 60 fps unless said)\n`);
  console.log('| # | Metric | Before (assessment) | Now | Pass | |');
  console.log('|---|---|---|---|---|---|');
  const rows = [...METRICS.slice(0, 9), { id: 'J10' }, { id: 'J11' }, ...METRICS.slice(9)];
  for (const M of rows) {
    if (M.id === 'J10') { console.log(`| J10 | turn rate per displayed frame, unevenness against a local mean (%): 60 fps; 30% jitter; 120 fps | 16; 28; 20 | ${v.J10.text} | <= 3 each | ${v.J10.ok ? 'pass' : 'FAIL'} |`); continue; }
    if (M.id === 'J11') { console.log(`| J11 | same shown time, body landmarks, 30 against 120 fps: mean / max (cm) | 2.5 / 50 | ${v.J11.text} | <= 0.5 / <= 3 | ${v.J11.ok ? 'pass' : v.J11.meanOk ? 'mean pass, max FAIL' : 'FAIL'} |`); continue; }
    console.log(`| ${M.id} | ${M.what} | ${M.before} | ${v[M.id].text} | ${M.limit} | ${v[M.id].ok ? 'pass' : 'FAIL'} |`);
  }
  const ms = Object.values(rep.per).map((m) => m.ms);
  console.log(`\nrider frame cost (animator + trick rotation, Node): mean ${(ms.reduce((a, b) => a + b, 0) / ms.length).toFixed(3)} ms per frame`);
  console.log(`judged on: ${Object.entries(JUDGED).map(([k, s]) => `${k} ${s.length === SCENARIO_NAMES.length ? 'all' : s.join('/')}`).join('; ')}`);
  printRide();
}
function printRide() {
  const g = groundReport({ portrait: !landscape });
  const v = rideVerdicts(g);
  result.ride = { per: g.per, j23: g.j23, verdicts: v };
  console.log(`\nRide report (FABLE-RIDE-LEAN-AND-FLOW-PLAN 4.2: ground windows with the finger steering, ${landscape ? 'landscape' : 'portrait'}, 60 fps)\n`);
  console.log('| # | Metric | Before (plan, 1.2 to 1.4) | Now | Pass | Stage | |');
  console.log('|---|---|---|---|---|---|---|');
  for (const M of RIDE_METRICS) console.log(`| ${M.id} | ${M.what} | ${M.before} | ${v[M.id].text} | ${M.limit} | P${M.stage} | ${v[M.id].ok ? 'pass' : 'FAIL'} |`);
}
if (json) fs.writeFileSync(json, JSON.stringify(result, null, 1));

if (strip) {
  fs.mkdirSync(strip, { recursive: true });
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const { createServer } = await import('vite');
  const server = await createServer({ configFile: path.join(root, 'vite.config.js'), server: { port: 5192, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
  await server.listen();
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const cols = 10, cell = 260;
  try {
    for (const s of names) {
      const run = runScenario(s, { fps: 60, portrait: !landscape, keep: true });
      const land = run.frames.findIndex((f, i) => i > 0 && run.frames[i - 1].mode === 'AIR' && f.mode !== 'AIR' && f.t > 0.1);
      const landT = land >= 0 ? run.frames[land].t : Infinity;
      const pick = run.frames.filter((f) => f.t >= -0.1 && f.t <= landT + 0.4).filter((f, i) => i % every === 0);
      const frames = pick.map((f) => ({ q: f.q, view: f.view, cam: f.cam, ground: groundAt(f.view.x, f.view.z), label: `${f.t.toFixed(2)} ${f.mode === 'AIR' ? '' : f.mode}` }));
      const rows = Math.ceil(frames.length / cols);
      const page = await browser.newPage({ viewport: { width: cols * cell, height: rows * cell }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => console.error('page error', e.message));
      await page.goto('http://127.0.0.1:5192/?view=rider&set=strip', { waitUntil: 'load' });
      await page.waitForFunction(() => typeof window.__strip === 'function', null, { timeout: 120000 });
      await page.evaluate(({ cols, cell, frames, zoom }) => {
        window.__strip({ cols, cell, frames, zoom });
        const box = document.createElement('div');
        box.style.cssText = `position:fixed;inset:0;display:grid;grid-template-columns:repeat(${cols},${cell}px);grid-auto-rows:${cell}px;pointer-events:none;font:600 13px system-ui;color:#24324a;`;
        for (const f of frames) { const d = document.createElement('div'); d.textContent = f.label; d.style.cssText = 'padding:4px 6px;border:1px solid rgba(36,50,74,0.15);'; box.appendChild(d); }
        document.body.appendChild(box);
      }, { cols, cell, frames, zoom });
      await page.waitForFunction(() => window.__stripDone === true, null, { timeout: 300000 });
      const file = path.join(strip, `${s}-${FLOWLAYER.ON ? '' : 'off-'}${trickOff ? 'trickoff-' : ''}${animOld ? 'old-' : ''}${lookName ? 'look' + lookName + '-' : ''}${landscape ? 'landscape' : 'portrait'}.png`);
      await page.screenshot({ path: file });
      await page.close();
      console.log('strip', file, `${frames.length} frames`);
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

// F0: the flow windows. The phase table is the hips' height above the board (m), the spine's pitch from vertical
// (deg, + forward), the smaller leg (m), and the clips, at every --step th frame.
function printFlow() {
  const step = +opt('step', 0);
  if (step) for (const n of names) {
    const r = flowRun(n);
    console.log(`\n== ${n}: ${r.events.filter((e) => ['takeoff', 'land', 'stomp', 'pop', 'hop', 'grind'].includes(e.type)).map((e) => `${e.t} ${e.type} ${e.kind || ''} ${e.grade || ''} ${e.stomp || ''}`.trim()).join(' | ')}`);
    r.frames.filter((f) => f.t >= 0).forEach((f, i) => {
      if (i % step) return;
      console.log(`${f.t.toFixed(3)} ${f.mode.padEnd(5)} hip ${f.m.hip.toFixed(3)} pitch ${f.m.pitch.toFixed(1)} leg ${f.m.leg.toFixed(3)} hands ${f.m.hands.toFixed(2)}${f.left != null ? ` left ${f.left.toFixed(2)}` : ''}${f.flow ? ` flow ${f.flow.phase} ${f.flow.stretch.toFixed(2)} own ${f.flow.own.toFixed(2)}` : ''} ${f.clips.map((c) => c.replace('board_', '')).join(',')}`);
    });
  }
  console.log('\n| landing | grade | air (s) | drop (m) | impact (m/s) | cased | bottom hips (m) | bottom at (s) | standing at (s) |');
  console.log('|---|---|---|---|---|---|---|---|---|');
  const land = {};
  for (const n of FLOW_NAMES.filter((x) => /^flowLand|flowGrabLand|flowPop|flowHop/.test(x))) {
    const l = landingOf(flowRun(n));
    if (!l) continue;
    land[n] = { grade: l.grade, bottom: l.bottom, bottomU: l.bottomU, stand: l.stand, ...l.ev };
    console.log(`| ${n} | ${l.grade} | ${(l.ev.airTime ?? 0).toFixed(2)} | ${l.ev.drop != null && !Number.isNaN(l.ev.drop) ? l.ev.drop.toFixed(1) : '-'} | ${l.ev.impact.toFixed(1)} | ${l.ev.cased ? 'yes' : ''} | ${l.bottom.toFixed(3)} | +${l.bottomU.toFixed(2)} | ${l.stand == null ? '-' : `+${l.stand.toFixed(2)}`} |`);
  }
  const v = flowVerdicts();
  result.flow = { landings: land, verdicts: v };
  console.log('\n| # | Metric | Now | Pass | Stage | |');
  console.log('|---|---|---|---|---|---|');
  for (const M of FLOW_METRICS) console.log(`| ${M.id} | ${M.what} | ${v[M.id].text} | ${M.limit} | F${M.stage} | ${v[M.id].ok ? 'pass' : 'FAIL'} |`);
}

// T0: the trick windows. The per-frame table is the hips above the board (m), the smaller leg (m), the spine from vertical (deg),
// the chest on the hips and the head on the chest (deg), where the head faces against the travel (deg yaw, deg elevation),
// the hands under the shoulders (m), the board's height and tilt, the grip's reach and the clips, at every --step th frame.
function printTrick() {
  const step = +opt('step', 0);
  if (step) for (const n of names) {
    const { run, rows } = trickRows(n);
    console.log(`\n== ${n}: air ${run.air != null ? run.air.toFixed(2) : '-'} | ${run.events.filter((e) => ['takeoff', 'land', 'stomp', 'trick-start', 'trick-end', 'grab', 'pop'].includes(e.type)).map((e) => `${e.t} ${e.type} ${e.kind || e.name || ''} ${e.grade || ''}`.trim()).join(' | ')}`);
    console.log('t mode act | omega | hip leg spine | chestTw headTw headTravYaw headElev | handsY L/R | boardY tilt | reach L/R | squash | clips');
    const f = (x, n = 1) => (x == null || Number.isNaN(x) ? '-' : x.toFixed(n));
    rows.forEach((r, i) => {
      if (i % step || r.t < -0.3) return;
      console.log(`${f(r.t, 2)} ${r.mode.padEnd(4)} ${String(r.active || '-').padEnd(5)} | ${f(r.omega, 0)} | ${f(r.hip, 3)} ${f(r.leg, 3)} ${f(r.spine, 0)} | ${f(r.chestTwist, 0)} ${f(r.headTwist, 0)} ${f(r.headTravelYaw, 0)} ${f(r.headElev, 0)} | ${f(r.hLy, 2)}/${f(r.hRy, 2)} | ${f(r.boardY, 3)} ${f(r.boardTilt, 0)} | ${f(r.rL, 2)}/${f(r.rR, 2)} | ${f(r.squash, 2)} | ${r.clips}${r.left != null ? ` left ${f(r.left, 2)}` : ''}`);
    });
  }
  const v = trickVerdicts();
  result.trick = v;
  console.log('\n| # | Metric | Today (plan) | Now | Pass | Stage | |');
  console.log('|---|---|---|---|---|---|---|');
  for (const M of TRICK_METRICS) console.log(`| ${M.id} | ${M.what} | ${M.before} | ${v[M.id].text} | ${M.limit} | T${M.stage} | ${M.value ? (v[M.id].ok ? 'pass' : 'FAIL') : 'later'} |`);
}
