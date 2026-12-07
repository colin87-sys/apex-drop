// Kicker clusters (junkyard-proto/v2-dense/FABLE-FEATURE-PLAN.md 3.2, stage B2): kickers side by side that touch,
// each with its own height, length and lip (layout/field.js `cluster`). Ten clusters, 36 members. Each takes the
// place of single kickers that stood 4 to 15 m apart in its zone file (removed there); a member that sat on a line
// keeps its old id and its landing zone, so the line tests and the governor rows still find it.
//
// Members run left to right. `dz` moves a lip down the hill (echelon); `rot` turns an outer member about its inner
// lip corner. A member is an alternative (`alt: true`) unless it is on a line.
import { cluster } from './field.js';

const z = (zone, list) => list.map((k) => ({ ...k, zone }));

export const KICKERS = [
  // CL1 The Tee (catalogue B-004, B-005): the first decision of the run. Three lines part here: the flanks are the
  // yard's and the courts' hips, the centre a roll-over on the main line. Flank lips 20 (the plan's re-measure: 22
  // flew 1.2 s onto 10 degrees)
  ...z('mast', cluster('TEE', 'WRK1', 'The Tee', 0, 56, [
    { id: 'WRT1', W: 7, H: 1.8, L: 7, lip: 20, rot: -18, alt: false, land: [62, 100] },
    { id: 'WRT0', W: 7, H: 0.8, L: 5, lip: 8, alt: false }, // the plan's H 0.5 lip 4 was the drop-in's twin
    { id: 'WRT2', W: 7, H: 1.8, L: 7, lip: 20, rot: 18, alt: false, land: [62, 100], skin: 'natural' }, // round 2 N6: a wind lip on the courts spill
  ])),
  // CL2 Sister One fan (B-016, the owner's example): centre highest; three launch angles, three air times, one
  // landing face above the bench row
  ...z('bigface', cluster('SIS1', 'BFS1', 'Sister One', 0, 212, [
    { id: 'BFA1', W: 8, H: 1.4, L: 8, lip: 6 },
    { id: 'BFS1', name: 'Sister One', W: 7, H: 4.0, L: 20, lip: 24, v: 19.5, alt: false, land: [222, 290] },
    { id: 'BFA2', W: 8, H: 2.4, L: 12, lip: 14 },
  ])),
  // CL3 Crossroads fan: where Blocktown's three sub-lines start; each flank throws toward its own line. The centre
  // stays H 2.4 (not the plan's 2.0): the Block Hop BTK4 after it on blockRight is H 1.6 lip 24
  ...z('bigface', cluster('CRF', 'CROSS', 'Crossroads fan', 0, 488, [
    { id: 'CRK1', W: 6, H: 1.2, L: 6, lip: 14, rot: -10 },
    { id: 'CRK0', name: 'Crossroads kicker', W: 8, H: 2.4, L: 8, lip: 20, v: 14, alt: false, land: [492, 520] },
    { id: 'CRK2', W: 6, H: 1.2, L: 6, lip: 14, rot: 10 },
  ])),
  // CL4 Ramp row (D-019): a stepped echelon of four beside the wide table, a quick 1-2-3-4 into the fence corridor
  // (the three beside the line were never alternatives and stay so: the courts line rides past them)
  ...z('courts', cluster('CTROW', 'CTK4d', 'Ramp row', 106, 548, [
    { id: 'CTK4a', W: 6, H: 0.8, L: 6, lip: 14, dz: -9, alt: false },
    { id: 'CTK4b', W: 6, H: 0.9, L: 6, lip: 16, dz: -6, alt: false },
    { id: 'CTK4c', W: 6, H: 1.0, L: 6, lip: 18, dz: -3, alt: false },
    { id: 'CTK4d', W: 6, H: 1.3, L: 6, lip: 22, alt: false, land: [551, 562] },
  ])),
  // CL5 Top Park triple (D-054, D-053, D-059): left throw to the jump line, straight onto the hip, right to the wall
  // and the kink rail
  ...z('toppark', cluster('TPTRI', 'TOPPARK', 'Top Park triple', -113, 836, [
    { id: 'TPK2', W: 8, H: 2.6, L: 9, lip: 20, rot: -12, v: 15 }, // lip 20: 22 flew 1.2 s onto 6 degrees
    { id: 'TPK1', name: 'Top table', W: 8, H: 2.4, L: 9, lip: 20, deck: 6, v: 15, alt: false, land: [846, 872] },
    { id: 'TPK5', W: 6, H: 1.2, L: 6, lip: 14, rot: 12 },
  ])),
  // CL6 Fence Hopper twins (D-077/078, F-004/005): unequal, into the Luge
  ...z('trough', cluster('TRTWIN', 'TRK1', 'Fence Hopper twins', -82.5, 1250, [
    { id: 'TRK1', name: 'Fence Hopper', W: 10, H: 3.4, L: 14, lip: 24, v: 21.7, alt: false, land: [1270, 1330] },
    { id: 'TRK2', name: 'Side kicker', W: 7, H: 2.0, L: 10, lip: 14, v: 20, alt: false },
  ])),
  // CL7 Funnel wedge row (C-082): two groups of three; with LUT1 seven take-offs across the Funnel
  ...z('proving', cluster('FNL', 'PLU1', 'Funnel row, left', -28, 1580, [
    { id: 'FNK2', W: 5, H: 1.0, L: 5, lip: 16, rot: -12 },
    { id: 'FNK1', W: 6, H: 1.6, L: 7, lip: 16 }, // H 1.6 lip 16: the plan's H 1.8 lip 24 flew 1.3 s onto 9 degrees
    { id: 'FNK4', W: 5, H: 0.8, L: 5, lip: 12 },
  ])),
  ...z('proving', cluster('FNR', 'PLU1', 'Funnel row, right', 6.5, 1578, [
    { id: 'PLT1', name: 'Funnel table', W: 8, H: 2.2, L: 9, lip: 22, deck: 6, v: 13, alt: false, land: [1586, 1604] },
    { id: 'PLT2', name: 'Funnel table, right', W: 8, H: 1.6, L: 8, lip: 16, deck: 4, v: 13, alt: false, land: [1586, 1604] },
    { id: 'FNK3', W: 5, H: 1.0, L: 5, lip: 18, dz: 4, rot: -8 }, // turned in toward the Funnel bar GDR2
  ])),
  // CL8 Quad row (A-061 to A-065): the giant with a 6 m and a 3 m step each side, lips stepping down the hill, all
  // landing on the same 33 degree face
  ...z('lastsend', cluster('QUAD', 'LSK1', 'Quad row', 0, 2077, [
    { id: 'LSA12', W: 8, H: 3, L: 12, lip: 16, dz: 11, v: 22 },
    { id: 'LSA10', W: 10, H: 6, L: 18, lip: 28, dz: 5, v: 23 },
    { id: 'LSK1', name: 'The Last Send', L: 40, W: 22, H: 20, lip: 50, deck: 18, knuckle: 2.5, v: 27, gov: 3.0, oneSided: true, govBefore: 0, alt: false, land: [2105, 2181] },
    { id: 'LSA11', W: 10, H: 6, L: 18, lip: 28, dz: 5, v: 23 },
    { id: 'LSA13', W: 8, H: 3, L: 12, lip: 16, dz: 11, v: 22 },
  ])),
  // CL9 The Array (F-038 to F-042) across the giant's landing: wherever the 4 s air comes down, a ramp is ahead
  ...z('lastsend', cluster('ARRAY', 'ARRAY', 'The Array', 0, 2192, [
    { id: 'LSB1a', W: 10, H: 1.2, L: 8, lip: 10, v: 20.5 }, // feel pass S1: v = the arrival speed before clean landings kept their speed (the governor holds the flight); // lower than the plan's H 1.6 lip 14 (1.8 s onto 8 degrees)
    { id: 'LSB2a', W: 6, H: 0.8, L: 5, lip: 6, v: 20.6 }, // feel pass S1: v = the arrival speed before clean landings kept their speed (the governor holds the flight)
    { id: 'LSB0', name: 'Array ramp', W: 6, H: 1.0, L: 6, lip: 5, design: 22, v: 21.2, alt: false, land: [2196, 2232] }, // feel pass S1: v = the arrival speed before clean landings kept their speed (the governor holds the flight)
    { id: 'LSB3a', W: 6, H: 0.6, L: 4, lip: 2 },
    { id: 'LSB4a', W: 10, H: 1.0, L: 7, lip: 4, dz: 4, v: 20.6 }, // feel pass S1: v = the arrival speed before clean landings kept their speed (the governor holds the flight); // lower than the plan's H 1.2 lip 8 (1.6 s onto 11 degrees)
  ])),
  // CL10 Out-run twins (F-004/F-005): narrow left, wide right
  ...z('lastsend', cluster('TWIN', 'ARRAY', 'Out-run twins', 0, 2244, [
    { id: 'LSB2', W: 6, H: 1.3, L: 7, lip: 14 },
    { id: 'LSB3', W: 12, H: 0.9, L: 6, lip: 12 }, // lip 12, not 8: the Array ramp before it is H 1.0 lip 5
  ])),
];
