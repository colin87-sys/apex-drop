// Park v2, step 6: the left side line above The Fork, the construction side (docs-plan/PLAN-v2.md section 3,
// zones 2 and 3, px -170 to -58, pz 150 to 790; the narrated left run of the video tour: a quarter pipe that
// puts you on top of the big face, then a line through half-built construction buildings). The Scoop and The
// Flume on the face, then the Crane Yard on the benches. Corrected numbers (docs-plan/V2-CORRECTIONS.md): C14 the
// Plumb (terrain, mountain.js), C15 the Sump, C20 The Scoop and Yard Gate, C26 stairs, C28 the Shell, C29 the
// Winch.
import { kick, rail, wall, collect } from './field.js';

const LINE_KICKERS = [
  // C20: a quarter-pipe-shaped launch that puts you on top of the face. Air 2.7 s, 43 m, lands near 239
  { id: 'YDK1', name: 'The Scoop', c: [-115, 196], L: 16, W: 14, H: 5.5, lip: 34, v: 20, land: [214, 290], fam: 'TRANS' }, // lane themes Y2: a quarter-pipe-shaped launch (C-007)
  // dense park (FABLE-REVIEW 3.2): the Flume's roller RO4 as a kicker entry with an id, so its 1.7 s air scores
  { id: 'YDK1b', name: 'Flume lip', c: [-115, 298], L: 9, W: 16, H: 1.6, lip: 10, design: 19, land: [304, 380] },
  // C20: over two pitched-roof site huts (pz 404 to 414). Air 2.4 s, 42 m, lands near 440
  { id: 'YDK2', name: 'Yard Gate', c: [-115, 398], L: 12, W: 9, H: 3.2, lip: 22, v: 20.5, land: [416, 480] },
  // dense park (FABLE-REVIEW 3.2): the Crane Yard spine. A kicker on the bench after Yard Gate's landing, then the
  // Plumb (the 5 m roller RO7, now a kicker with an id) with the hanging block as its bonk
  // FABLE-FEATURE-PLAN 5: a step-down between Yard Gate and the Plumb (it was the park's M shape)
  { id: 'YDK4', name: 'Yard step', c: [-115, 492], L: 6, W: 8, H: 1.2, lip: 8, v: 14, land: [496, 530] },
  { id: 'YDK5', name: 'The Plumb', c: [-115, 548], L: 9, W: 14, H: 3.5, lip: 20, v: 11.5, land: [552, 575] },
  // out of the Sump over its rim (C15): SUMP JUMP
  { id: 'YDK3', name: 'Sump kicker', c: [-128, 763.5], L: 5, W: 6, H: 1.4, lip: 26, land: [766, 800] },
].map((k) => ({ ...k, zone: 'craneyard' }));

const LINE_RAMPS = [
  // a copy of the Garden's W1 to D2
  { id: 'YDW1', name: 'Snow ramp', px: -92, pz0: 577, pz1: 583.9, W: 3.4, h0: 0, h1: 'box:YDD2', group: 'YDD2' },
  // C28: the Shell's way out, up to the 3.5 m downhill wall (11 m), then the drop
  // dense park (FABLE-REVIEW 1.3, 3.2): 8 m wide (was 4 at px -116.5), so the ledge, the wall ride and the quarter
  // all reach it
  { id: 'YDW2', name: 'Exit ramp', px: -116.25, pz0: 635, pz1: 642, W: 5.5, h0: 0, h1: 'box:YDD3e', group: 'YDD3e' },
].map((r) => ({ ...r, zone: 'craneyard' }));

const LINE_QUARTERS = [
  // C28: snow drifted against the Shell's right wall, H 4, radius 4.5
  { id: 'YDQ2', name: 'Shell quarter', lipPx: -108.5, side: 1, pz0: 624, pz1: 640, H: 4.0, R: 4.5, group: 'YDD3b' },
].map((q) => ({ ...q, zone: 'craneyard' }));

