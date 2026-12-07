// Line V: the run of the owner's video, traced onto the Glacier terrain (PLAN /mnt/project-files/backcountry-flow/PLAN.md section 2.2, traced_line_waypoints.json).
// Map frame (px, pz). The park half (from 22 s) is matched to records ('data'); the backcountry half (0 to 20.5 s) is fitted to the terrain (approx, medium confidence for the area, low for the exact track).
// `marks`: t = the video's second, kind = 'tow-on' | 'tow-off' | 'natural' | 'rail-on' | 'rail-off' | 'kicker' | 'pass' | 'finish', id = the feature id. A rail-on mark's end of entry
// (first or last stored vertex) is computed by the tests' helper (tests/glacierVideoLine.mjs), never hard-coded.
export const VIDEO_LINE = {
  id: 'V',
  approx: true,
  pts: [[-451.6, 869.3],  [-446.7, 888.5],  [-438.7, 932.5],  [-430.7, 976.5],  [-421.4, 1005.2],  [-406.3, 1028.4],  [-383.6, 1057.9],  [-358.8, 1094.3],  [-343.0, 1111.4],  [-325.9, 1145.6],  [-315.5, 1185.1],  [-303.6, 1197.9],  [-285.2, 1209.5],  [-266.1, 1219.2],  [-258.7, 1230.0],  [-255.0, 1245.4],  [-231.0, 1307.2],  [-221.6, 1324.4],  [-194.0, 1368.4],  [-192.0, 1372.7],  [-185.1, 1386.4],  [-139.6, 1442.6],  [-138.1, 1444.1],  [-130.2, 1453.2],  [-119.1, 1472.5],  [-93.3, 1544.6],  [-83.8, 1571.0],  [-80.8, 1579.5],  [-52.6, 1615.9],  [-17.5, 1624.0]],
  marks: [
    { t: 1.8, px: -446.7, pz: 888.5, kind: 'tow-on' }, // tow starts
    { t: 6.5, px: -430.7, pz: 976.5, kind: 'tow-off' }, // rope released
    { t: 8.0, px: -421.4, pz: 1005.2, kind: 'natural' }, // cornice lip
    { t: 22.0, px: -315.5, pz: 1185.1, kind: 'natural' }, // wind lip by the tent
    { t: 23.0, px: -303.6, pz: 1197.9, kind: 'pass', id: 'O037' }, // tent
    { t: 29.5, px: -258.7, pz: 1230.0, kind: 'rail-on', id: 'LR17' },
    { t: 30.6, px: -255.0, pz: 1245.4, kind: 'rail-off', id: 'LR17' },
    { t: 34.0, px: -231.0, pz: 1307.2, kind: 'rail-on', id: 'LR32' },
    { t: 35.6, px: -221.6, pz: 1324.4, kind: 'rail-off', id: 'LR32' },
    { t: 39.3, px: -194.0, pz: 1368.4, kind: 'kicker', id: 'LK43' },
    { t: 40.0, px: -192.0, pz: 1372.7, kind: 'rail-on', id: 'LR46' },
    { t: 41.0, px: -185.1, pz: 1386.4, kind: 'rail-off', id: 'LR46' },
    { t: 45.5, px: -139.6, pz: 1442.6, kind: 'kicker', id: 'LJ12' },
    { t: 46.0, px: -138.1, pz: 1444.1, kind: 'rail-on', id: 'LR54' }, // low end
    { t: 46.6, px: -130.2, pz: 1453.2, kind: 'rail-off', id: 'LR54' }, // high end
    { t: 52.5, px: -93.3, pz: 1544.6, kind: 'kicker', id: 'LJ14' },
    { t: 54.8, px: -83.8, pz: 1571.0, kind: 'rail-on', id: 'LR55' },
    { t: 55.6, px: -80.8, pz: 1579.5, kind: 'rail-off', id: 'LR55' },
    { t: 61.0, px: -17.5, pz: 1624.0, kind: 'finish', id: 'LST_B' },
  ],
};
