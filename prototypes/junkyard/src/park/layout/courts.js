// Park v2, step 6: the right side line above The Fork (docs-plan/PLAN-v2.md section 3, zones 2 and 3, px 58 to
// 170, pz 150 to 790; the narrated right run of the video tour: the mountain pass, then the upper village and its
// sport courts). The Backcountry Trio on the face, The Courts on the benches and The Backstop, the quarter pipe
// that turns the rider back toward the centre. Corrected numbers (docs-plan/V2-CORRECTIONS.md): C21 to C23 the
// Trio (their 33 degree built landings are not built: they land on the 24 to 29 degree lane, see V2-CHANGES),
// C26 stairs.
import { rail, funbox, collect } from './field.js';

const LINE_KICKERS = [
  // C21: a hard-edged block of snow, 63 km/h at the lip
  { id: 'CTK1', name: 'The Wedge', c: [115, 205], L: 15, W: 5, H: 3.5, lip: 28, v: 18.2, land: [218, 290] },
  // C22, zone themes Z3b: The Shelf, a cliff drop (natural skin, rock horns in layout ROCKS) in place of the table
  { id: 'CTK2', name: 'The Shelf', c: [115, 298], L: 24, W: 14, H: 3.0, lip: 3, v: 18, land: [312, 380], skin: 'natural' },
  // C23: over the pump shed (404 to 412)
  { id: 'CTK3', name: 'The Cannon', c: [115, 396], L: 30, W: 10, H: 7.5, lip: 30, v: 19.8, gov: 3.0, oneSided: true, land: [416, 480] },
  // FABLE-FEATURE-PLAN 4.1 M3 (catalogue D-017): the Cannon's twin, a second slab to its left with a 5 m slot
  // between them (px 105 to 110), lip 4 m higher up the hill; both land on the Cannon's landing. In place of BCC1
  { id: 'CTK3b', name: 'The Cannon, left slab', c: [100.5, 392], L: 24, W: 9, H: 6.0, lip: 26, v: 19.5, alt: true, beat: 'CTK3' },
  // dense park (FABLE-REVIEW 3.2): the courts' spine through the Crossroads (CTK3 to CTR3 measured 12.0 s): a
  // kicker on the bench; the skate-park corner's ramp row (D-019) is a cluster now, layout/clusters.js CL4
  // FABLE-FEATURE-PLAN 5: a low wide roll-over, the set-up for the ramp row (it was the park's M shape)
  { id: 'CTK0', name: 'Court roller', c: [115, 492], L: 5, W: 10, H: 0.8, lip: 8, v: 14, land: [496, 520] },
  // D-034 area: S kickers under the hoops (the hoops' take-offs), D-030 the snow hip after the Backstop
  // physics audit L4: 1.5 m down the hill, so the foot clears the COURT-2 pad's uphill edge (pz 630): the crease
  // there threw the rider 3.5 m at 14 m/s
  { id: 'CTK7a', name: 'Hoop kicker', c: [98, 635.5], L: 5, W: 5, H: 1.0, lip: 18 },
  { id: 'CTK7b', name: 'Hoop kicker', c: [132, 635.5], L: 5, W: 5, H: 1.0, lip: 18 },
  // off the tennis court's edge, a step-down stair gap
  // FABLE-FEATURE-PLAN 5: a lower roll-off than Buzzer Beater's step-down after it
  { id: 'CTK5', name: 'Baseline drop', c: [115, 616], L: 3, W: 8, H: 0.4, lip: 6 },
  // a 3.5 m step-down onto step 2: BUZZER BEATER
  { id: 'CTK6', name: 'Buzzer Beater', c: [115, 676], L: 4, W: 10, H: 0.7, lip: 14 },
].map((k) => ({ ...k, zone: 'courts' }));

const LINE_RAMPS = [
  // the white box: a copy of the Garden's funbox F1
  { id: 'CTF1a', name: 'Funbox ramp up', px: 135, pz0: 542, pz1: 545, W: 3, h0: 0, h1: 'box:CTF1', part: 'CTF1', group: 'CTF1' },
  { id: 'CTF1b', name: 'Funbox ramp down', px: 135, pz0: 551, pz1: 554, W: 3, h0: 'box:CTF1', h1: 0, part: 'CTF1', group: 'CTF1' },
].map((r) => ({ ...r, zone: 'courts' }));

