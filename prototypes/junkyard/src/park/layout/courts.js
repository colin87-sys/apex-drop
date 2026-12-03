// Park v2, step 6: the right side line above The Fork (docs-plan/PLAN-v2.md section 3, zones 2 and 3, px 58 to
// 170, pz 150 to 790; the narrated right run of the video tour: the mountain pass, then the upper village and its
// sport courts). The Backcountry Trio on the face, The Courts on the benches and The Backstop, the quarter pipe
// that turns the rider back toward the centre. Corrected numbers (docs-plan/V2-CORRECTIONS.md): C21 to C23 the
// Trio (their 33 degree built landings are not built: they land on the 24 to 29 degree lane, see V2-CHANGES),
// C26 stairs.
import { kick, rail, wall, collect } from './field.js';

const LINE_KICKERS = [
  // C21: a hard-edged block of snow, 63 km/h at the lip
  { id: 'CTK1', name: 'The Wedge', c: [115, 205], L: 15, W: 5, H: 3.5, lip: 28, v: 18.2, land: [218, 290] },
  // C22: a flat-fronted table with an 8 m deck
  { id: 'CTK2', name: 'The Slab', c: [115, 298], L: 21, W: 10, H: 4.0, lip: 28, deck: 8, v: 18, land: [312, 380] },
  // C23: over the pump shed (404 to 412)
  { id: 'CTK3', name: 'The Cannon', c: [115, 396], L: 30, W: 10, H: 7.5, lip: 30, v: 19.8, gov: 3.0, oneSided: true, land: [416, 480] },
  // dense park (FABLE-REVIEW 3.2): the courts' spine through the Crossroads (CTK3 to CTR3 measured 12.0 s): a
  // kicker on the bench, then the skate-park corner's ramp row as D-019's diagonal of four, the tallest on the line
  { id: 'CTK0', name: 'Court kicker', c: [115, 492], L: 7, W: 6, H: 1.8, lip: 22, v: 14, land: [496, 520] },
  { id: 'CTK4a', name: 'Ramp row', c: [97, 530], L: 5, W: 5, H: 0.8, lip: 20 },
  { id: 'CTK4b', name: 'Ramp row', c: [103, 536], L: 5, W: 5, H: 0.9, lip: 20 },
  { id: 'CTK4c', name: 'Ramp row', c: [109, 542], L: 5, W: 5, H: 1.0, lip: 20 },
  { id: 'CTK4d', name: 'Ramp row', c: [115, 548], L: 5, W: 5, H: 1.2, lip: 20, land: [551, 562] },
  // D-034 area: S kickers under the hoops (the hoops' take-offs), D-030 the snow hip after the Backstop
  { id: 'CTK7a', name: 'Hoop kicker', c: [98, 634], L: 5, W: 5, H: 1.0, lip: 18 },
  { id: 'CTK7b', name: 'Hoop kicker', c: [132, 634], L: 5, W: 5, H: 1.0, lip: 18 },
  { id: 'CTK8', name: 'Backstop hip', c: [135, 731], L: 5, W: 5, H: 1.0, lip: 18, rot: -30, land: [736, 748] },
  // off the tennis court's edge, a step-down stair gap
  { id: 'CTK5', name: 'Baseline drop', c: [115, 616], L: 3, W: 8, H: 0.5, lip: 12 },
  // a 3.5 m step-down onto step 2: BUZZER BEATER
  { id: 'CTK6', name: 'Buzzer Beater', c: [115, 676], L: 4, W: 10, H: 0.7, lip: 14 },
].map((k) => ({ ...k, zone: 'courts' }));

export const RAMPS = [
  // the white box: a copy of the Garden's funbox F1
  { id: 'CTF1a', name: 'Funbox ramp up', px: 135, pz0: 542, pz1: 545, W: 3, h0: 0, h1: 'box:CTF1', part: 'CTF1', group: 'CTF1' },
  { id: 'CTF1b', name: 'Funbox ramp down', px: 135, pz0: 551, pz1: 554, W: 3, h0: 'box:CTF1', h1: 0, part: 'CTF1', group: 'CTF1' },
].map((r) => ({ ...r, zone: 'courts' }));

const LINE_BOXES = [
  { id: 'CTF1', name: 'White box', kind: 'funbox', c: [135, 548], sx: 3, sz: 6, H: 0.9 },
].map((b) => ({ ...b, zone: 'courts' }));

const LINE_QUARTERS = [
  // The Backstop: enter heading right at 55 km/h, go over the lip, come down turned toward the centre
  { id: 'CTQ1', name: 'The Backstop', lipPx: 150, side: 1, pz0: 705, pz1: 745, H: 5.0, R: 5.5 },
].map((q) => ({ ...q, zone: 'courts' }));

export const STAIR_PROPS = [
  { id: 'CTS1', name: 'Court stairs', px0: 108, px1: 122, pz0: 616, pz1: 622, steps: 8 },
].map((s) => ({ ...s, zone: 'courts' }));