const LINE_BOXES = [
  { id: 'YDD2', name: 'Yard container', kind: 'container', c: [-92, 590], sx: 2.44, sz: 12.2, H: 2.59, colour: 'fadedBlue', roofRide: true },
  { id: 'YDD1', name: 'Graffiti wall', kind: 'slab', c: [-135, 596], sx: 3, sz: 12, H: 4.5 },
  // The Shell: a roofless half-built room, its door 8 m wide (px -119 to -111) in the uphill wall
  { id: 'YDD3a', name: 'Shell wall, left', kind: 'slab', c: [-123.5, 632], sx: 1, sz: 21, H: 5 },
  { id: 'YDD3b', name: 'Shell wall, right', kind: 'slab', c: [-106.5, 632], sx: 1, sz: 21, H: 5 },
  { id: 'YDD3c', name: 'Shell wall, uphill left', kind: 'slab', c: [-121, 622], sx: 4, sz: 1, H: 5 },
  { id: 'YDD3d', name: 'Shell wall, uphill right', kind: 'slab', c: [-109, 622], sx: 4, sz: 1, H: 5 },
  { id: 'YDD3e', name: 'Shell wall, downhill', kind: 'slab', c: [-115, 642.5], sx: 16, sz: 1, H: 3.5 },
].map((b) => ({ ...b, zone: 'craneyard' }));

export const STAIR_PROPS = [
  // C26: 5 m wide, the rail on the centre line
  { id: 'YDS1', name: 'Showroom stairs', px0: -113, px1: -108, pz0: 680, pz1: 692, steps: 16 },
].map((s) => ({ ...s, zone: 'craneyard' }));

const LINE_RAILS = [
  { id: 'YDR2', name: 'Roof-edge ledge', shape: 'angle', ref: 'roof:YDD2', group: 'YDD2', pts: [[-90.85, 584.5, 0], [-90.85, 595.5, 0]] },
  // C28: an inside ledge along the Shell's left wall (14 m, not 15: it starts 5 m inside the door)
  // dense park (C-044, FABLE-REVIEW 3.2): on the line through the door, ending at the exit ramp
  { id: 'YDR6', name: 'Shell ledge', shape: 'ledge', d: 0.4, ref: 'ground', street: true, pts: [[-118.5, 624, 0.5], [-118.5, 634, 0.5]] },
  // C-040: a flat bar on two crates between the Plumb's landing and the Shell's door
  // FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 4.3 X3, X4 (stage N3): an I-beam on the Step's PERFECT POP flight (0.98 s, lands
  // on it at pz 506) and a bar on the Plumb's (1.49 s, at 561), 8 m short of the Crate bar. No pop: each is a hop-on
  { id: 'YDR9', name: 'I-beam', shape: 'flat', colour: 'craneYellow', ref: 'ground', street: true, pts: [[-115, 506, 0.5], [-115, 520, 0.5]], transfer: { name: 'STEP TO I-BEAM', tier: 'gold' } },
  { id: 'YDR8', name: 'Plumb bar', shape: 'flat', colour: 'orange', ref: 'ground', street: true, pts: [[-115, 560, 0.7], [-115, 570, 0.7]], gapTo: 'YDR7', transfer: { name: 'PLUMB TO BAR', tier: 'gold' } },
  { id: 'YDR7', name: 'Crate bar', shape: 'flat', colour: 'orange', ref: 'ground', street: true, pts: [[-115, 578, 0.7], [-115, 596, 0.7]] },
  // C28: 9 m, peak 4.5 m, up the drift and across the right wall
  { id: 'YDWR1', name: 'Shell wall ride', shape: 'wall', d: 0.3, street: true, group: 'YDD3b', pts: [[-110, 629, 2.0], [-108.4, 630.9, 3.9], [-107.6, 632, 4.5], [-108.4, 633.1, 3.9], [-110, 635, 2.6]] },
  { id: 'YDR3', name: 'Showroom rail', shape: 'round', d: 0.06, colour: 'black', ref: 'ground', street: true, pts: [[-110.5, 678, 0.9], [-110.5, 694, 0.9]] },
  { id: 'YDR4', name: 'Low wall rail', shape: 'flat', colour: 'orange', ref: 'ground', street: true, pts: [[-118, 702, 0.6], [-118, 714, 0.6]] },
  // The Spiral: a curved rail into the Sump
  { id: 'YDR5', name: 'The Spiral', shape: 'round', d: 0.06, colour: 'cyan', ref: 'ground', street: true, pts: [[-112, 722, 0.9], [-113.5, 730, 0.9], [-117, 737, 0.9], [-122, 742, 0.9]] },
].map((r) => ({ ...r, zone: 'craneyard' }));

// The Winch (C29): a short tow from the Shell's drop to the showroom stairs. The gate is at 652, not C29's 646:
// the 3.5 m drop off the Shell's wall lands the rider near pz 650, and a rider in the air cannot take a gate. It
// releases at (-110.5, 670), 8 m above the showroom rail and in line with it, not at 676 beside it: 19 m, not 30.
export const TOWS = [
  { id: 'YDT1', name: 'The Winch', pts: [[-115, 652], [-110.5, 670]], speed: 16, release: 17, aim: [-110.5, 700], lengthApprox: 19, zone: 'craneyard' },
];

