// APEX DROP — The one speed formula, shared by the player and the bots.
//
// Bots call exactly the same function with their own state, so they can never be given
// a speed the player could not have in the same situation (plans/bots-and-progression 5.2).
// Handling v2 (PR #6) plugs its grade term and ski tuck in through cruiseMul / accelMul.

import { BALANCE_V2, PHYSICS, SYNERGY, VEHICLES } from './constants.js';

/** Terrain synergy for a vehicle. Balance v2 keys it by biome, v1 by surface. */
export function synergyOf(st) {
  if (st.balance === 2 && st.biomeId && BALANCE_V2.synergy[st.biomeId]) return BALANCE_V2.synergy[st.biomeId][st.vehicle] ?? 1.0;
  return SYNERGY[st.surface]?.[st.vehicle] ?? 1.0;
}

/** Vehicle speed spec under the active balance. */
export function vehicleSpeedSpec(vehicle, balance = 1) {
  const veh = VEHICLES[vehicle] || VEHICLES.board;
  const o = balance === 2 ? BALANCE_V2.vehicles[vehicle] : null;
  return o ? { ...veh, ...o } : veh;
}

/**
 * @param {object} st
 *   vehicle    vehicle id
 *   surface    biome surface ('snow' | 'dirt' | 'ice')
 *   tier       biome cycle (1-based)
 *   lull       inside a tuck lull
 *   boosting   Nitro held
 *   apex       APEX Overdrive active
 *   flareAdd   wingsuit flare burst (m/s added to the top speed)
 *   cruiseMul  extra cruise multiplier (handling v2 grade/tuck), default 1
 *   accelMul   extra cruise accel multiplier (handling v2), default 1
 *   balance    2 = balance v2 (plans/vehicle-balance/PLAN.md), with biomeId
 * @returns {{cruise:number, top:number, accel:number, synergy:number}}
 */
export function paceTarget(st) {
  const veh = vehicleSpeedSpec(st.vehicle, st.balance);
  const synergy = synergyOf(st);
  const tierSpeed = (st.tier - 1) * PHYSICS.tierSpeedBonus;
  const lullMul = st.lull ? PHYSICS.lullCruiseMul : 1.0;
  const cruise = (veh.baseTopSpeed + tierSpeed) * synergy * lullMul * (st.cruiseMul ?? 1);
  const flareAdd = st.flareAdd || 0;
  const powered = st.boosting || st.apex;
  const apexAdd = st.apex ? PHYSICS.apexSpeedBoost : 0;
  let poweredTop = veh.boostTopSpeed + tierSpeed + apexAdd;
  // v2: Nitro adds its delta on top of the terrain cruise, so terrain still matters on Nitro
  if (st.balance === 2 && BALANCE_V2.boostOverTerrain) poweredTop = cruise + (veh.boostTopSpeed - veh.baseTopSpeed) + apexAdd;
  const top = (powered ? poweredTop : cruise) + flareAdd;
  const accel = (powered || flareAdd > 0 ? PHYSICS.boostAccel : veh.accel * (st.accelMul ?? 1)) * synergy;
  return { cruise, top, accel, synergy };
}

/** Ground and air drag above the target speed (m/s per second). */
export const DRAG_GROUND = 8.5;
export const DRAG_AIR = 3.5;

/**
 * Integrate forward speed one tick towards `top` with the player's accel/drag rules.
 * Returns the new speed, clamped to [minSpeed, maxSpeed].
 */
export function stepSpeed(speed, pace, dt, inAir = false, top = pace.top) {
  let v = speed;
  if (v < top) v = Math.min(top, v + pace.accel * dt);
  else v = Math.max(top, v - (inAir ? DRAG_AIR : DRAG_GROUND) * dt);
  return v < PHYSICS.minSpeed ? PHYSICS.minSpeed : v > PHYSICS.maxSpeed ? PHYSICS.maxSpeed : v;
}
