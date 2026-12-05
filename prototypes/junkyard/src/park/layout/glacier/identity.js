// Glacier map: the identity cards of its ten zones (the same shape as map 1's layout/identity.js ZONE_IDENTITY; the
// keys are glacier/profile.js ZONES' names). Kept apart from layout/identity.js, whose keys tests/zoneIdentity.test.mjs
// pins to map 1's zones. The map's honest limits are in the card text (data: 46 measured kickers, rails taken from map 1's
// street rules, the in-line spacing compressed for a hit every 4 to 7 s).
import { DEFAULT_GRADE } from '../identity.js';

const grade = (g = {}) => ({ ...DEFAULT_GRADE, ...g });
const mixOf = (n, b, s, slack = 0.15) => {
  const band = (v) => [Math.max(0, +(v - slack).toFixed(2)), Math.min(1, +(v + slack).toFixed(2))];
  return { natural: band(n), builtSnow: band(b), steel: band(s) };
};
const ICE = { snowShadow: '#8FB3F5' };
const noKit = (trees = [], rocks = false) => ({ trees, rocks, minTreesPerHa: 0, minRocks: 0, buildings: [] });

export const ICONS = ['peak', 'flag', 'gap', 'gully', 'fork', 'pipe', 'sign', 'fir', 'court', 'arch'];
export const BEDS = ['summitWind', 'risingWind', 'hollowWind', 'treeWind', 'pines', 'crowd'];

export const ZONE_IDENTITY = {
  'SERAC TOP': {
    key: 'seracTop', theme: 'the drop-in', sub: 'measured on Shredders Glacier', icon: 'peak',
    mix: mixOf(0.5, 0.4, 0.1), skin: 'natural', grade: grade({ fog: 0.0010 }),
    kit: noKit([], true), audio: { bed: 'summitWind', gain: 0.5 },
    islands: [{ id: 'GS-ROCK-L', box: [-130, -102, 160, 300], trees: 0, kind: 'fir', rocks: 8, flank: true }, { id: 'GS-ROCK-R', box: [96, 124, 160, 300], trees: 0, kind: 'fir', rocks: 8, flank: true }],
  },
  'BLUE BENCH': {
    key: 'blueBench', theme: 'terraces of blue ice', sub: 'a kicker on every bench', icon: 'flag',
    mix: mixOf(0.3, 0.6, 0.1), skin: 'park', grade: grade(),
    kit: noKit(), audio: { bed: 'risingWind', gain: 0.5 },
    islands: [],
  },
  'CREVASSE FIELD': {
    key: 'crevasse', theme: 'cracks in the ice', sub: 'clear the crevasse', icon: 'gap',
    mix: mixOf(0.3, 0.6, 0.1), skin: 'natural', grade: grade(ICE),
    kit: noKit(), audio: { bed: 'hollowWind', gain: 0.4 },
    islands: [],
  },
  'THE ICEFALL': {
    key: 'icefall', theme: 'the 45 degree face', sub: 'one drop, one landing', icon: 'gully',
    mix: mixOf(0.7, 0.2, 0.1), skin: 'natural', grade: grade(ICE),
    kit: noKit([], true), audio: { bed: 'hollowWind', gain: 0.4 },
    islands: [{ id: 'GI-ROCK-L', box: [-128, -112, 640, 740], trees: 0, kind: 'fir', rocks: 8, flank: true }, { id: 'GI-ROCK-R', box: [96, 120, 640, 740], trees: 0, kind: 'fir', rocks: 8, flank: true }],
  },
  'MID GLACIER': {
    key: 'midGlacier', theme: 'the wide bench', sub: 'hips, a wall, rails', icon: 'fork',
    mix: mixOf(0.2, 0.6, 0.2), skin: 'park', grade: grade(),
    kit: noKit(), audio: { bed: 'treeWind', gain: 0.5 },
    islands: [],
  },
  'BLUE PIPE': {
    key: 'bluePipe', theme: 'the pipe', sub: 'wall to wall', icon: 'pipe',
    mix: mixOf(0.1, 0.8, 0.1), skin: 'park', grade: grade(),
    kit: noKit(), audio: { bed: 'hollowWind', gain: 0.4 },
    islands: [],
  },
  'THE CROSS': {
    key: 'cross', theme: 'the long traverse', sub: 'rollers and rails', icon: 'sign',
    mix: mixOf(0.2, 0.5, 0.3), skin: 'park', grade: grade(),
    kit: noKit(), audio: { bed: 'risingWind', gain: 0.5 },
    islands: [],
  },
  MORAINE: {
    key: 'moraine', theme: 'rock and rubble', sub: 'wedges and a rail', icon: 'fir',
    mix: mixOf(0.5, 0.4, 0.1), skin: 'natural', grade: grade(),
    kit: noKit([], true), audio: { bed: 'pines', gain: 0.5 },
    islands: [{ id: 'GM-ROCK-R', box: [96, 126, 1090, 1340], trees: 0, kind: 'fir', rocks: 10, flank: true }, { id: 'GM-ROCK-L', box: [-130, -110, 1090, 1340], trees: 0, kind: 'fir', rocks: 8, flank: true }],
  },
  'MELTWATER PARK': {
    key: 'meltwater', theme: 'the lower park', sub: 'rolling ground, a hit every few seconds', icon: 'court',
    mix: mixOf(0.2, 0.6, 0.2), skin: 'park', grade: grade(),
    kit: noKit(), audio: { bed: 'crowd', gain: 0.4 },
    islands: [],
  },
  'THE SNOUT': {
    key: 'snout', theme: 'the end of the ice', sub: 'down to the arch', icon: 'arch',
    mix: mixOf(0.4, 0.5, 0.1), skin: 'natural', grade: grade(),
    kit: noKit(['fir']), audio: { bed: 'crowd', gain: 0.4 },
    islands: [
      { id: 'GN-FIR-L', box: [-124, -100, 1610, 1740], trees: 14, kind: 'fir', rocks: 0, flank: true },
      { id: 'GN-FIR-R', box: [100, 124, 1610, 1740], trees: 14, kind: 'fir', rocks: 0, flank: true },
    ],
  },
};
for (const [name, z] of Object.entries(ZONE_IDENTITY)) z.name = name;

export const ISLANDS = Object.values(ZONE_IDENTITY).flatMap((z) => z.islands.map((i) => ({ ...i, zone: z.name })));
