// The cluster primitive's fixture (FABLE-FEATURE-PLAN 7, stage A1): two clusters on the bare main lane
// (JJ_BARE_LANE=1), never in the park. tests/cluster.test.mjs sets globalThis.JJ_FIXTURE_KICKERS to these before it
// imports the layout.
// - FXFAN, the owner's example: three abreast on the Sisters' bench edge (pz 298, landing on the 29 degree face),
//   the centre one taller and steeper, the two outer ones lower.
// - FXHIP, a tri-hip with a table: turned outer members and a governed table in the middle, on the bench before the
//   27 degree face at pz 1200 (the Top Park triple's numbers: a rider off the low hip once landed beside the table's
//   back face and was thrown off its side).
// - FXECH, a stepped echelon of four (the video's array and ramp row): lips stepping down the hill as they grow, on
//   the bench before the face at pz 1310.
import { cluster } from '../../src/park/layout/field.js';

export const FIXTURE_KICKERS = [
  ...cluster('FXFAN', 'FIXTURE', 'Fixture fan', 0, 298, [
    { id: 'FXF1', W: 6, H: 1.4, L: 6, lip: 16 },
    { id: 'FXF2', W: 8, H: 2.6, L: 9, lip: 28 },
    { id: 'FXF3', W: 6, H: 1.4, L: 6, lip: 16 },
  ]),
  ...cluster('FXHIP', 'FIXTURE', 'Fixture tri-hip', 0, 1194, [
    { id: 'FXH1', W: 8, H: 2.6, L: 9, lip: 20, rot: -12 },
    { id: 'FXH2', W: 8, H: 2.6, L: 9, lip: 22, deck: 6, v: 15 },
    { id: 'FXH3', W: 6, H: 1.2, L: 6, lip: 14, rot: 12 },
  ]),
  ...cluster('FXECH', 'FIXTURE', 'Fixture echelon', 0, 1306, [
    { id: 'FXE1', W: 6, H: 0.8, L: 5, lip: 12, dz: -6 },
    { id: 'FXE2', W: 6, H: 1.2, L: 6, lip: 18, dz: -4 },
    { id: 'FXE3', W: 6, H: 1.6, L: 7, lip: 22, dz: -2 },
    { id: 'FXE4', W: 8, H: 2.4, L: 9, lip: 26 },
  ]),
].map((k) => ({ ...k, zone: 'fixture' }));