const LINE_BOXES = [
  { id: 'CTF1', name: 'White box', kind: 'funbox', c: [135, 548], sx: 3, sz: 6, H: 0.9, pad: true },
].map((b) => ({ ...b, zone: 'courts' }));

const LINE_QUARTERS = [
  // The Backstop: enter heading right at 55 km/h, go over the lip, come down turned toward the centre
  { id: 'CTQ1', name: 'The Backstop', lipPx: 150, side: 1, pz0: 705, pz1: 745, H: 5.0, R: 5.5 },
].map((q) => ({ ...q, zone: 'courts' }));

export const STAIR_PROPS = [
  { id: 'CTS1', name: 'Court stairs', px0: 108, px1: 122, pz0: 616, pz1: 622, steps: 8 },
].map((s) => ({ ...s, zone: 'courts' }));

const LINE_RAILS = [
  // street lane (FABLE-LANE-THEMES-PLAN 4.4): a gas main on the Crossroads bench between the roller and the ramp row
  { id: 'CTR9', name: 'Gas main', shape: 'pipe', d: 0.45, material: 'steel', ref: 'ground', street: true, pts: [[115, 512, 0.5], [115, 524, 0.5]] },
  { id: 'CTR0', name: 'Funbox bar', shape: 'flat', colour: 'orange', group: 'CTF1', pts: [[135, 545.5, 1.3], [135, 550.5, 1.3]] },
  // low walls carrying chain-link fence, a 6 m corridor between them
  { id: 'CTR1', name: 'Fence wall', shape: 'ledge', d: 0.4, ref: 'ground', street: true, pts: [[111, 574, 0.9], [111, 588, 0.9]] },
  { id: 'CTR2', name: 'Fence wall', shape: 'ledge', d: 0.4, ref: 'ground', street: true, pts: [[119, 574, 0.9], [119, 588, 0.9]] },
  // the net cable strung lengthwise over the tennis court
  { id: 'CTR3', name: 'Net rail', shape: 'round', d: 0.06, colour: 'white', ref: 'ground', street: true, pts: [[118, 595, 0.9], [119.5, 605, 0.9]] }, // street lane: angled toward the stair rail CTR5
  // dense park (FABLE-REVIEW 3.2): the crossbar on the lower court (D-034), the long dark box after the Backstop (D-047)
  { id: 'CTR7', name: 'Crossbar', shape: 'flat', colour: 'white', ref: 'ground', street: true, pts: [[115, 640, 0.4], [115, 652, 0.4]] },
  // street lane (FABLE-LANE-THEMES-PLAN 4.4): the Backstop's return rides a kinked rail in place of the snow hip CTK8
  // (D-030), so the line is wall, rail, box: the hip's air was the lane's ninth small kicker
  // the kerb on the way to the Backstop (Buzzer Beater's landing ran 5 s to the quarter)
  { id: 'CTR11', name: 'Court kerb', shape: 'flat', colour: 'cyan', ref: 'ground', street: true, pts: [[116, 693, 0.4], [119, 703, 0.4]] },
  { id: 'CTR10', name: 'Backstop kink', shape: 'round', d: 0.06, colour: 'cyan', ref: 'ground', street: true, pts: [[142, 723, 0.6], [138, 731, 0.9], [135, 740, 0.6]] },
  { id: 'CTR8', name: 'Dark box', shape: 'ledge', d: 0.4, ref: 'ground', street: true, pts: [[132, 750, 0.6], [121, 766, 0.6]] },
  { id: 'CTR4', name: 'Court stair rail', shape: 'round', d: 0.06, colour: 'cyan', ref: 'ground', street: true, pts: [[108.5, 615, 0.9], [108.5, 623, 0.9]] },
  { id: 'CTR5', name: 'Court stair rail', shape: 'round', d: 0.06, colour: 'cyan', ref: 'ground', street: true, pts: [[121.5, 615, 0.9], [121.5, 623, 0.9]] },
].map((r) => ({ ...r, zone: 'courts' }));

export const BONKS = [
  // tyre hoops on scaffold backboards
  { id: 'CTB1', name: 'Hoop', kind: 'hoop', at: [98, 637.5], height: 3.0, r: 0.6, via: 'CTK7a', group: 'CTK7a' },
  { id: 'CTB2', name: 'Hoop', kind: 'hoop', at: [132, 637.5], height: 3.0, r: 0.6, via: 'CTK7b', group: 'CTK7b' },
].map((b) => ({ ...b, zone: 'courts' }));