const LINE_RAILS = [
  { id: 'CTR0', name: 'Funbox bar', shape: 'flat', colour: 'orange', group: 'CTF1', pts: [[135, 545.5, 1.3], [135, 550.5, 1.3]] },
  // low walls carrying chain-link fence, a 6 m corridor between them
  { id: 'CTR1', name: 'Fence wall', shape: 'ledge', d: 0.4, ref: 'ground', street: true, pts: [[111, 574, 0.9], [111, 588, 0.9]] },
  { id: 'CTR2', name: 'Fence wall', shape: 'ledge', d: 0.4, ref: 'ground', street: true, pts: [[119, 574, 0.9], [119, 588, 0.9]] },
  // the net cable strung lengthwise over the tennis court
  { id: 'CTR3', name: 'Net rail', shape: 'round', d: 0.06, colour: 'white', ref: 'ground', street: true, pts: [[117, 595, 0.9], [117, 605, 0.9]] },
  // dense park (FABLE-REVIEW 3.2): the crossbar on the lower court (D-034), the long dark box after the Backstop (D-047)
  { id: 'CTR7', name: 'Crossbar', shape: 'flat', colour: 'white', ref: 'ground', street: true, pts: [[115, 640, 0.4], [115, 652, 0.4]] },
  { id: 'CTR8', name: 'Dark box', shape: 'ledge', d: 0.4, ref: 'ground', street: true, pts: [[132, 750, 0.6], [121, 766, 0.6]] },
  { id: 'CTR4', name: 'Court stair rail', shape: 'round', d: 0.06, colour: 'cyan', ref: 'ground', street: true, pts: [[108.5, 615, 0.9], [108.5, 623, 0.9]] },
  { id: 'CTR5', name: 'Court stair rail', shape: 'round', d: 0.06, colour: 'cyan', ref: 'ground', street: true, pts: [[121.5, 615, 0.9], [121.5, 623, 0.9]] },
].map((r) => ({ ...r, zone: 'courts' }));

export const BONKS = [
  // tyre hoops on scaffold backboards
  { id: 'CTB1', name: 'Hoop', kind: 'hoop', at: [98, 636], height: 3.0, r: 0.6, via: 'CTK7a', group: 'CTK7a' },
  { id: 'CTB2', name: 'Hoop', kind: 'hoop', at: [132, 636], height: 3.0, r: 0.6, via: 'CTK7b', group: 'CTK7b' },
].map((b) => ({ ...b, zone: 'courts' }));

export const GAPS = [
  { id: 'BUZZER_BEATER', label: 'BUZZER BEATER', from: 'CTK6', past: 688, points: 600 },
  { id: 'PUMP_HOUSE', label: 'PUMP HOUSE', from: 'CTK3', past: 412, points: 1200 },
].map((g) => ({ ...g, zone: 'courts' }));

// Scenery (never ridden): the right spill's flags, the mountain pass's hut and shelter, the pump shed under The
// Cannon, the courts' fences and floodlights, the clubhouse, the village chalets beside the courts.
export const SCENERY_BOXES = [
  { id: 'CT-FLAGS', name: 'Spill flags, right', kind: 'flags', c: [16, 36], sx: 1, sz: 1, H: 4, colour: '#1FC7D4' },
  { id: 'CT-PASSHUT', name: 'Pass hut', kind: 'chalet', c: [132, 250], sx: 6, sz: 8, H: 4, colour: '#6b4a32' },
  { id: 'CT-PUMP', name: 'Pump shed', kind: 'shed', c: [115, 408], sx: 6, sz: 8, H: 3.2, colour: '#3f8f8a' },
  { id: 'CT-CLUB', name: 'Clubhouse', kind: 'chalet', c: [148, 600], sx: 10, sz: 14, H: 5, colour: '#6b4a32' },
  { id: 'CT-CHALET1', name: 'Chalet', kind: 'chalet', c: [86, 660], sx: 7, sz: 9, H: 4.5, colour: '#5a3d2a' },
  { id: 'CT-CHALET2', name: 'Chalet', kind: 'chalet', c: [160, 770], sx: 7, sz: 9, H: 4.5, colour: '#6b4a32' },
];

// ---- Dense park, stage 4 (FABLE-REVIEW 3.3, catalogue D scenes C to F): the Courts field, px 90 to 160 ----
// Beside the courts line: the wide wedge table (D-021) and a small wedge (D-022) beside the ramp row, the courts' side
// banks (D-029), the deck's wedge (D-038), and the 40 m wall's two halves as ledges ridden
// diagonally (D-039). Not built: the snow hip (D-033: on the bench it
// left the rider at 22 km/h with nothing in reach), the shed roof (D-020, the white box CTF1 stands there), the pool bowl (D-018, a
// terrain bowl), the kinked rail, the L-ledge and the lower handrail (D-040 to D-042: the line runs there).
const FIELD = collect(
  { KICKERS: [
    kick('CTA1', 'CTK4d', 'Wide wedge table', 147, 524, 'TABLE', { W: 10 }),
    kick('CTA2', 'CTK4d', 'Small wedge', 148, 554, 'WEDGE', { W: 6 }),
    kick('CTA7', 'CTK6', 'Deck wedge', 124, 656, 'S'),
  ] },
  { QUARTERS: [
    wall('CTA4a', 'CTK4d', 'Court bank, left', 105, -1, 592, 604, { H: 3.0, bank: true, run: 5, contour: true }),
    wall('CTA4b', 'CTK4d', 'Court bank, right', 145, 1, 590, 602, { H: 3.0, bank: true, run: 5, contour: true }),
  ] },
  { RAILS: [
    rail('CTA8a', 'CTK6', 'Wall ledge, left', 'ledge', null, [[98, 688, 0.9], [106, 700, 0.9]]),
    rail('CTA8b', 'CTK6', 'Wall ledge, right', 'ledge', null, [[124, 680, 0.9], [134, 692, 0.9]]),
  ] },
);
for (const k of Object.keys(FIELD)) for (const f of FIELD[k]) f.zone ||= 'courts';
export const KICKERS = [...LINE_KICKERS, ...(FIELD.KICKERS || [])];
export const BOXES = [...LINE_BOXES, ...(FIELD.BOXES || [])];
export const QUARTERS = [...LINE_QUARTERS, ...(FIELD.QUARTERS || [])];
export const RAILS = [...LINE_RAILS, ...(FIELD.RAILS || [])];
