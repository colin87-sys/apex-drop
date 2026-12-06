// Park v2 moved today's park down the mountain as the Scrap Garden (docs-plan/PLAN-v2.md, zone 6): every pz is
// today's + G and every base height today's + GY. The tests written for today's park read their positions
// through these helpers, so each check is the same check, made at the Garden's new place.
import { GARDEN } from '../src/park/layout.js';
import { GARDEN_SPAWN } from '../src/park/zones.js';
import { createRider } from '../src/sim/rider.js';

export const G = GARDEN.DZ;
export const GY = GARDEN.DY;
/** Today's (px, pz) on the mountain. */
export const at = (px, pz) => [px, pz + G];
/** A rider on the Garden deck (today's start pad), or at a spawn given in today's frame. */
export function gardenRider(spawn = null) {
  return createRider({ spawn: spawn ? { ...spawn, z: spawn.z + G } : GARDEN_SPAWN });
}
/** Today's three lines, each ending in the nearer tow gate as today's did through the berm. */
export const LAP = { centre: 'gardenCentreLap', left: 'gardenLeftLap', right: 'gardenRightLap' };
