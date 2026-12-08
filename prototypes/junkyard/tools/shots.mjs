// Playwright screenshots of the prototype. Starts its own Vite dev server, opens headless Chromium (software
// WebGL), visits each shot's URL, waits for the page to say it is ready, saves a PNG and the render stats.
//
//   node tools/shots.mjs --set step03 --out /path/to/folder
//   node tools/shots.mjs --set step03 --only start-pad[,another]
//   node tools/shots.mjs --paint --out dir      (the look plan's ten stills: the set `paint`)
//
// Pages signal readiness with window.__shotReady = true (or window.__ready when a shot sets no wait).
// Stats (draw calls, triangles, console errors) go to <out>/shots.json.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

const VIEW = {
  landscape: { width: 844, height: 390 },
  portrait: { width: 390, height: 844 },
  desktop: { width: 1280, height: 720 },
  map: { width: 1344, height: 1392 },
  sheet: { width: 1200, height: 900 },
};


// the glacier look plan's six fixed cameras (px, height above the snow, pz, look px, look height above the snow, look pz, fov). pz grows down the hill.
export const GLOOK_CAMS = {
  'G1-vista': 'at:-30,3,-112,-30,-8,200,75', // the start crest, looking down the fall line at the valley
  'G2-sun': 'at:92,3.5,630,18,22,697,70', // beside kicker MJ16, looking toward the sun (48 degrees left of downhill)
  'G3-pipe': 'at:-30,3,60,-100,10,90,70', // beside the half pipe wall, across the slope
  'G4-park': 'at:-40,25,640,-40,35,860,62', // 25 m over the mid park, looking down the hill
  'G5-back': 'at:-20,4,1250,-20,20,800,62', // from the lower third, looking back up
  'G6-side': 'at:60,4,800,-340,10,800,62', // across the fall line to the left edge of the play region
};

// the Yard look pass's fixed cameras (map 1; same format as GLOOK_CAMS). Never change these numbers once round 0 is shot.
export const YLOOK_CAMS = {
  'Y1-vista': 'at:0,3,-20,0,-12,320,75', // the summit pad, down the fall line
  'Y2-sun': 'at:10,3,380,-60,14,470,70', // above the Crossroads, toward the sun (left of downhill)
  'Y3-crane': 'at:-40,5,500,-110,2,620,66', // into the Crane Yard
  'Y4-park': 'at:0,25,470,0,0,720,62', // 25 m over the Crossroads, down over Blocktown
  'Y5-back': 'at:0,4,1500,0,24,1000,62', // from the Proving Line, back up the hill
  'Y6-side': 'at:40,4,1000,-400,10,1000,62', // across the fall line to the left
};
// the 540 INDY visual pass: the same kind of six fixed cameras as GLOOK_CAMS, on that course (pz 0 at the start arch, finish arch at pz 826). Run with --map indy540.
export const ILOOK_CAMS = {
  'I1-vista': 'at:-10,4,12,0,-8,300,75', // just past the start arch, looking down the course
  'I2-sun': 'at:14,3.5,300,-10,16,420,70', // mid course, chase-height, toward the sun side
  'I3-side': 'at:60,5,420,-200,8,440,62', // across the fall line to the left of the course
  'I4-park': 'at:0,25,220,0,35,460,62', // 25 m over Zone 2, looking down the course
  'I5-back': 'at:0,4,820,0,20,420,62', // from the finish arch, looking back up
  'I6-side': 'at:-50,5,560,220,8,580,62', // across the fall line to the right of the course
};

