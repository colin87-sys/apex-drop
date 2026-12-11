// The Shredders animation port's registry (/mnt/project-files/animation-port/PLAN_REV.md, batch B0). Every batch module
// (b1aGrabLean.js ... b7RideLife.js) is imported here from day one, so a batch PR edits only its own module. Each exports
//   export default { moves: { 'x.<move>': { main, mainWeight, subs: [...], over, repeat? } }, hooks: { <point>: fn } }
// Its moves are merged into variants.js LIB (stamped `ext: true`); its hooks are called by poseAnim/index.js.
//
// ---- ext/README: the conventions (PLAN_REV.md 3.4; one rule each) ----
// Ids       every EXT move key and every id (main and subs) starts with `x.`; every sub lists `clips: [...]` (the
//           Shredders clips it plays); main is today's look; `repeat: 'sub'` is the default (variants.js: the no-repeat
//           rule drops only the last sub, only while another sub fits).
// Toe/heel  the sign the ride's carve already uses: e = cv.edge ?? s.steer (index.js), e >= 0 = toe (RIDE_DATA.toe). No
//           extra switch flip anywhere; data stay in the board (stance) frame. Shredders' `Left` = heel and `Right` = toe for
//           ground clips; for grab, shifty and take-off clips the builder MEASURES which of <x>left / <x>right moves hipX or
//           side toward +X (the toes) and names the subs toe / heel, never from the name.
// Take-off  X.takeoffEdge: the mean of that same e over the last 0.3 s on the snow, latched at the `takeoff` event.
//   edge
// Spin sign X.trickSign > 0 = SpinLeft (index.js uses SHRED.spinL for trickSign > 0).
// Mirror    only clipSample.mirror(): the SIDEWAYS channels (twist, roll, side, yaw, bYaw, bRoll, headY) negated and the
//           hands swapped L <-> R with z negated (index.js handToM; see B0_NOTES.md for why z and not x).
// Data      only tools/shredders/gen_shredClips.py output (shredClipData_<b>.js) and fit_ext.mjs (shredClipFit_<b>.js);
//           no hand-typed pose numbers; scales allowed, each documented in its sub as [ours].
// Overlap   each EXT move declares `over` (the existing moves it must not stack on, PLAN_REV.md section 5) and checks
//           X.ownMain(move) right after that move's own pick of the same moment.
// No        hook code allocates nothing per frame (no closures, arrays or objects: keep scratch at module level), uses dt
//   alloc   only (no frame counters), and never touches ch.x / want or imports index.js (a lint test checks the files).
//
// ---- the hooks (index.js calls each point's functions in registration order, only with variants on) ----
//   ride(dt, s, X)                on the snow, after the carve and the pump (B6, B7)
//   wind(dt, s, X)                in responses(), before the wind-up's counter-twist (B4); X.windLean, X.windStart
//   pop(dt, s, tr, X)             in the air, after the pop pose and the flip's set-up (B4)
//   air(dt, s, tr, active, X)     in the air, after the spin / flip / dart block (B5)
//   spin(dt, s, tr, X)            in a spin, after spinVariant (B3); X.spinFirst on its first frame
//   shifty(dt, s, tr, sh, X)      in a shifty, before its board / torso turn (B2); X.shiftyK, X.shiftyStart
//   grab(dt, s, tr, X)            while a grab is shown, after the sub-branch's tweak deltas (B1a, B1b); X.grabNew
//   prep(dt, s, tr, left, X)      in the air, after the reach for the landing and prepShape (B5); X.prepNew
//   land(dt, s, X)                on the snow in a landing (landT < 2), before the off-line landing table (B5)
//   rail(dt, s, X)                on a rail, after railVariant (B6)
//   event(e, X)                   after index.js has handled the event (so its picks and facts are this event's)
//
// ---- X, the API (built once per animator; index.js) ----
//   methods   addP(p, w, sgn), mixP(p, w), handTo(side, target, w), sample(rec, phase, out), mirror(frame, out),
//             ownMain(move, compat?), pick(move, ctx) (records vInfo.ext[move]), shown(id, w) (the census)
//   facts     time, dt, popT, landT, airTotal, airRun, grabT, tweakAt, tw, gOut, vIn, vOut, held, grabOn, inSpin,
//   (read)    trickKind, trickSign, landGrade, landYaw, landSide, checkSideW, takeoffEdge, calmFor, goodRow,
//             spinAfterTakeoff, extFit, carveK, windLean, windSign, windStart, spinFirst, shiftyK, shiftyStart, grabNew,
//             prepNew
//   settable  windScale, throwScale, shiftyScale (1 = today; reset to 1 at every take-off and respawn), landTab (a table
//             of snow frames like GD.landL; cleared at take-off), railTab ({ [style]: frames }: replaces RD[style] while
//             set), extGrabOn (set each frame an EXT grab layer is on; cleared at the start of every frame)
import b1a from './b1aGrabLean.js';
import b1b from './b1bTweakSide.js';
import b2 from './b2Shifty.js';
import b3 from './b3Spin.js';
import b4 from './b4Takeoff.js';
import b5 from './b5AirLand.js';
import b6 from './b6Ground.js';
import b7 from './b7RideLife.js';

