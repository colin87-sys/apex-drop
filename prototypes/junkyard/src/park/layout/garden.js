// Park v2, zone 6: the Scrap Garden. This is today's whole park (docs-plan/PLAN.md, "Feature list"), moved down
// the mountain: every pz + GARDEN.DZ (1634) and every base height + GARDEN.DY (-419.58); px is unchanged. The
// numbers below are today's, written in today's frame and moved by `z()` / `gz()`, so they can be read against
// the original plan line by line. Changes from today (PLAN-v2.md, zone 6): the start pad S0 is the Garden deck
// GD, the container wall behind it is gone (two upright containers make a gate instead), the bottom berm is
// gone, the tows are shorter lap tows, the lines lose their berm point, the billboard moved to the summit.
//
// Conventions (unchanged): a kicker's `c` is the centre of its lip; a box's H is above the base snow at its
// uphill edge; rail h is above the base snow unless `ref` says 'ground' or 'roof:<box>'.

import { kick, rail, funbox, spine, bonk, wall, mound, collect } from './field.js';
import { GARDEN } from './mountain.js';

const DZ = GARDEN.DZ;
const z = (pz) => pz + DZ;
const gz = (p) => [p[0], p[1] + DZ, ...p.slice(2)];

// Today's base slope knots, in today's frame (the main lane carries them from pz 1620 to 1829).
export const SLOPE_KNOTS = {
  pz: [-14, 0, 12, 70, 82, 135, 147, 195],
  y: [0, 0, -4.4, -9.5, -12.9, -17.5, -20.9, -23.4],
};

/** Run-up start, lip and back-face end of a kicker (pz; a table's deck and drop instead of the back face). */
export const kickerSpan = (k) => ({ z0: k.c[1] - k.L, lip: k.c[1], z1: k.deck ? k.c[1] + k.deck + 6 : k.c[1] + k.H });

export const KICKERS = [
  { id: 'K0', name: 'Pipe lip', c: [28, 16], L: 3, W: 3, H: 0.9, lip: 20 },
  { id: 'K1', name: 'Container kicker', c: [0, 27], L: 6, W: 7, H: 1.6, lip: 24 },
  { id: 'K2', name: 'Kicker', c: [22, 60], L: 6, W: 6, H: 1.3, lip: 22 },
  { id: 'K3', name: 'Step-down kicker', c: [0, 66], L: 6, W: 9, H: 1.2, lip: 16 },
  { id: 'K4', name: 'Bus kicker', c: [0, 92], L: 7, W: 8, H: 2.0, lip: 28 },
  { id: 'K5', name: 'Kicker', c: [-24, 118], L: 6, W: 6, H: 1.2, lip: 22 },
  { id: 'K6', name: 'The Launcher', c: [6, 130.5], L: 9, W: 10, H: 2.6, lip: 30 },
].map((k) => ({ ...k, c: gz(k.c), zone: 'garden' }));

export const RAMPS = [
  { id: 'W1', name: 'Snow ramp', px: -28, pz0: 38, pz1: 44.9, W: 3.4, h0: 0, h1: 'box:D2' },
  { id: 'W2', name: 'Snow ramp', px: -26, pz0: 81, pz1: 85, W: 3, h0: 0, h1: 1.2, backFace: true },
  { id: 'W5', name: 'Snow ramp', px: -30, pz0: 149, pz1: 153, W: 14, h0: 0, h1: 'box:D5' },
  { id: 'F1a', name: 'Funbox ramp up', px: -12, pz0: 120, pz1: 123, W: 3, h0: 0, h1: 'box:F1', part: 'F1' },
  { id: 'F1b', name: 'Funbox ramp down', px: -12, pz0: 129, pz1: 132, W: 3, h0: 'box:F1', h1: 0, part: 'F1' },
].map((r) => ({ ...r, pz0: z(r.pz0), pz1: z(r.pz1), zone: 'garden' }));

export const MOUNDS = [
  { id: 'L1', name: 'Landing mound', px: 0, pz0: 39.5, pz1: 56, W: 11, peak: 1.8, peakPz: 41.5 },
  { id: 'L3', name: 'Landing mound', px: -28, pz0: 57.5, pz1: 66, W: 6, peak: 1.2, peakPz: 58.5 },
  { id: 'L2', name: 'Landing mound', px: 0, pz0: 103.5, pz1: 120, W: 12, peak: 2.2, peakPz: 105.5 },
  { id: 'L4', name: 'Landing mound', px: 6, pz0: 147, pz1: 166, W: 14, peak: 1.6, peakPz: 149, keepClear: true },
].map((m) => ({ ...m, pz0: z(m.pz0), pz1: z(m.pz1), peakPz: z(m.peakPz), zone: 'garden' }));

