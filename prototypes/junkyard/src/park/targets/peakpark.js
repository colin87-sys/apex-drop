// PEAK PARK's target layer (project files peakpark-objects-audit/REPORT.md, "Recommended fix" 2). Pure data: no imports.
//
// The audit found Peak Park's jumps, rails and walls all work but almost nothing to hit: four kinds of scenery touch, all in the first 250 m.
// This layer adds three kinds of target, spread down the whole 2.25 km line (s: metres along the peak guide, LINES.peak):
//
//   ring chains  DIAMOND_RUNS: four diamond frames on the lip of five of the line's big jumps (s 267, 564, 992, 1405, 1543), flown through at
//                take-off (DIAMOND per frame, DIAMOND_RUN for all four in one air). Fitted to the guided line's own flights: the frames sit on the
//                median of 13 bot runs (tools/peakpark/targets-ride.mjs --fit writes them) 2, 5, 8 and 11 m past the lip, so a rider who follows the line
//                square threads them; one who drifts a few metres or arrives slow misses one.
//   limbo banners  OBJECTS, verb `under` with `bar` (a soft banner on two truss towers, render/props/objects.js barProp): across four run-outs
//                where every bot is back on the snow (s 1060, 1510, 1800, 2130), the underside 3.1 m over the snow (a 1.4 m gap over the
//                head: LIMBO). An ollie into it scores nothing and costs nothing (soft). They fill the bottom half, which had nothing to hit.
//   wire taps    WIRES: thin colliders along prayer-flag strings (src/park/colliders.js): a touch is a WIRE TAP, never a crash. Four are our own
//                low strings across run-outs of the middle and bottom (an ollie under one taps it; riding through passes under it); the other 19
//                are Peak Park's drawn strings (the FlagsPivot records, 7 strings, and the 12 on the pillar tops of the PillarsAndFlags records),
//                read from the drawn meshes (VISUALS). They hang 11 to 210 m off the line and most 5 m or more over the snow, so on the ride they
//                are scenery a rider can tap only off the line. Each point [px, y (world), pz, r].
//
// px across (+ right), pz down the map (Peak Park runs toward -pz). A diamond frame is [pz, px, y], y the park's own y; `yaw` is the jump's
// heading (k.rot in radians), so the frames face the flight (src/park/diamonds.js framePlane).

export const DIAMOND_RUNS = [
  // s 267: PEAK-go3331 (13 of 13 guided-line bot flights thread all four frames)
  { id: 'PK-D1', name: 'Top Deck', via: 'PEAK-go3331', label: 'RING CHAIN', yaw: -2.5007, frames: [[-187.95, 57.02, -67.31], [-190.36, 55.22, -64.97], [-192.75, 53.42, -62.93], [-195.15, 51.62, -61.29]], R: 3.5, tube: 0.7 },
  // s 564: PEAK-go1087 (10 of 13 guided-line bot flights thread all four frames)
  { id: 'PK-D2', name: 'Kick Eight', via: 'PEAK-go1087', label: 'RING CHAIN', yaw: -0.9287, frames: [[-246.62, -158.53, -165.19], [-244.76, -160.88, -163.12], [-242.88, -163.22, -161.44], [-240.98, -165.55, -159.96]], R: 3.5, tube: 0.7 },
  // s 992: PEAK-go7750 (12 of 13 guided-line bot flights thread all four frames)
  { id: 'PK-D3', name: 'Pagoda Gate', via: 'PEAK-go7750', label: 'RING CHAIN', yaw: -2.0246, frames: [[-333.12, -536.81, -297.07], [-334.45, -539.5, -294.55], [-335.79, -542.19, -292.54], [-337.04, -544.91, -291.22]], R: 3.5, tube: 0.7 },
  // s 1405: PEAK-go3330 (12 of 13 guided-line bot flights thread all four frames)
  { id: 'PK-D4', name: 'Long Drop', via: 'PEAK-go3330', label: 'RING CHAIN', yaw: 2.618, frames: [[-557.35, -802.73, -443.4], [-559.94, -801.22, -441.24], [-562.52, -799.69, -439.47], [-565.1, -798.15, -438.18]], R: 3.5, tube: 0.7 },
  // s 1543: PEAK-go3333 (10 of 13 guided-line bot flights thread all four frames)
  { id: 'PK-D5', name: 'Last Large', via: 'PEAK-go3333', label: 'RING CHAIN', yaw: -3.1416, frames: [[-689, -789.76, -496.92], [-692, -789.69, -494.7], [-695, -789.67, -492.86], [-698, -789.65, -491.5]], R: 3.5, tube: 0.7 },
];