/** the batch modules, in PLAN_REV.md order */
export const BATCHES = { b1a, b1b, b2, b3, b4, b5, b6, b7 };
/** the hook points index.js calls */
export const HOOK_POINTS = ['ride', 'wind', 'pop', 'air', 'spin', 'shifty', 'grab', 'prep', 'land', 'rail', 'event'];

/**
 * The registry of a set of batch modules: { moves: every batch's moves, stamped ext: true (repeat 'sub' unless the move
 * says otherwise), hooks: { point: [fn, ...] }, batchOf: { move: batch } }. Throws on a key or id without `x.`, an id used
 * twice, a move in two batches, an unknown hook point.
 */
export function buildRegistry(batches) {
  const moves = {}, hooks = Object.fromEntries(HOOK_POINTS.map((p) => [p, []])), batchOf = {}, ids = new Set();
  for (const [b, mod] of Object.entries(batches)) {
    for (const [k, M] of Object.entries((mod && mod.moves) || {})) {
      if (!k.startsWith('x.')) throw new Error(`ext/${b}: move key ${k} must start with "x."`);
      if (moves[k]) throw new Error(`ext/${b}: move ${k} is also ${batchOf[k]}'s`);
      if (!M || typeof M.main !== 'string' || !Array.isArray(M.subs)) throw new Error(`ext/${b}: move ${k} needs main and subs`);
      for (const id of [M.main, ...M.subs.map((v) => v.id)]) {
        if (typeof id !== 'string' || !id.startsWith('x.')) throw new Error(`ext/${b}: id ${id} of ${k} must start with "x."`);
        if (ids.has(id)) throw new Error(`ext/${b}: id ${id} is used twice`);
        ids.add(id);
      }
      moves[k] = { ...M, ext: true, repeat: M.repeat ?? 'sub', batch: b };
      batchOf[k] = b;
    }
    for (const [p, fn] of Object.entries((mod && mod.hooks) || {})) {
      if (!hooks[p]) throw new Error(`ext/${b}: no hook point ${p} (one of ${HOOK_POINTS.join(', ')})`);
      if (typeof fn !== 'function') throw new Error(`ext/${b}: hook ${p} is not a function`);
      hooks[p].push(fn);
    }
  }
  return { moves, hooks, batchOf };
}
const REG = buildRegistry(BATCHES);
/** every batch's moves (variants.js merges them into LIB) */
export const EXT_MOVES = REG.moves;
/** { point: [fn, ...] }: index.js calls them */
export const HOOKS = REG.hooks;
/** { 'x.<move>': batch } */
export const EXT_BATCH = REG.batchOf;