export const SPINES = [
  { id: 'SP', name: 'Spine', px: 0, W: 8, pz0: 174, pzPeak: 178, pz1: 182, H: 1.7 },
].map((s) => ({ ...s, pz0: z(s.pz0), pzPeak: z(s.pzPeak), pz1: z(s.pz1), zone: 'garden' }));

export const QUARTERS = [
  { id: 'Q1', name: 'Tank quarter pipe', lipPx: 47, pz0: 92, pz1: 114, H: 3.0, R: 3.4, side: 1, prop: 'tank' },
  { id: 'Q2', name: 'Snow quarter pipe', lipPx: 49, pz0: 152, pz1: 182, H: 3.2, R: 3.6, side: 1, prop: 'coping' },
].map((q) => ({ ...q, pz0: z(q.pz0), pz1: z(q.pz1), zone: 'garden' }));

// The Garden deck (today's start pad S0): flat snow where riders arrive from the Step-Up.
export const GARDEN_DECK = { id: 'GD', name: 'Garden deck', px0: -12, px1: 12, pz0: z(-14), pz1: z(0) };

export const BOXES = [
  { id: 'D1', name: 'Container, crosswise', kind: 'container', c: [0, 37], sx: 12.2, sz: 2.44, H: 2.59, colour: 'primerRed', roofRide: true },
  { id: 'D2', name: 'Container, lengthwise', kind: 'container', c: [-28, 51], sx: 2.44, sz: 12.2, H: 2.59, colour: 'fadedBlue', roofRide: true },
  { id: 'D3', name: 'Bus, crosswise', kind: 'bus', c: [0, 102], sx: 11, sz: 2.5, H: 3.0, roofRide: true },
  { id: 'F1', name: 'Funbox', kind: 'funbox', c: [-12, 126], sx: 3, sz: 6, H: 0.9 },
  { id: 'D5', name: 'Loading dock', kind: 'dock', c: [-30, 160], sx: 14, sz: 14, H: 1.0 },
].map((b) => ({ ...b, c: gz(b.c), zone: 'garden' }));

export const STAIRS = [
  { id: 'S1', name: 'Stairs', px0: -33, px1: -27, pz0: 167, pz1: 172, steps: 8, from: 'D5' },
].map((s) => ({ ...s, pz0: z(s.pz0), pz1: z(s.pz1), zone: 'garden' }));

const LINE_RAILS = [
  { id: 'R1', name: 'Kink rail', shape: 'round', d: 0.09, colour: 'pink', pts: [[-28, 19, 0.8], [-28, 24, 0.8], [-28, 29, 0.35], [-28, 33, 0.35]] },
  { id: 'R2', name: 'Roof-edge ledge', shape: 'angle', ref: 'roof:D2', pts: [[-26.85, 45.5, 0], [-26.85, 56.5, 0]] },
  { id: 'R3a', name: 'Car-roof bar', shape: 'square', d: 0.1, colour: 'cyan', pts: [[-26, 87, 1.5], [-26, 96, 1.5]], gapTo: 'R3b' },
  { id: 'R3b', name: 'Car-roof bar', shape: 'square', d: 0.1, colour: 'lime', pts: [[-25, 100, 1.5], [-25, 109, 1.5]] },
  { id: 'R5', name: 'Funbox bar', shape: 'flat', colour: 'orange', pts: [[-12, 123.5, 1.3], [-12, 128.5, 1.3]] },
  { id: 'R4a', name: 'Crane boom, up', shape: 'boom', d: 0.7, colour: 'craneYellow', pts: [[36, 86, 0.5], [30, 97, 2.4]], gapTo: 'R4b' },
  { id: 'R4b', name: 'Crane boom, down', shape: 'boom', d: 0.7, colour: 'craneYellow', pts: [[28, 101, 2.6], [22, 113, 0.8]] },
  { id: 'R7', name: 'Handrail', shape: 'round', d: 0.06, colour: 'pink', ref: 'ground', pts: [[-30, 166.5, 0.75], [-30, 172.5, 0.75]] },
  { id: 'R8', name: 'Side ledge', shape: 'ledge', d: 0.4, ref: 'ground', pts: [[-33.3, 166, 0.35], [-33.3, 172.5, 0.35]] },
  { id: 'R9', name: 'Side ledge', shape: 'ledge', d: 0.4, ref: 'ground', pts: [[-26.7, 166, 0.35], [-26.7, 172.5, 0.35]] },
  { id: 'R6', name: 'Rainbow rail', shape: 'round', d: 0.06, colour: 'cyan', pts: [[0, 173.5, 0.5], [0, 178, 2.2], [0, 182.5, 0.5]] },
  // pipes lie on the snow and behave as rails; h is the top of the pipe
  { id: 'P1', name: 'Concrete pipe', shape: 'pipe', d: 1.2, material: 'concrete', pts: [[28, 18, 1.2], [28, 32, 1.2]], gapTo: 'P2' },
  { id: 'P2', name: 'Concrete pipe', shape: 'pipe', d: 1.2, material: 'concrete', pts: [[27, 37, 1.2], [23, 51, 1.2]] },
  { id: 'P3', name: 'Steel pipe', shape: 'pipe', d: 1.2, material: 'steel', pts: [[24, 152, 1.2], [29, 165, 1.2]], gapTo: 'P4' },
  { id: 'P4', name: 'Steel pipe', shape: 'pipe', d: 1.2, material: 'steel', pts: [[31, 170, 1.2], [37, 182, 1.2]] },
].map((r) => ({ ...r, pts: r.pts.map(gz), zone: 'garden' }));