// The limbo banners: `under` objects with a `bar` key (soft, drawn as a banner by barProp; no GOLD over: its sensor assumes a +pz flight).
// box [px0, px1, pz0, pz1]: 0.8 m along the run, across the bots' spread plus 2.5 m each side; the banner is drawn along the box's long side.
const banner = (id, name, s, box, h0 = 3.1, h1 = 4.4) => ({ id, verb: 'under', name, kind: 'bar', via: null, box, at: [(box[0] + box[1]) / 2, (box[2] + box[3]) / 2], h0, h1, solid: false, bar: id, set: id, phase: 'ride', twoFaced: true, s });
export const OBJECTS = [
  banner('PK-B1', 'Pagoda run-out banner', 1060, [-599.5, -598.7, -361.0, -348.0]),
  banner('PK-B2', 'Long Drop run-out banner', 1510, [-793.4, -782.4, -653.9, -653.1]),
  banner('PK-B3', 'Lower bowl banner', 1800, [-744.5, -731.5, -931.5, -930.7]),
  banner('PK-B4', 'Last mile banner', 2130, [-544.3, -532.3, -1173.7, -1172.9]),
];

export const WIRES = [
  // our own low strings across four run-outs where every bot rides on the snow (s 810, 1290, 1600, 2220): strung 1.95 m over
  // the snow between two poles (`own`: drawn by render/props/threelines.js, the poles thin colliders too). Wire contacts are sensed in the air only
  // (sim/collide.js airContacts), so riding through passes under them, and an ollie that is in the air under one taps it (the rider's body reaches
  // 2.0 m). Points [px, y, pz, r] every 1.5 m square across the guide, 3.5 m past the bots' spread each side, y the snow's + 1.95 m. Kept 1 s or
  // more short of a kicker's run-in, where a pop would be kept for its lip (PARAMS.popApproach). tools/peakpark/targets-ride.mjs measures the pop
  // timings that tap each one.
  { id: 'PK-W-F1', name: 'Mid-mountain flags', own: true, s: 810, pts: [[-376.82, -244.33, -320.25, 0.15], [-376.64, -244.62, -318.89, 0.15], [-376.46, -244.9, -317.54, 0.15], [-376.29, -245.12, -316.18, 0.15], [-376.11, -245.29, -314.83, 0.15], [-375.93, -245.47, -313.47, 0.15], [-375.75, -245.61, -312.12, 0.15], [-375.57, -245.72, -310.76, 0.15], [-375.4, -245.83, -309.41, 0.15], [-375.22, -245.89, -308.05, 0.15]] },
  { id: 'PK-W-F2', name: 'Long Drop run-in flags', own: true, s: 1290, pts: [[-798.45, -408.81, -454.67, 0.15], [-799.38, -408.8, -453.66, 0.15], [-800.31, -408.78, -452.65, 0.15], [-801.24, -408.7, -451.64, 0.15], [-802.18, -408.62, -450.63, 0.15], [-803.11, -408.46, -449.62, 0.15], [-804.04, -408.24, -448.61, 0.15], [-804.98, -407.96, -447.6, 0.15], [-805.91, -407.61, -446.59, 0.15]] },
  { id: 'PK-W-F3', name: 'Lower bowl flags', own: true, s: 1600, pts: [[-778.49, -541.49, -742.71, 0.15], [-779.91, -541.66, -742.84, 0.15], [-781.33, -541.8, -742.97, 0.15], [-782.76, -541.9, -743.09, 0.15], [-784.18, -542.03, -743.22, 0.15], [-785.61, -542.16, -743.34, 0.15], [-787.03, -542.29, -743.47, 0.15], [-788.46, -542.43, -743.6, 0.15], [-789.88, -542.58, -743.72, 0.15], [-791.31, -542.71, -743.85, 0.15], [-792.73, -542.84, -743.97, 0.15]] },
  { id: 'PK-W-F4', name: 'Last mile flags', own: true, s: 2220, pts: [[-516.84, -722.59, -1259.28, 0.15], [-518.27, -722.6, -1259.56, 0.15], [-519.69, -722.61, -1259.84, 0.15], [-521.12, -722.62, -1260.12, 0.15], [-522.55, -722.63, -1260.4, 0.15], [-523.98, -722.62, -1260.68, 0.15], [-525.41, -722.61, -1260.96, 0.15], [-526.84, -722.61, -1261.24, 0.15], [-528.27, -722.56, -1261.52, 0.15], [-529.69, -722.56, -1261.8, 0.15]] },
  // Peak Park's own prayer-flag strings, read from the drawn meshes
  { id: 'PK-W-go701.0', name: 'FlagsPivot prayer flags', pts: [[19.08, -87.22, -263.5, 0.34], [20.09, -87.95, -263.52, 0.49], [21.42, -88.77, -263.53, 0.45], [22.72, -89.46, -263.54, 0.37], [24.05, -90.06, -263.53, 0.37], [25.43, -90.57, -263.52, 0.3], [26.42, -90.89, -263.51, 0.19]] },
  { id: 'PK-W-go736.0', name: 'FlagsPivot (3) prayer flags', pts: [[-244.23, -198.2, -289.06, 0.31], [-243.67, -197.58, -289.33, 0.53], [-242.85, -196.57, -289.7, 0.55], [-242.05, -195.51, -290.05, 0.57], [-241.24, -194.24, -290.39, 0.76], [-240.42, -192.82, -290.71, 0.87], [-239.82, -191.61, -290.93, 0.54]] },
  { id: 'PK-W-go739.7', name: 'FlagsPivot prayer flags', pts: [[16.79, -81.36, -253.26, 0.92], [18.05, -83.58, -253.99, 1.38], [19.74, -86.02, -255.01, 1.15], [21.44, -88.02, -256.07, 0.95], [23.12, -89.67, -257.15, 0.82], [24.69, -90.97, -258.17, 0.7], [25.96, -91.9, -259.01, 0.37]] },
  { id: 'PK-W-go9826.9', name: 'PillarsAndFlags (2) prayer flags', pts: [[-368.93, -237.55, -305.08, 0.16], [-368.41, -237.73, -304.09, 0.2], [-367.7, -237.89, -302.7, 0.15], [-367.03, -237.94, -301.4, 0.15], [-366.36, -237.89, -300.1, 0.15], [-365.64, -237.73, -298.71, 0.2], [-365.13, -237.55, -297.72, 0.16]] },
  { id: 'PK-W-go730.7', name: 'FlagsPivot (1) prayer flags', pts: [[-241.24, -193.04, -318.15, 0.2], [-241.14, -192.68, -316.26, 0.35], [-240.98, -192.02, -313.76, 0.48], [-240.81, -191.08, -311.2, 0.62], [-240.62, -189.89, -308.71, 0.78], [-240.4, -188.35, -306.16, 0.9], [-240.22, -186.97, -304.3, 0.6]] },
  { id: 'PK-W-go756.0', name: 'FlagsPivot (2) prayer flags', pts: [[-460.23, -254.18, -221.84, 0.33], [-458.29, -254.78, -221.09, 0.44], [-455.7, -255.34, -220.1, 0.31], [-453.14, -255.63, -219.13, 0.18], [-450.57, -255.64, -218.18, 0.16], [-447.92, -255.39, -217.21, 0.29], [-446.06, -255.05, -216.53, 0.26]] },
  { id: 'PK-W-go762.0', name: 'FlagsPivot (5) prayer flags', pts: [[-95.39, -139.62, -361.46, 0.15], [-94.35, -139.43, -361.88, 0.24], [-93.11, -139.13, -362.37, 0.28], [-91.71, -138.69, -362.92, 0.32], [-90.46, -138.23, -363.41, 0.36], [-89.17, -137.6, -363.9, 0.4], [-88.15, -137.02, -364.28, 0.3]] },
  { id: 'PK-W-go795.0', name: 'FlagsPivot (4) prayer flags', pts: [[-89.93, -139.69, -350, 0.22], [-88.91, -139.98, -349.91, 0.28], [-87.39, -140.3, -349.78, 0.23], [-85.84, -140.52, -349.63, 0.18], [-84.42, -140.63, -349.5, 0.15], [-82.93, -140.65, -349.36, 0.15], [-81.8, -140.6, -349.25, 0.15]] },
  { id: 'PK-W-go8255.3', name: 'PillarsAndFlags prayer flags', pts: [[72.51, -83.87, -264.85, 0.16], [73.35, -84.04, -265.58, 0.19], [74.53, -84.18, -266.61, 0.15], [75.63, -84.22, -267.57, 0.15], [76.74, -84.15, -268.53, 0.16], [77.91, -83.98, -269.56, 0.21], [78.75, -83.79, -270.29, 0.17]] },
  { id: 'PK-W-go8255.17', name: 'PillarsAndFlags prayer flags', pts: [[80.8, -83.77, -272.08, 0.16], [81.64, -83.94, -272.81, 0.19], [82.82, -84.08, -273.84, 0.15], [83.92, -84.12, -274.8, 0.15], [85.03, -84.06, -275.76, 0.16], [86.2, -83.89, -276.79, 0.21], [87.04, -83.7, -277.52, 0.17]] },
  { id: 'PK-W-go9823.0', name: 'PillarsAndFlags prayer flags', pts: [[93.04, -101.72, -377.81, 0.16], [93.88, -101.89, -378.54, 0.19], [95.06, -102.03, -379.57, 0.15], [96.16, -102.07, -380.53, 0.15], [97.27, -102.01, -381.49, 0.16], [98.44, -101.84, -382.52, 0.21], [99.28, -101.65, -383.25, 0.17]] },
  { id: 'PK-W-go9824.0', name: 'PillarsAndFlags (5) prayer flags', pts: [[-593.15, -685.01, -1167.07, 0.16], [-592.18, -685.19, -1166.51, 0.2], [-590.83, -685.35, -1165.73, 0.15], [-589.56, -685.4, -1165, 0.15], [-588.29, -685.35, -1164.26, 0.15], [-586.94, -685.19, -1163.49, 0.2], [-585.97, -685.01, -1162.93, 0.16]] },
  { id: 'PK-W-go9825.0', name: 'PillarsAndFlags (3) prayer flags', pts: [[51.43, -108.25, -411.15, 0.16], [51.72, -108.42, -412.23, 0.2], [52.12, -108.57, -413.73, 0.15], [52.5, -108.61, -415.15, 0.15], [52.88, -108.55, -416.57, 0.16], [53.28, -108.38, -418.07, 0.2], [53.57, -108.2, -419.15, 0.16]] },
  { id: 'PK-W-go9827.0', name: 'PillarsAndFlags (4) prayer flags', pts: [[-527.82, -668.22, -1052.61, 0.16], [-527.26, -668.4, -1051.64, 0.2], [-526.48, -668.55, -1050.29, 0.15], [-525.75, -668.6, -1049.02, 0.15], [-525.01, -668.55, -1047.75, 0.15], [-524.24, -668.39, -1046.4, 0.2], [-523.68, -668.21, -1045.43, 0.16]] },
  { id: 'PK-W-go9828.0', name: 'PillarsAndFlags (8) prayer flags', pts: [[-788.87, -693.7, -1219.12, 0.16], [-787.85, -693.88, -1218.66, 0.2], [-786.43, -694.04, -1218.02, 0.15], [-785.1, -694.09, -1217.41, 0.15], [-783.77, -694.04, -1216.8, 0.15], [-782.35, -693.88, -1216.15, 0.2], [-781.33, -693.7, -1215.69, 0.16]] },
  { id: 'PK-W-go9829.0', name: 'PillarsAndFlags (6) prayer flags', pts: [[-772.46, -619.48, -1015.98, 0.16], [-771.46, -619.66, -1016.46, 0.2], [-770.05, -619.82, -1017.13, 0.15], [-768.73, -619.87, -1017.77, 0.15], [-767.41, -619.82, -1018.4, 0.15], [-766, -619.66, -1019.08, 0.2], [-765, -619.48, -1019.56, 0.16]] },
  { id: 'PK-W-go9830.0', name: 'PillarsAndFlags prayer flags', pts: [[-689.64, -484.98, -715.39, 0.16], [-689.08, -485.16, -714.42, 0.2], [-688.3, -485.31, -713.07, 0.15], [-687.57, -485.36, -711.8, 0.15], [-686.83, -485.31, -710.53, 0.15], [-686.06, -485.15, -709.18, 0.2], [-685.5, -484.97, -708.21, 0.16]] },
  { id: 'PK-W-go9832.0', name: 'PillarsAndFlags (1) prayer flags', pts: [[-181.46, -152.29, -481.48, 0.16], [-181.16, -152.47, -480.41, 0.2], [-180.73, -152.63, -478.91, 0.15], [-180.34, -152.68, -477.5, 0.15], [-179.94, -152.63, -476.09, 0.15], [-179.52, -152.48, -474.59, 0.2], [-179.22, -152.3, -473.51, 0.16]] },
  { id: 'PK-W-go9833.0', name: 'PillarsAndFlags (7) prayer flags', pts: [[-796.89, -672.92, -1132.77, 0.16], [-795.8, -673.1, -1133, 0.2], [-794.28, -673.26, -1133.32, 0.15], [-792.84, -673.31, -1133.62, 0.15], [-791.4, -673.26, -1133.92, 0.15], [-789.88, -673.1, -1134.24, 0.2], [-788.79, -672.92, -1134.47, 0.16]] },
];

export const ARCS = [];
export const TARGET_GAPS = [];
export const HIDDEN = [];
export const THREAD_LINES = [];