export const GAPS = [
  { id: 'BUZZER_BEATER', label: 'BUZZER BEATER', from: 'CTK6', past: 688, points: 600 },
  { id: 'PUMP_HOUSE', label: 'PUMP HOUSE', from: 'CTK3', past: 412, points: 1200 },
].map((g) => ({ ...g, zone: 'courts' }));

// Scenery (never ridden): the right spill's flags, the mountain pass's hut and shelter, the pump shed under The
// Cannon, the courts' fences and floodlights, the clubhouse, the village chalets beside the courts.
export const SCENERY_BOXES = [
  { id: 'CT-FLAGS', name: 'Spill flags, right', kind: 'flags', c: [16, 36], sx: 1, sz: 1, H: 4, colour: '#1FC7D4' },
  { id: 'CT-PUMP', name: 'Snowed-in cabin', kind: 'shed', c: [115, 408], sx: 6, sz: 8, H: 3.2, colour: '#6b4a32' }, // zone themes Z3b: log brown (B-029)
  { id: 'CT-CLUB', name: 'Clubhouse', kind: 'chalet', c: [148, 600], sx: 10, sz: 14, H: 5, colour: '#6b4a32' },
  { id: 'CT-CHALET1', name: 'Chalet', kind: 'chalet', c: [86, 660], sx: 7, sz: 9, H: 4.5, colour: '#5a3d2a' },
  { id: 'CT-CHALET2', name: 'Chalet', kind: 'chalet', c: [160, 770], sx: 7, sz: 9, H: 4.5, colour: '#6b4a32' },
];

// ---- The Courts rebuilt as the STREET lane (FABLE-LANE-THEMES-PLAN 3.1, 4.4): px 90 to 150, pz 500 to 770 ----
// The dense park's first Courts field (wedges, banks, two diagonal ledges) came out when the physics changed (PR 59).
// This one is street furniture only, each piece placed so the line's neighbour feeds it and it feeds the next:
// a handrail and a bank rail on the bench beside the white box, a picnic ledge on court 1, a kinked rail and a press
// pad behind the two hoops on court 2, a hubba down the step to the Backstop, a bar on the slope below and a kinked
// ledge on the bench above the Fork. Every one was ridden with tools/ride-all.mjs (V2-CHANGES "Courts street lane").
const FIELD = collect(
  { RAILS: [
    rail('CTA10', 'CTK4d', 'Bench handrail', 'round', 'cyan', [[138, 524, 0.8], [138, 534, 0.8]]),
    rail('CTA11', 'CTK4d', 'Bank rail', 'round', 'chrome', [[129, 559, 0.9], [130, 570, 0.9]]),
    rail('CTA12', 'CTK4d', 'Picnic ledge', 'ledge', null, [[127, 595, 0.5], [127, 603, 0.5]]),
    rail('CTA13', 'CTK6', 'Court kink', 'round', 'cyan', [[102, 652, 0.6], [102, 657, 0.9], [102, 662, 0.6]]),
    rail('CTA15', 'CTK6', 'Hubba ledge', 'ledge', null, [[105, 680, 0.6], [106, 697, 0.6]]),
    rail('CTA18', 'CTR7', 'Step ledge', 'ledge', null, [[128, 679, 0.6], [134, 690, 0.6]]),
    rail('CTA17', 'CTK6', 'Bench kink', 'ledge', null, [[110, 738, 0.6], [109, 746, 0.6], [106, 754, 0.6]]),
  ] },
  funbox('CTA14', 'CTR7', 130, 660, { len: 8, W: 4, H: 0.6, colour: 'cyan' }),
);
for (const k of Object.keys(FIELD)) for (const f of FIELD[k]) f.zone ||= 'courts';
for (const b of FIELD.BOXES || []) b.pad = true; // a press pad (plan C8)
export const KICKERS = LINE_KICKERS;
export const RAMPS = [...LINE_RAMPS, ...(FIELD.RAMPS || [])];
export const BOXES = [...LINE_BOXES, ...(FIELD.BOXES || [])];
export const QUARTERS = LINE_QUARTERS;
export const RAILS = [...LINE_RAILS, ...(FIELD.RAILS || [])];