export const BONKS = [
  { id: 'B1', name: 'Oil drum', kind: 'drum', at: [-3.2, 37], height: 0.9, r: 0.3, on: 'D1', colour: 'primerRed' },
  { id: 'B2', name: 'Oil drum', kind: 'drum', at: [3.2, 37], height: 0.9, r: 0.3, on: 'D1', colour: 'fadedBlue' },
  { id: 'B3', name: 'Tyre stack', kind: 'tyres', at: [-21.5, 98], height: 2.2, r: 0.55 },
  { id: 'B4', name: 'Road sign', kind: 'sign', at: [20.6, 124], height: 2.4, r: 0.45 },
  { id: 'B5', name: 'Barrel on the dock', kind: 'drum', at: [-35, 157], height: 0.9, r: 0.3, on: 'D5', colour: 'fadedBlue' },
  { id: 'B6', name: 'Propane tank on a post', kind: 'propane', at: [5.4, 167.5], height: 2.4, r: 0.5 },
].map((b) => ({ ...b, at: gz(b.at), zone: 'garden' }));

// Tyre hoop: centre (6, 142), 4.7 m above the snow at pz 135 (the K6 lip), inner radius 1.7.
export const HOOP = { id: 'H1', name: 'Tyre hoop', at: gz([6, 142]), heightAbove: 4.7, refPz: z(135), refPx: 6, innerR: 1.7, tubeR: 0.45, from: 'K6' };

// The Garden lap tows (PLAN-v2 zone 6): gate (-+50, 1826), then (-+57, 1822), (-+57, 1646), (-+40, 1628),
// release at (-+22, 1626). T1 on the left (negative px), T2 on the right. Speed 26 m/s, release at 16.
const towPath = (s) => [[s * 50, 1826], [s * 57, 1822], [s * 57, 1646], [s * 40, 1628], [s * 22, 1626]];
export const TOWS = [
  { id: 'T1', name: 'Tow rope, left', pts: towPath(-1), speed: 26, release: 16, lengthApprox: 227 },
  { id: 'T2', name: 'Tow rope, right', pts: towPath(1), speed: 26, release: 16, lengthApprox: 227 },
];
export const TOW_RELEASE_AIM = [0, 1655]; // a released rider heads for K1's run-up

export const GAPS = [
  { id: 'CONTAINER_HOP', label: 'CONTAINER HOP', from: 'K1', over: 'D1', points: 500 },
  { id: 'PIPE_TO_PIPE', label: 'PIPE TO PIPE', from: 'P1', to: 'P2', points: 400 },
  { id: 'CAR_TO_CAR', label: 'CAR TO CAR', from: 'R3a', to: 'R3b', points: 400 },
  { id: 'BOOM_TO_BOOM', label: 'BOOM TO BOOM', from: 'R4a', to: 'R4b', points: 400 },
  { id: 'BUS_GAP', label: 'BUS GAP', from: 'K4', over: 'D3', points: 1000 },
  { id: 'THREADED', label: 'THREADED', through: 'H1', points: 1500 },
].map((g) => ({ ...g, zone: 'garden' }));

export const RESPAWNS = [[0, -8], [-28, 14], [28, 14], [0, 84], [-26, 84], [30, 84], [0, 150], [-30, 148], [26, 148]].map(gz);