export const BONKS = [
  // (the Plumb's block YDH1 is a collider now, physics audit C.4: an upside-down tap on its underside, park/colliders.js)
];

export const GAPS = [
  { id: 'SUMP_JUMP', label: 'SUMP JUMP', from: 'YDK3', past: 772, points: 600 },
  { id: 'YARD_GATE', label: 'YARD GATE', from: 'YDK2', past: 414, points: 1000 },
].map((g) => ({ ...g, zone: 'craneyard' }));

// Scenery (never ridden): the site huts under Yard Gate, the tower crane with its hanging block over the Flume and
// the Plumb's crane C3, the glass-fronted showroom beside the stairs, the Winch hut, the left spill's flags.
export const SCENERY_BOXES = [
  { id: 'YD-HUT1', name: 'Site hut', kind: 'hut', c: [-119, 409], sx: 4, sz: 5, H: 3, colour: '#C9542F' },
  { id: 'YD-HUT2', name: 'Site hut', kind: 'hut', c: [-111, 409], sx: 4, sz: 5, H: 3, colour: '#2F6DB5' },
  { id: 'YD-CRANE1', name: 'Tower crane', kind: 'crane', c: [-98, 323], sx: 2, sz: 2, H: 34, jib: -1, colour: '#F2B705' },
  { id: 'YD-CRANE3', name: 'Tower crane C3', kind: 'crane', c: [-140, 545], sx: 2, sz: 2, H: 30, jib: 1, colour: '#F2B705' },
  { id: 'YDH1', name: 'The Plumb', kind: 'block', c: [-115, 556], sx: 8, sz: 4, H: 2.5, on: 7.8, colour: '#8a8f98', setPiece: 'YDK5' },
  { id: 'YD-SHOWROOM', name: 'Showroom', kind: 'pavilion', c: [-128, 686], sx: 14, sz: 14, H: 4.5, colour: '#2b2f38' },
  { id: 'YD-WINCHHUT', name: 'Winch hut', kind: 'hut', c: [-100, 700], sx: 4, sz: 4, H: 2.8, colour: '#B5432F' },
  { id: 'YD-FLAGS', name: 'Spill flags, left', kind: 'flags', c: [-16, 36], sx: 1, sz: 1, H: 4, colour: '#F5C518' },
];

