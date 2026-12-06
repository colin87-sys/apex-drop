// The diamond run: a short tunnel of diamond-shaped frames standing on a kicker's lip, flown through at take-off.
// Pure data and geometry: no three.js, no sim.
//
// Where it comes from: the owner's Shredders recording (12-06-2026 17:38, at about 0:05 to 0:08). A stack of four
// pink and blue diamond frames (squares turned 45 degrees) stands on the lip of a big park kicker; the rider flies
// through all four in the first quarter second of the air, at about 44 mph. Read off the frames: four frames about
// 1.5 m apart along the run, the opening's diagonal about twice the rider's height, the bottom corner at the lip.
// The frame mesh is not in the extracted game files, so the look is built in code (src/render/diamonds.js).
//
// How it scores follows Shredders' line gates (cpp2il: Lirp.LineGateResponse has gate types Start, Checkpoint, End
// and an index; Lirp.Gate.CheckGate(nextPosition, lastPosition) tests the step's segment against the gate's plane):
// frame 0 is the start, the middle ones checkpoints, the last the end; each frame is checked by the rider's step
// crossing its plane, in order, and the run pays its bonus only when every frame was threaded in that one air.
//
// px across (+ right), pz down the hill; `y` is the frame centre's height in the park's own y (not over the snow,
// which falls away under the frames past the lip). Fitted to the yard line's three flights off Yard Gate (YDK2):
// no pop, a plain pop and a PERFECT POP; each centre is the middle of the no-pop and PERFECT POP crossings, so all
// three thread every frame (tests/diamonds.test.mjs keeps that true).

export const DIAMOND_RUNS = [
  {
    id: 'DR-YD2', name: 'Yard Gate diamonds', via: 'YDK2', label: 'DIAMOND RUN',
    x: -115.1,
    // [pz, centre y]: 1.5 m apart from just past the lip (398.0)
    frames: [[398.6, -150.52], [400.1, -149.76], [401.6, -149.1], [403.1, -148.56]],
    R: 1.8, // m: the opening's half-diagonal (centre to an inside corner); the sensor's diamond
    tube: 0.26, // m: the frame's band, drawn outside R
  },
];

/** The rider's centre is feet + this (as a ring's, src/park/objects.js OBJ.CENTRE). */
export const DIAMOND_CENTRE = 0.8;

/**
 * How far the point (x, y) is outside the frame's opening, in metres along the diagonal measure: 0 or less is inside.
 * The opening is a square turned 45 degrees: |dx| + |dy| <= R.
 */
export const diamondMiss = (run, fy, x, y) => Math.abs(x - run.x) + Math.abs(y - fy) - run.R;

/** The run whose kicker is `via`, or null. */
export const diamondRunFrom = (via) => DIAMOND_RUNS.find((d) => d.via === via) || null;