// Today's three lines, less their last point (the berm).
export const LINES = {
  gardenCentre: [[0, -4], [0, 27], [0, 66], [0, 92], [0, 118], [6, 130.5], [6, 150], [3, 166], [0, 178]].map(gz),
  gardenLeft: [[-8, -4], [-28, 17.8], [-28, 33], [-26.85, 45.5], [-26.85, 56.5], [-28, 62.6], [-26, 85.4], [-25, 109], [-24.2, 117.8], [-12, 126.5], [-30.8, 151], [-30, 166.5]].map(gz),
  gardenRight: [[8, -4], [27.7, 15], [28.5, 32], [22.1, 59.7], [35.3, 79.7], [36.8, 85.4], [22, 113], [22.1, 135], [24, 152], [37.2, 182.6]].map(gz),
};
/** The Garden lap: a Garden line, then the nearer tow gate (what today's lines did through the berm). */
export const GARDEN_LAP_GATE = { gardenCentre: [50, 1826], gardenLeft: [-50, 1826], gardenRight: [50, 1826] };

// Scenery that is never ridden.
export const SCENERY = {
  towerCranes: [
    { id: 'C1', at: gz([-48, -10]), armToward: gz([0, 30]), height: 34, arm: 42 },
    { id: 'C2', at: gz([30, 141]), armToward: gz([6, 142]), height: 30, arm: 30, holds: 'H1' },
  ],
  containerWalls: [
    { id: 'WALL_LEFT', px0: -72.5, px1: -70, pz0: z(10), pz1: z(70), stack: [2, 3] },
  ],
  // two upright containers make the Garden gate where the start wall stood
  // physics audit C.4: the containers are solid now; at px 32 the yard line's run to the deck rail GDA0 went through the left one
  gateContainers: [gz([-36, -18]), gz([36, -18])],
  carWalls: [{ id: 'CARS_RIGHT', px0: 69, px1: 73, pz0: z(85), pz1: z(135), stack: 3 }],
  canopy: { at: gz([-4.5, 2]) },
  flags: { from: gz([-14, 0]), to: gz([14, 0]), height: 5 },
  floodlights: [[-40, 8], [40, 8], [-40, 88], [40, 88], [-40, 150], [40, 150]].map(gz),
};

// ---- Trees: about 70 frosted trees on the outer banks, beyond |px| 66 (today's scatter, moved) ----
export function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const TREES = (() => {
  const r = mulberry32(20261203);
  const out = [];
  for (let i = 0; out.length < 70 && i < 1000; i++) {
    const side = i % 2 ? 1 : -1;
    let px = side * (69 + r() * r() * 46);
    let pz = -40 + r() * 290;
    if (i % 9 === 0) { px = (r() - 0.5) * 150; pz = 222 + r() * 30; }
    if (i % 13 === 0) { px = (r() < 0.5 ? -1 : 1) * (36 + r() * 30); pz = -26 - r() * 20; }
    if (out.some((t) => Math.hypot(t.px - px, t.pz - pz) < 3.4)) continue;
    const kind = r() < 0.58 ? 'birch' : 'fir';
    out.push({ px, pz, kind, scale: 0.8 + r() * 0.55, rot: r() * Math.PI * 2, seed: Math.floor(r() * 1e6) });
  }
  // moved; the trees that stood in today's berm and behind the start now stand in the run, so they go
  return out.map((t) => ({ ...t, pz: z(t.pz) })).filter((t) => Math.abs(t.px) > 66);
})();

// ---- Tall shadow trees: bare frosted birches and big firs in clusters just outside the left edge ----
export const TALL_TREES = (() => {
  const r = mulberry32(7310);
  const out = [];
  const centres = [-10, 14, 40, 64, 90, 112, 136, 160, 186, 208];
  for (const cz of centres) {
    const wall = cz > 4 && cz < 76;
    const n = 2 + Math.floor(r() * 3);
    for (let kk = 0, tries = 0; kk < n && tries < 50; tries++) {
      const px = (wall ? -74 : -67.5) - r() * 9;
      const pz = cz + (r() - 0.5) * 14;
      if (out.some((t) => Math.hypot(t.px - px, t.pz - pz) < 3.2)) continue;
      const kind = r() < 0.7 ? 'bare' : 'tallFir';
      out.push({ px, pz, kind, scale: kind === 'bare' ? 0.85 + r() * 0.4 : 2.1 + r() * 0.6, rot: r() * Math.PI * 2, variant: Math.floor(r() * 3) });
      kk++;
    }
  }
  return out.map((t) => ({ ...t, pz: z(t.pz) }));
})();

// ---- Tag spots: twelve grey panels that riding past sprays with graffiti ----
export const TAG_SPOTS = [
  [-26.78, 49, 'east'], [-29.22, 53, 'west'], [-6.1, 37, 'west'], [6.1, 37, 'east'],
  [-69.9, 30, 'east'], [-69.9, 60, 'east'], [5.5, 102, 'east'], [-5.5, 102, 'west'],
  [47.8, 114.08, 'south', 1.7], [-37, 160, 'west'], [68.9, 100, 'west'], [68.9, 122, 'west'],
].map(gz);

