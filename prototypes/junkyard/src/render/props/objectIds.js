// Which world objects src/render/props/objects.js draws, and which of them wobble when hit. Pure (no three.js), so
// builder.js can list the wobble slots without importing the prop code.
import { OBJECTS } from '../../park/objects.js';
import { BONK_TARGETS } from '../../park/zones.js';

const bonkAt = (o) => BONK_TARGETS.find((b) => b.id === o.existing || Math.hypot(b.x - o.at[0], b.z - o.at[1]) < 0.6);
/** Is this object drawn by this file (and not by the zone prop files or trees.js)? */
export function drawnHere(o) {
  switch (o.verb) {
    case 'ring': case 'portal': case 'gate': case 'knock': case 'spray': case 'scrap': return true;
    case 'under': return !!o.bar; // stage N2: a bar's prop (its GOLD over, `drawnBy`, is drawn with it)
    case 'tap': return !o.existing && !bonkAt(o);
    case 'pass': return !o.existing;
    default: return false; // over, under: existing scenery, or (`drawnBy`) part of another object's prop
  }
}
/** Objects that wobble when hit (their slots follow the park's own in builder.js WOBBLE_IDS). */
export const OBJECT_WOBBLE_IDS = OBJECTS.filter((o) => drawnHere(o) && (o.verb === 'ring' || (o.verb === 'tap' && o.kind !== 'rock')
  || (o.verb === 'gate' && (o.kind === 'flag' || o.kind === 'stubby')))).map((o) => o.id);