// Shot sets per build step. `q` is the query string; `wait` the window flag that means ready.
export const SETS = {
  // glacier map (map 2): the summit, a kicker in the air, a rail, the pipe, the icefall, the Sendoff, the finish; the title chip and the
  // pause menu's MAP button. Run with --map glacier (the page then loads ?map=glacier).
  glacier: [
    ...[['start', 'main', 0.05], ['serac-kicker-air', 'main', 12.6], ['icefall-air', 'main', 41.8], ['sendoff-air', 'main', 97.6], ['finish', 'main', 114.5],
      ['rail-funbox', 'courts', 21.2], ['blue-pipe', 'yard', 63.4], ['crevasse-air', 'main', 36.0]]
      .map(([name, line, t]) => ({ name: `glacier-${name}`, q: `?line=${line}&t=${t}&freeze=1&tricks=0`, view: 'landscape', wait: '__shotReady', settle: 1500 })),
    { name: 'glacier-selector-title', q: '?', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'glacier-selector-pause', q: '?', view: 'landscape', wait: '__shotReady', settle: 1500, eval: 'window.__game.hud.showPause(true, [])' },
  ],
  // glacier look plan PR 0: the fixed viewpoints the look rounds are judged from (never change these numbers; PLAN.md section 3). Run with --map glacier.
  // G1 to G6 are free cameras (?cam=at:px,h,pz,lookPx,lookH,lookPz[,fov]) with no HUD, in both orientations; G7 is three real game frames with the HUD on.
  glook: [
    ...Object.entries(GLOOK_CAMS).flatMap(([name, cam]) => ['landscape', 'portrait'].map((view) => ({ name: `${name}-${view}`, q: `?cam=${encodeURIComponent(cam)}&hud=0&tier=medium&freeze=1&tricks=0`, view, dpr: 1, wait: '__ready', settle: 2500 }))),
    ...[['a', 12.6], ['b', 41.8], ['c', 97.6]].flatMap(([k, t]) => ['landscape', 'portrait'].map((view) => ({ name: `G7${k}-ride-${view}`, q: `?line=main&t=${t}&tier=medium&freeze=1&tricks=0`, view, dpr: 1, wait: '__shotReady', settle: 1500 }))),
  ],
  // the Yard look pass (map 1): Y1 to Y6 free cameras without HUD, and three ride frames with the HUD on
  ylook: [
    ...Object.entries(YLOOK_CAMS).flatMap(([name, cam]) => ['landscape', 'portrait'].map((view) => ({ name: `${name}-${view}`, q: `?cam=${encodeURIComponent(cam)}&hud=0&tier=medium&freeze=1&tricks=0`, view, dpr: 1, wait: '__ready', settle: 6000 }))),
    ...[['a', 8], ['b', 30], ['c', 60]].map(([k, t]) => ({ name: `Y7${k}-ride-landscape`, q: `?line=main&t=${t}&tier=medium&freeze=1&tricks=0`, view: 'landscape', dpr: 1, wait: '__shotReady', settle: 1500 })),
  // the 540 INDY visual pass (ILOOK_CAMS): free cameras in both orientations, then three ride frames on the main line. Run with --map indy540.
  ilook: [
    ...Object.entries(ILOOK_CAMS).flatMap(([name, cam]) => ['landscape', 'portrait'].map((view) => ({ name: `${name}-${view}`, q: `?cam=${encodeURIComponent(cam)}&hud=0&tier=medium&freeze=1&tricks=0`, view, dpr: 1, wait: '__ready', settle: 2500 }))),
    ...[['a', 8], ['b', 25], ['c', 42]].flatMap(([k, t]) => ['landscape', 'portrait'].map((view) => ({ name: `I7${k}-ride-${view}`, q: `?line=main&t=${t}&tier=medium&freeze=1&tricks=0`, view, dpr: 1, wait: '__shotReady', settle: 1500 }))),
  ],
  // round 2 N5 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 6.4): the Shelf as a cliff from the top of the face, its card,
  // its lip and from below; the trail signs; the split sign's second line
  n5: [
    ...[['courts-163', 18.3], ['shelf-card', 24.8], ['shelf-lip', 26.3]].flatMap(([name, t]) => ['portrait', 'landscape'].map((view) => ({ name: `n5-${name}-${view}`, q: `?line=courts&t=${t}&freeze=1&tricks=0`, view, wait: '__shotReady', settle: 1500 }))),
    ...[['shelf-below', '112,2,345,115,3,300'], ['shelf-side', '84,4,318,115,3,298'], ['trail-signs', '106,2,152,110,1.5,172'], ['warning', '112,2,254,111,1.8,262'], ['split-sign', '8,2.2,2,4,3.5,16']]
      .map(([name, cam]) => ({ name: `n5-${name}`, q: `?cam=at:${cam}`, view: 'landscape', wait: '__ready', settle: 1500 })),
  ],
  // zone themes Z3b: the Backcountry rebuilt (the Pass to the Shelf and over the cabin; the Spine's tree run)
  z3b: [
    ['pass-drift', 'courts', 20.6], ['pass-shelf-lip', 'courts', 26.3], ['pass-shelf-air', 'courts', 27.4], ['pass-cannon', 'courts', 32.4],
    ['spine-windlip', 'spurRight', 19.8], ['spine-log', 'spurRight', 24.9], ['spine-cornice', 'spurRight', 30.2],
  ].flatMap(([name, line, t]) => ['portrait', 'landscape'].map((view) => ({ name: `z3b-${name}-${view}`, q: `?line=${line}&t=${t}&freeze=1&tricks=0`, view, wait: '__shotReady', settle: 1500 }))),
  // zone themes Z2: each zone 1.5 s after the line enters it (the grade, the flurry, the name card with its sub-line)
  // lane themes L4: the four lane signs from the main line's approach, the painted lines, and the HUD's banners
  lanes: [
    ['top-sign', 'main', 2.4], ['top-paint', 'main', 4.6], ['top-banner', 'main', 3.5], ['blocktown-sign', 'main', 26.4], ['blocktown-paint', 'main', 31.6],
    ['fork-sign', 'main', 58.4], ['proving-sign', 'main', 66.6], ['proving-paint', 'main', 70.4], ['yard-banner', 'yard', 8.2],
  ].map(([name, line, t]) => ({ name: `lanes-${name}`, q: `?line=${line}&t=${t}&freeze=1&tricks=0`, view: 'portrait', wait: '__shotReady', settle: 1500 })),
  lanecams: [
    ['top', '0,2.5,-4,0,3.5,16'], ['blocktown', '0,2.5,405,0,3.5,428'], ['fork', '-34,2.5,764,-24,3.5,786'], ['proving', '-14,2.5,878,-20,3.5,900'],
    ['top-paint', '0,6,28,0,0,70'], ['proving-paint', '-6,7,925,0,0,975'],
  ].map(([name, cam]) => ({ name: `lanecam-${name}`, q: `?cam=at:${cam}`, view: 'landscape', wait: '__ready', settle: 1500 })),
  z2: [
    ['windlip', 'main', 5], ['sisters', 'main', 15], ['flume', 'yard', 17.5], ['backcountry', 'courts', 19.2], ['backcountry-deep', 'courts', 27],
    ['crossroads', 'main', 31.5], ['blocktown', 'main', 36], ['craneyard', 'yard', 39], ['courts', 'courts', 42], ['fork', 'main', 60],
    ['trough', 'yard', 68], ['luge', 'yard', 95], ['proving', 'main', 69], ['garden', 'main', 117], ['lastsend', 'main', 134],
  ].map(([name, line, t]) => ({ name: `z2-${name}`, q: `?line=${line}&t=${t}&freeze=1`, view: 'portrait', wait: '__shotReady', settle: 1500 }))
    .concat([{ name: 'z2-backcountry-landscape', q: '?line=courts&t=19.2&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 }]),
  // park v2, step 3: stills of the streamed mountain, and the summit-to-finish ride on bare snow (the autopilot on
  // `main`): a frame every 2 s, each checked for holes (src/debug/holeCheck.js)
  v2step03: [
    { name: 'summit-ride', q: '?start=summit&t=0.05&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'summit-view', q: '?view=look&cam=summitView', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'garden-start', q: '?view=look&cam=start', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'garden-overview', q: '?view=look&cam=overview', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'summit-portrait', q: '?start=summit&t=0.05&freeze=1', view: 'portrait', wait: '__shotReady', settle: 1500 },
    // the fog: the plan's 0.0014 (above) against 0.00088, which gives the plan's "8% at 1.8 km"
    { name: 'summit-view-fog00088', q: '?view=look&cam=summitView&fog=0.00088', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'summit-ride-fog00088', q: '?start=summit&t=0.05&freeze=1&fog=0.00088', view: 'landscape', wait: '__shotReady', settle: 1500 },
  ],
  // park v2, step 4: the main line in grey boxes, stills along the autopilot's ride (times from the summit)
  // park v2, step 6: the three lines from the summit, the side lines' features and the lane switches
  // fidelity pass (after the fun pass): crisp kickers, The Spiral and the splash pad, the Courts' net, pool and
  // slides, the concrete panels and graffiti pieces
  v2fidelity: [
    { name: 'a-sister-one-kicker', q: '?t=14.6&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'b-spiral', q: '?line=yard&t=52.6&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'c-splash-pad', q: '?line=yard&t=55.0&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'd-courts-net', q: '?line=courts&t=42.5&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'e-courts-pool', q: '?line=courts&t=47.0&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'f-shell-concrete', q: '?line=yard&t=46.6&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'g-blocktown-concrete', q: '?t=39.3&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
  ],
  v2step06: [
    { name: 'a-split-sign', q: '?t=1.2&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'b-spill-left', q: '?line=yard&t=5.5&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'c-spill-right', q: '?line=courts&t=5.5&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'd-scoop-air', q: '?line=yard&t=19.6&freeze=1&perf=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'e-flume', q: '?line=yard&t=26.5&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'f-yard-gate', q: '?line=yard&t=29.0&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'g-plumb', q: '?line=yard&t=39.2&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'h-shell', q: '?line=yard&t=46.6&freeze=1&perf=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'i-showroom-rail', q: '?line=yard&t=50.6&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'j-sump', q: '?line=yard&t=55.6&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'k-trough-pipe', q: '?line=yard&t=78.0&freeze=1&perf=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'l-fence-hopper', q: '?line=yard&t=94.5&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'm-wedge', q: '?line=courts&t=18.5&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'n-cannon-air', q: '?line=courts&t=31.6&freeze=1&perf=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'o-courts', q: '?line=courts&t=45.0&freeze=1&perf=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'p-backstop', q: '?line=courts&t=56.6&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'q-understudy', q: '?line=courts&t=93.4&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'r-sister-one', q: '?t=15.5&freeze=1&perf=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 's-cabins', q: '?t=21.8&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 't-blocktown-stairs', q: '?t=35.8&freeze=1&perf=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'u-gate-wall', q: '?t=39.3&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'v-roof-gap', q: '?t=50.0&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'w-big-lean', q: '?t=55.0&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'x-proving-stairs', q: '?t=69.5&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'y-king-lip', q: '?t=86.6&freeze=1&perf=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'z-last-send', q: '?t=142.0&freeze=1&perf=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'z2-finish-arch', q: '?t=150.5&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
  ],
  v2step04: [
    { name: 'a-summit-start', q: '?t=0.05&freeze=1&perf=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'b-windlip-air', q: '?t=11.4&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'c-sister-one-air', q: '?t=16.8&freeze=1&perf=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'd-sister-two-cabins', q: '?t=21.6&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'e-blocktown-stairs', q: '?t=35.8&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'f-gate-wall-ride', q: '?t=39.3&freeze=1&perf=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'g-roof-gap', q: '?t=51.0&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'h-big-lean', q: '?t=55.0&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'i-proving-rails', q: '?t=71.5&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'j-king-air', q: '?t=87.6&freeze=1&perf=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'k-plunge', q: '?t=136&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'l-last-send-air', q: '?t=144.0&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'm-finish-arch', q: '?t=150.5&freeze=1&perf=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'm2-finish-card', q: '?t=154.6&freeze=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'n-king-air-portrait', q: '?t=87.6&freeze=1', view: 'portrait', wait: '__shotReady', settle: 1500 },
  ],
  v2step03ride: [
    { name: 'ride', q: '?start=summit&t=0.01&drive=1', view: 'landscape', wait: '__shotReady', ride: { every: 2, until: 2300, maxS: 200 }, dpr: 1 },
  ],
  // park v2, step 2: the Garden's lines ride as today under the new physics
  v2step02: [
    { name: 'ride-right-pipe', q: '?line=right&t=4.0&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'ride-right-boom', q: '?line=right&t=10.3&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'ride-left-car-gap', q: '?line=left&t=8.95&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'ride-portrait', q: '?line=right&t=10.3&freeze=1', view: 'portrait', wait: '__shotReady', settle: 600 },
  ],
  // park v2, step 1: the Scrap Garden at its new place, its gate, and the bare mountain above it
  v2step01: [
    { name: 'garden-start', q: '?view=look&cam=start', view: 'landscape', wait: '__shotReady' },
    { name: 'garden-d1', q: '?view=look&cam=d1', view: 'landscape', wait: '__shotReady' },
    { name: 'garden-overview', q: '?view=look&cam=overview', view: 'landscape', wait: '__shotReady' },
    { name: 'garden-gate', q: '?view=look&cam=gardenGate', view: 'landscape', wait: '__shotReady' },
    { name: 'garden-wall', q: '?view=look&cam=wall', view: 'landscape', wait: '__shotReady' },
    { name: 'summit', q: '?view=look&cam=summitView', view: 'landscape', wait: '__shotReady' },
    { name: 'ride-right-pipe', q: '?line=right&t=4.0&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'ride-left-kink', q: '?line=left&t=3.9&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'garden-start-portrait', q: '?view=look&cam=start', view: 'portrait', wait: '__shotReady' },
  ],
  step01: [
    { name: 'blue-landscape', q: '?vendor=1', view: 'landscape', wait: '__vendor', settle: 1200 },
    { name: 'blue-portrait', q: '', view: 'portrait', settle: 1200 },
  ],
  step02: [
    { name: 'debug-map', q: '?view=map', view: 'map', wait: '__shotReady', dpr: 1 },
    { name: 'grey-start', q: '?view=grey&cam=start', view: 'landscape', wait: '__shotReady' },
    { name: 'grey-terrace-b', q: '?view=grey&cam=terraceB', view: 'landscape', wait: '__shotReady' },
    { name: 'grey-pit', q: '?view=grey&cam=pit', view: 'landscape', wait: '__shotReady' },
    { name: 'grey-overview', q: '?view=grey&cam=overview', view: 'landscape', wait: '__shotReady' },
    { name: 'grey-portrait', q: '?view=grey&cam=start', view: 'portrait', wait: '__shotReady' },
  ],
  step03: [
    { name: 'start-pad', q: '?view=look&cam=start', view: 'landscape', wait: '__shotReady' },
    { name: 'd1', q: '?view=look&cam=d1', view: 'landscape', wait: '__shotReady' },
    { name: 'r1', q: '?view=look&cam=r1', view: 'landscape', wait: '__shotReady' },
    { name: 'd1-close', q: '?view=look&cam=d1close', view: 'landscape', wait: '__shotReady' },
    { name: 'toward-sun', q: '?view=look&cam=sun', view: 'landscape', wait: '__shotReady' },
    { name: 'left-bank', q: '?view=look&cam=bank', view: 'landscape', wait: '__shotReady' },
    { name: 'start-portrait', q: '?view=look&cam=start', view: 'portrait', wait: '__shotReady' },
  ],
  step04: [
    { name: 'ride-start', q: '?t=0.6&freeze=1', view: 'landscape', wait: '__shotReady' },
    { name: 'ride-k1-air', q: '?t=3.0&freeze=1', view: 'landscape', wait: '__shotReady' },
    { name: 'ride-d1-roof', q: '?t=3.55&freeze=1', view: 'landscape', wait: '__shotReady' },
    { name: 'ride-k4-air', q: '?t=8.2&freeze=1', view: 'landscape', wait: '__shotReady' },
    { name: 'ride-k6-air', q: '?t=11.6&freeze=1', view: 'landscape', wait: '__shotReady' },
    { name: 'ride-pit', q: '?t=14.5&freeze=1', view: 'landscape', wait: '__shotReady' },
    { name: 'ride-portrait', q: '?t=3.0&freeze=1', view: 'portrait', wait: '__shotReady' },
    { name: 'ride-live', q: '', view: 'landscape', wait: '__shotReady', settle: 3000 },
  ],
  step05: [
    { name: 'title', q: '', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'gold-zone-k1', q: '?t=2.25&freeze=1&play=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'gold-zone-k6', q: '?t=10.6&freeze=1&play=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'title-portrait', q: '', view: 'portrait', wait: '__shotReady', settle: 1500 },
    { name: 'ride-portrait', q: '?t=2.25&freeze=1&play=1', view: 'portrait', wait: '__shotReady', settle: 600 },
  ],
  step06: [
    { name: 'right-p1-pipe', q: '?line=right&t=4.0&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'right-pipe-gap', q: '?line=right&t=4.45&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'right-boom-gap', q: '?line=right&t=9.55&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'right-boom-r4b', q: '?line=right&t=10.3&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'left-kink-r1', q: '?line=left&t=3.9&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'left-car-gap', q: '?line=left&t=8.95&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'left-handrail', q: '?line=left&t=14.45&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'tow-gate', q: '?line=right&t=17.3&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'tow-ride', q: '?line=right&t=21.5&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'rail-portrait', q: '?line=right&t=10.3&freeze=1', view: 'portrait', wait: '__shotReady', settle: 600 },
  ],
  step07: [
    { name: 'k1-spin', q: '?t=3.05&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'k4-spin-grab', q: '?t=8.42&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'k6-cork', q: '?t=11.5&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'k6-landing-grade', q: '?t=12.36&freeze=1', view: 'landscape', wait: '__shotReady', settle: 500 },
    { name: 'line-timer', q: '?t=16.6&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'gap-stamp', q: '?line=right&t=4.76&freeze=1', view: 'landscape', wait: '__shotReady', settle: 500 },
    { name: 'pause-spots', q: '?t=16.6&freeze=1&pause=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'hud-portrait', q: '?t=12.36&freeze=1', view: 'portrait', wait: '__shotReady', settle: 500 },
    { name: 'live-title', q: '', view: 'landscape', wait: '__shotReady', settle: 4000 },
  ],
  // rider retarget pass (v2-rider): the six moves from the video, from the three-quarter, chase and face cameras
  v2rider: [
    { name: 'moves', q: '?view=rider&set=moves', view: 'sheet', wait: '__shotReady', settle: 300 },
    { name: 'moves-chase', q: '?view=rider&set=moves&cam=chase', view: 'sheet', wait: '__shotReady', settle: 300 },
    { name: 'moves-face', q: '?view=rider&set=moves&cam=face', view: 'sheet', wait: '__shotReady', settle: 300 },
    // the same moves in the game, on the main line's autopilot (times from the summit)
    { name: 'g1-riding', q: '?t=4.0&freeze=1&play=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'g2-pop', q: '?t=7.4&freeze=1&play=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'g3-spin', q: '?t=16.6&freeze=1&play=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'g4-flip', q: '?t=11.2&freeze=1&play=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'g5-landing', q: '?t=8.16&freeze=1&play=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'g6-rail', q: '?t=35.9&freeze=1&play=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'g7-wall', q: '?t=39.3&freeze=1&play=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
  ],
  // collisions stage C8: the knockback pose from the impact to the stand-up, and the lighter hits (three cameras)
  knock: [
    { name: 'knock', q: '?view=rider&set=knock', view: 'sheet', wait: '__shotReady', settle: 300 },
    { name: 'knock-face', q: '?view=rider&set=knock&cam=face', view: 'sheet', wait: '__shotReady', settle: 300 },
    { name: 'knock-chase', q: '?view=rider&set=knock&cam=chase', view: 'sheet', wait: '__shotReady', settle: 300 },
  ],
  step08: [
    { name: 'contact-sheet', q: '?view=rider', view: 'sheet', wait: '__shotReady', settle: 300 },
    { name: 'contact-sheet-face', q: '?view=rider&cam=face', view: 'sheet', wait: '__shotReady', settle: 300 },
    { name: 'contact-sheet-chase', q: '?view=rider&cam=chase', view: 'sheet', wait: '__shotReady', settle: 300 },
    { name: 'ride-start', q: '?t=1.8&freeze=1&play=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'k1-spin', q: '?t=3.05&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'k4-spin-grab', q: '?t=8.42&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'k6-cork', q: '?t=11.5&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'carve', q: '?t=6.2&freeze=1&play=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'rail-r4b', q: '?line=right&t=10.3&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'pipe-p1', q: '?line=right&t=4.0&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'tow-ride', q: '?line=right&t=21.5&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'ride-portrait', q: '?t=3.05&freeze=1', view: 'portrait', wait: '__shotReady', settle: 600 },
    { name: 'live-title', q: '', view: 'landscape', wait: '__shotReady', settle: 4000 },
  ],
  // The 12 fixed camera spots (plan, tools table), the start pad also in portrait, and two riding frames.
  step09: [
    ...['start', 'd1', 'd1close', 'r1', 'sun', 'bank', 'leftLine', 'terraceB', 'bus', 'hoop', 'pit', 'overview']
      .map((c, i) => ({ name: `${String(i + 1).padStart(2, '0')}-${c}`, q: `?view=look&cam=${c}`, view: 'landscape', wait: '__shotReady' })),
    { name: '13-wall', q: '?view=look&cam=wall', view: 'landscape', wait: '__shotReady' },
    { name: '14-start-portrait', q: '?view=look&cam=start', view: 'portrait', wait: '__shotReady' },
    { name: '15-ride-k4', q: '?t=8.42&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: '16-rail-r4b', q: '?line=right&t=10.3&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
  ],
  step10: [
    { name: 'carve-spray', q: '?t=6.2&freeze=1&play=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'k1-landing-burst', q: '?t=3.62&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'boom-sparks', q: '?line=right&t=10.3&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'pipe-dust', q: '?line=right&t=4.0&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'speed-k4', q: '?t=8.0&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'flow-ribbon', q: '?t=16.0&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'tracks-lap2', q: '?t=52&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'portrait', q: '?t=6.2&freeze=1&play=1', view: 'portrait', wait: '__shotReady', settle: 600 },
  ],
  step11: [
    { name: 'title', q: '', view: 'landscape', wait: '__shotReady', settle: 2500 },
    { name: 'title-portrait', q: '', view: 'portrait', wait: '__shotReady', settle: 2500 },
    { name: 'hint-tap', q: '?t=1.7&freeze=1&play=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'hint-flick', q: '?t=2.9&freeze=1&play=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'hint-lean', q: '?line=left&t=3.9&freeze=1&hints=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'pause-menu', q: '?t=16.6&freeze=1&pause=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'pause-portrait', q: '?t=16.6&freeze=1&pause=1', view: 'portrait', wait: '__shotReady', settle: 600 },
  ],
  // Release: the 12 fixed cameras (contact sheet), the busiest riding view, the pause menu's frame counter
  step12: [
    ...['start', 'd1', 'd1close', 'r1', 'sun', 'bank', 'leftLine', 'terraceB', 'bus', 'hoop', 'pit', 'overview']
      .map((c, i) => ({ name: `${String(i + 1).padStart(2, '0')}-${c}`, q: `?view=look&cam=${c}`, view: 'landscape', wait: '__shotReady' })),
    { name: 'busiest-tracks-lap2', q: '?t=52&freeze=1', view: 'landscape', wait: '__shotReady', settle: 600 },
    { name: 'pause-frame-counter', q: '?t=16.6&freeze=1&pause=1', view: 'landscape', wait: '__shotReady', settle: 1500 },
    { name: 'low-tier-ride', q: '?t=8.42&freeze=1&tier=low', view: 'landscape', wait: '__shotReady', settle: 600 },
  ],
  // look plan L0 (junkyard-proto/v2-look/FABLE-RIDER-AND-TRAIL-LOOK-PLAN.md): five moments of the main line with FLOW
  // held on (?flow=1), portrait and landscape: the before and after of the paint trail and the rider palette.
  // The autopilot does not STOMP (a touch does), so the landing is its PERFECT one after the first rail
  paint: [['straight', 10.3], ['carve', 55.8], ['air-grab', 7.95], ['landing', 5.4], ['rail-exit', 4.7]]
    .flatMap(([name, t]) => ['portrait', 'landscape'].map((view) => ({ name: `paint-${name}-${view}`, q: `?line=main&t=${t}&freeze=1&flow=1`, view, wait: '__shotReady', settle: 800 }))),
  step03b: [
    { name: 'start-pad', q: '?view=look&cam=start', view: 'landscape', wait: '__shotReady' },
    { name: 'd1', q: '?view=look&cam=d1', view: 'landscape', wait: '__shotReady' },
    { name: 'left-bank', q: '?view=look&cam=bank', view: 'landscape', wait: '__shotReady' },
    { name: 'toward-sun', q: '?view=look&cam=sun', view: 'landscape', wait: '__shotReady' },
    { name: 'left-line', q: '?view=look&cam=leftLine', view: 'landscape', wait: '__shotReady' },
    { name: 'terrace-b', q: '?view=look&cam=terraceB', view: 'landscape', wait: '__shotReady' },
  ],
};

function arg(name, def = null) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
}

async function main() {
  const setName = process.argv.includes('--paint') ? 'paint' : arg('set', 'step01');
  const only = arg('only');
  const out = path.resolve(arg('out', path.join(root, 'shots', setName)));
  // --map glacier | junkyard: the page loads ?map=<id> (src/park/map.js)
  const extraQ = [arg('q', ''), arg('map') ? `map=${arg('map')}` : ''].filter(Boolean).join('&');
  const set = SETS[setName];
  if (!set) throw new Error(`unknown set ${setName}`);
  fs.mkdirSync(out, { recursive: true });

  const server = await createServer({ configFile: path.join(root, 'vite.config.js'), server: { port: 5190, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
  await server.listen();
  const base = `http://127.0.0.1:${server.config.server.port}/`;
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
  });
  const results = [];
  try {
    for (const shot of set) {
      if (only && !only.split(',').includes(shot.name)) continue;
      const ctx = await browser.newContext({
        viewport: VIEW[shot.view], deviceScaleFactor: shot.dpr ?? 2,
        isMobile: shot.view !== 'desktop' && shot.view !== 'map', hasTouch: shot.view !== 'desktop' && shot.view !== 'map',
      });
      const page = await ctx.newPage();
      const logs = [];
      page.on('console', (m) => { if (/GL Driver Message/.test(m.text())) return; if (m.type() === 'error' || m.type() === 'warning' || /\[vendor\]|\[shot\]/.test(m.text())) logs.push(`${m.type()}: ${m.text()}`); });
      page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
      const sep = shot.q.includes('?') ? '&' : '?';
      const url = base + shot.q + (extraQ ? (shot.q ? sep : '?') + extraQ : '');
      const t0 = Date.now();
      console.log(`${shot.name}: loading ${url}`);
      await page.goto(url, { waitUntil: 'load' });
      const flag = shot.wait || '__ready';
      await page.waitForFunction((f) => !!window[f], flag, { timeout: 180000, polling: 250 });
      await page.waitForTimeout(shot.settle ?? 400);
      if (shot.eval) { await page.evaluate(shot.eval); await page.waitForTimeout(300); }
      if (shot.ride) {
        results.push({ name: shot.name, url, ...(await ride(page, shot, out)), logs });
        if (logs.length) console.log('  ' + logs.join('\n  '));
        await ctx.close();
        continue;
      }
      const file = path.join(out, `${shot.name}.png`);
      await page.screenshot({ path: file });
      const stats = await page.evaluate(() => ({ jj: window.__jj || null, vendor: window.__vendor || null, shot: window.__shotStats || null }));
      results.push({ name: shot.name, url, view: shot.view, ms: Date.now() - t0, file, ...stats, logs });
      console.log(`${shot.name}: ${file} ${JSON.stringify(stats.shot || stats.jj)}`);
      if (logs.length) console.log('  ' + logs.join('\n  '));
      await ctx.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  const prev = fs.existsSync(path.join(out, 'shots.json')) ? JSON.parse(fs.readFileSync(path.join(out, 'shots.json'), 'utf8')) : [];
  const merged = [...prev.filter((p) => !results.some((r) => r.name === p.name)), ...results];
  fs.writeFileSync(path.join(out, 'shots.json'), JSON.stringify(merged, null, 2));
}

// A ride driven frame by frame (?drive=1): every `every` seconds of game time a JPEG and a hole check.
async function ride(page, shot, out) {
  const { every, until, maxS } = shot.ride;
  const dir = path.join(out, shot.name);
  fs.mkdirSync(dir, { recursive: true });
  const frames = [];
  let worst = { calls: 0, triangles: 0, snowTris: 0 };
  for (let k = 0; k * every <= maxS; k++) {
    const s = await page.evaluate(async (n) => {
      window.__tick(n, { render: false });
      const jj = window.__tick(1, { render: true });
      const holes = await window.__holes({ step: 4 });
      window.__tick(1, { render: true }); // the frame the screenshot shows (the check drew over the canvas)
      const j = window.__jj;
      return { t: j.rider.time, x: j.rider.x, z: j.rider.z, speed: j.rider.speed, mode: j.rider.mode, calls: jj.calls, triangles: jj.triangles, snow: j.snow, shadows: j.shadow.renders, holes };
    }, Math.round(every * 60) - 2);
    const file = path.join(dir, `t${String(Math.round(s.t)).padStart(3, '0')}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 80 });
    frames.push({ file: path.basename(file), ...s });
    for (const key of ['calls', 'triangles']) if (s[key] > worst[key]) worst[key] = s[key];
    if (s.snow.tris > worst.snowTris) worst.snowTris = s.snow.tris;
    console.log(`${shot.name} t ${s.t.toFixed(1)} pz ${s.z.toFixed(0)} ${(s.speed * 3.6).toFixed(0)} km/h  ${s.calls} dc ${(s.triangles / 1000).toFixed(0)}k tri  snow ${(s.snow.tris / 1000).toFixed(0)}k/${s.snow.calls}  q ${s.snow.queued}  holes ${s.holes.holes}/${s.holes.tested}${s.holes.holes ? ' ' + JSON.stringify(s.holes.sample[0]) : ''}`);
    if (s.z >= until) break;
  }
  const holes = frames.reduce((a, f) => a + f.holes.holes, 0);
  fs.writeFileSync(path.join(dir, 'ride.json'), JSON.stringify({ frames, worst, holes }, null, 1));
  return { frames: frames.length, holes, worst };
}

main().catch((e) => { console.error(e); process.exit(1); });