export const GRAFFITI = [
  { word: 'JAM', on: 'D1', face: 'uphill' },
  { word: 'SEND IT', on: 'D3', face: 'uphill' },
  { word: 'NO BAIL', on: 'D5', face: 'downhill' },
];

// ---- Dense park: the fields (layout/field.js) ----
// Dense park: the Scrap Garden's margins between its lines and its tows (catalogue F, the lower park rail garden:
// thin bars, a kink, pad rails). Rails only: the Garden's snow stays today's snow (tests/mountain.test.mjs).
const FIELD = collect({ RAILS: [
  rail('GDA1', 'GARDEN', 'Margin bar', 'flat', 'pink', [[-44, 1650, 0.7], [-44, 1662, 0.7]]),
  rail('GDA2', 'GARDEN', 'Margin rail', 'round', 'cyan', [[-44, 1690, 0.8], [-44, 1704, 0.8]]),
  rail('GDA3', 'GARDEN', 'Margin kink', 'round', 'lime', [[-44, 1752, 0.8], [-44, 1760, 0.8], [-44, 1767, 0.4]]),
  rail('GDA4', 'GARDEN', 'Margin rail', 'round', 'orange', [[44, 1660, 0.8], [44, 1672, 0.8]]),
  rail('GDA5', 'GARDEN', 'Margin bar', 'flat', 'craneYellow', [[43, 1690, 0.7], [43, 1702, 0.7]]),
  rail('GDA6', 'GARDEN', 'Margin ledge', 'ledge', null, [[40, 1768, 0.5], [40, 1780, 0.5]]),
  // stage 5 (FABLE-REVIEW 3.3, F Z7's scatter, rails only): the twin tubes (F-070). Not built: the hump rail (F-074)
  // and the four-bar row (F-078), which at px 52 to 56 stood on and behind the tank quarter Q1, and the exit bars at
  // pz 1824 to 1838, which stood across the laps' traverse to the tow gates at (+-50, 1826)
  rail('GDA9', 'GARDEN', 'Twin tube', 'tank', null, [[-50, 1712, 0.9], [-50, 1719, 0.9]]),
  rail('GDA10', 'GARDEN', 'Twin tube', 'tank', null, [[-45, 1714, 0.9], [-45, 1721, 0.9]]),
  // stage 3 (FABLE-REVIEW 3.3, F-081): the post bar after the margin kink (GDA3 ran 5.6 s to The Edge), turned toward The
  // Edge row
  rail('GDA7', 'GARDEN', 'Post bar', 'flat', 'chrome', [[-44, 1782, 0.7], [-40, 1804, 0.7]]),
  // FABLE-REVIEW 3.2: a bar for each lane arriving from the Funnel (rails only: the deck's snow stays). The centre
  // and right ones stand just above the deck, not on it: the deck's own run-in (x 0) and the right tow's release
  // (22, 1626) keep clear (tests/acceptance.test.mjs)
  rail('GDA0', 'GARDEN', 'Deck rail, left', 'round', 'craneYellow', [[-32, 1622, 0.6], [-30, 1636, 0.6]]),
  rail('GDR0', 'GARDEN', 'Funnel bar', 'flat', 'pink', [[0, 1604, 0.5], [0, 1616, 0.5]]),
  rail('GDR2', 'GARDEN', 'Funnel bar, right', 'flat', 'cyan', [[10, 1604, 0.5], [11, 1616, 0.5]]),
  // stage 4: a bar at the deck's right edge beside the Funnel cluster's right side (8 m clear of the tow's release)
  rail('GDR3', 'GARDEN', 'Deck edge bar', 'flat', 'orange', [[24, 1606, 0.5], [26, 1618, 0.5]]),
] });
for (const k of Object.keys(FIELD)) for (const f of FIELD[k]) f.zone ||= 'garden-dense';
// The bare lane (JJ_BARE_LANE=1, tests/speed.test.mjs) is the Garden without the dense park's Funnel bars: they
// stand on the lane's centre, and the bare lane's speed table is the snow's own
const BARE = typeof process !== 'undefined' && process.env?.JJ_BARE_LANE === '1';
const DENSE_BARS = new Set(['GDA0', 'GDR0', 'GDR2', 'GDR3']);
export const RAILS = [...LINE_RAILS, ...(FIELD.RAILS || []).filter((r) => !(BARE && DENSE_BARS.has(r.id)))];
