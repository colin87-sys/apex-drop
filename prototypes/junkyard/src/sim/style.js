// Trick depth (FABLE-TRICK-DEPTH-PLAN sections 3.2 and 3.4): entry keys, the line multiplier by keys, and the style
// bonus. Pure: score.js calls in (stage 3).
//
//   const s = createStyle(emit);
//   s.mark('GRABBED')   during a line (each mark's rule is a predicate below)
//   s.sketchy()         a SKETCHY landing takes one mark off (never below 0)
//   s.bank(total, keys) at the bank: adds FRESH when it applies, returns { marks, bonus } and starts again
import { STYLE } from '../config.js';

export const MARKS = { GRABBED: 1, STOMPED: 1, 'IN AND OUT': 1, LOCKED: 1, SWITCH: 1, LINKED: 1, POPPED: 1, PEAKED: 1, 'ONE BIG ONE': 2, FRESH: 2 }; // (PEAKED: air plan G1, a grab tapped at the top of the air)

/** The key repeats and the line multiplier count: the name without ON, OUT, PRETZEL and REDIRECT. */
export const keyOf = (name) => name.replace(/\b(PRETZEL|ON|OUT|REDIRECT)\b/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * The line multiplier by keys (section 3.2): 1 + 0.5 per distinct key of the air, rail and other families after the
 * first, + 0.25 per distinct ground key (when there is no other key the first ground key is the free one), at most 8.
 * entries: [{ name | key, family }] with family 'ground' for presses, manuals, butters, ollies, wall taps and slashes.
 */
export function lineMultiplier(entries, { step = 0.5, max = 8 } = {}) {
  const A = new Set(), G = new Set();
  for (const e of entries) (e.family === 'ground' ? G : A).add(e.key || keyOf(e.name));
  const a = A.size, g = G.size;
  if (!a && !g) return 1;
  return Math.min(max, a ? 1 + step * (a - 1) + (step / 2) * g : 1 + (step / 2) * (g - 1));
}

/** The bonus for `marks` on a line total: round(total x PER_MARK x min(MAX_MARKS, marks)), at most +50%. */
export const styleBonus = (total, marks) => Math.round(total * STYLE.PER_MARK * Math.min(STYLE.MAX_MARKS, Math.max(0, marks)));

// ---- each mark's rule (section 3.4)

/** GRABBED: a grab overlapping a spin, flip or cork for GRAB_OVERLAP s. */
export const isGrabbed = (overlap) => overlap >= STYLE.GRAB_OVERLAP - 1e-9;
/** STOMPED: a PERFECT landing of an air with a trick. */
export const isStomped = ({ grade, tricks = [] }) => grade === 'PERFECT' && tricks.length > 0;
/** IN AND OUT: one grind spun on and spun out. */
export const isInAndOut = ({ on, out }) => !!(on && out);
/** LOCKED: a stance other than 50-50 held LOCKED_HOLD s, then a PERFECT POP off the rail. */
export const isLocked = ({ stance, stanceT, perfect }) => stance !== '5050' && stanceT >= STYLE.LOCKED_HOLD - 1e-9 && !!perfect;
/** SWITCH: a rotation taken off switch, landed CLEAN or better. */
export const isSwitch = ({ fromSwitch, rotation, grade }) => !!fromSwitch && !!rotation && (grade === 'CLEAN' || grade === 'PERFECT');
/** LINKED: a press, manual or butter ending within LINKED_WITHIN s of a take-off or a rail lock. */
export const isLinked = (gap) => gap >= 0 && gap <= STYLE.LINKED_WITHIN + 1e-9;
/** POPPED: a charged OLLIE or NOLLIE with a trick in its air. */
export const isPopped = ({ named, tricks = 0 }) => !!named && tricks > 0;
/** ONE BIG ONE: BIG_AIR s or more, exactly one rotation, a grab held BIG_GRAB_SHARE of it, CLEAN or better. */
export const isOneBigOne = ({ air, rotations, grabT, grade }) => air >= STYLE.BIG_AIR && rotations === 1 && grabT >= STYLE.BIG_GRAB_SHARE * air - 1e-9 && (grade === 'CLEAN' || grade === 'PERFECT');
/** FRESH: at the bank, FRESH_ENTRIES or more trick entries and no key repeated. */
export const isFresh = (keys) => keys.length >= STYLE.FRESH_ENTRIES && new Set(keys).size === keys.length;

export function createStyle(emit = () => {}) {
  const s = { marks: 0, list: [] };
  s.mark = (name) => {
    const n = MARKS[name];
    if (!n) throw new Error(`unknown style mark ${name}`);
    s.marks += n; s.list.push(name);
    emit({ type: 'style', mark: name, marks: s.marks });
    return s.marks;
  };
  s.sketchy = () => { s.marks = Math.max(0, s.marks - 1); return s.marks; };
  s.bonus = (total) => styleBonus(total, s.marks);
  /** At the bank: FRESH when the keys qualify, then the bonus; the marks start again for the next line. */
  s.bank = (total, keys = []) => {
    if (isFresh(keys)) s.mark('FRESH');
    const out = { marks: Math.min(STYLE.MAX_MARKS, s.marks), list: s.list.slice(), bonus: s.bonus(total) };
    s.reset();
    return out;
  };
  s.reset = () => { s.marks = 0; s.list = []; };
  return s;
}