// ---- Dense park, stage 4 (FABLE-REVIEW 3.3, catalogue C scenes C to F): the Crane Yard field, px -150 to -80 ----
// Beside the yard line's own beats: the tower as a roof ride with a snow ramp (C-025; the shed, C-026, came out in stage 6: 10.6 s to its next hit, and is back in the east lot), the shell
// wall's bank (C-028, C-030), a table (C-031), the pavilion's flat rail (C-057), the slab wall's ledge (C-055), the
// Spiral's side rails (C-067, C-068), the rail terrace (C-069) and the twin rails after the Sump (C-074). The shell's
// downhill wall ride (C-049) and the second stair rail (C-058, YDA11) are not built: the exit ramp YDW2 and the
// line's own YDR4 stand where they would. The Plumb bank (C-032), the butterfly wall (C-036), the crates rail (C-040)
// and the shell-side kicker came out when the Shell's buildings turned solid (physics audit C.4): each ran the rider
// into YDD3 or onto YDR7. They and the shed are back, re-placed, in the east lot (the first block below).
const FIELD = collect(
  // ---- The east lot (Courts street lane thread): PR 59 took out the shed YDA2, the Plumb bank YDA6, the butterfly
  // wall YDA7, the crates rail YDA8 and the shell-side kicker YDA9 (each ran into the solid Shell or the crane C3's
  // mast, or left nothing after it). They come back as one run on the open benches right of the Winch and the
  // showroom stairs (px -90 to -60, pz 655 to 755), below the Shell, where a rider steering back to the line no
  // longer crosses it: the shed roof and the crates rail side by side, then a wall ride on a graffiti slab, a bank
  // that turns the rider back left, and a kicker turned left onto a bar toward the terrace bar YDA18. Ridden with tools/ride-all.mjs at
  // three speeds and 1.5 m either side: all reached, no crash, each next hit under 4 s (V2-CHANGES).
  { BOXES: [
    { id: 'YDA2', name: 'Site shed', kind: 'building', c: [-86, 668], sx: 7, sz: 10, H: 2.5, roofRide: true, alt: true, beat: 'YDT1' },
    { id: 'YDA7s', name: 'Graffiti slab', kind: 'slab', c: [-75, 708], sx: 1, sz: 12, H: 3.3 },
  ] },
  { RAMPS: [{ id: 'YDA2r', name: 'Snow ramp', px: -86, pz0: 655, pz1: 663, W: 5, h0: 0, h1: 'box:YDA2', group: 'YDA2' }] },
  { RAILS: [
    rail('YDA8', 'YDT1', 'Crates rail', 'round', 'orange', [[-78, 658, 0.8], [-77, 670, 0.8]]),
    rail('YDA7', 'YDT1', 'Butterfly wall', 'flat', null, [[-73, 703, 1.0], [-73.9, 708, 3.0], [-73, 713, 1.0]], { shape: 'wall', d: 0.3, ref: undefined, group: 'YDA7s', len: 11, friction: 0.6 }),
  ] },
  { RAILS: [rail('YDA19', 'YDT1', 'Lot bar', 'flat', 'craneYellow', [[-80, 771, 0.6], [-89, 786, 0.6]])] },
  { KICKERS: [kick('YDA9', 'YDT1', 'Lot kicker', -73, 750, 'S', { rot: -20 })] },
  { QUARTERS: [wall('YDA6', 'YDT1', 'Lot bank', -63, 1, 722, 738, { H: 3.0, bank: true, run: 6, contour: true })] },
  { BOXES: [
    { id: 'YDA1', name: 'Site tower', kind: 'building', c: [-145, 500], sx: 7, sz: 12, H: 4, roofRide: true, alt: true, beat: 'YDK5' },
  ] },
  { RAMPS: [
    { id: 'YDA1r', name: 'Snow ramp', px: -145, pz0: 485, pz1: 494, W: 5, h0: 0, h1: 'box:YDA1', group: 'YDA1' },
  ] },
  { QUARTERS: [
    wall('YDA4', 'YDK5', 'Shell wall bank', -92, 1, 506, 526, { H: 3.0, bank: true, run: 5, contour: true }),
  ] },
  { KICKERS: [
    kick('YDA5', 'YDK5', 'Yard table', -100, 540, 'TABLE'),
    kick('YDA17', 'YDR5', 'Terrace kicker', -96, 772, 'S'),
  ] },
  { RAILS: [
    rail('YDA10', 'YDR5', 'Pavilion rail', 'flat', 'craneYellow', [[-110, 658, 0.7], [-110, 667, 0.7]]), // stage 6: off the Showroom's front (YD-SHOWROOM, W1)
    // the Spiral's side rails run its first, straighter part (curved all the way they threw the rider off the
    // yard's side toward nothing)
    rail('YDA13', 'YDR5', 'Spiral side rail', 'round', 'pink', [[-108.5, 721, 0.9], [-110.5, 733, 0.9]]),
    rail('YDA14', 'YDR5', 'Spiral side rail', 'round', 'lime', [[-115.5, 721, 0.9], [-117.5, 733, 0.9]]),
    // after the terrace, a kicker and a bar lead into the Top Park's table
    rail('YDA18', 'YDR5', 'Terrace bar', 'flat', 'pink', [[-100, 800, 0.7], [-103, 812, 0.7]]),
    rail('YDA15a', 'YDR5', 'Terrace rail', 'flat', 'cyan', [[-96, 736, 0.5], [-96, 748, 0.5]]),
    rail('YDA15b', 'YDR5', 'Terrace rail', 'flat', 'pink', [[-91, 736, 1.0], [-91, 748, 1.0]]),
    rail('YDA15c', 'YDR5', 'Terrace rail', 'flat', 'orange', [[-86, 736, 1.5], [-86, 748, 1.5]]),
    rail('YDA16a', 'YDR5', 'Twin ledge', 'ledge', null, [[-112, 776, 0.8], [-112, 788, 0.8]]),
    rail('YDA16b', 'YDR5', 'Twin rail', 'round', 'chrome', [[-107, 776, 0.8], [-107, 788, 0.8]]),
  ] },
);
for (const k of Object.keys(FIELD)) for (const f of FIELD[k]) f.zone ||= 'craneyard';
export const KICKERS = [...LINE_KICKERS, ...(FIELD.KICKERS || [])];
export const RAMPS = [...LINE_RAMPS, ...(FIELD.RAMPS || [])];
export const QUARTERS = [...LINE_QUARTERS, ...(FIELD.QUARTERS || [])];
export const BOXES = [...LINE_BOXES, ...(FIELD.BOXES || [])];
export const RAILS = [...LINE_RAILS, ...(FIELD.RAILS || [])];
