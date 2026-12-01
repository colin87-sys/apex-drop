// APEX DROP — Vehicle recommendation, shared by the HUD cue, [Q] Smart Swap and the bots.
//
// The bots call this with their own position (plus a skill-based lookahead), so a bot that
// "follows the cue" rides exactly what the HUD would have told the player to ride.

/**
 * @param {MountainTerrain} terrain
 * @param {CourseGenerator|null} course  null skips the fork-lane and sky-ring checks
 *                                       (the course only streams around the local player)
 * @param {number} s        distance to evaluate at
 * @param {number} u        lateral position (for fork lanes)
 * @param {string} current  vehicle currently ridden
 * @param {object} [opts]   { mode, h } of the rider, for the airborne sky-ring cue
 * @returns {{ vehicle: string, reason: string, optimal: boolean }}
 *   optimal: whether `current` suits the terrain at `s` (HUD "wrong vehicle" state)
 */
export function recommendVehicle(terrain, course, s, u, current, opts = {}) {
  const biomeInfo = terrain.getBiomeInfo(s);
  const biome = biomeInfo.biome;
  const zoneInfo = terrain.getZoneInfo(s);
  const zone = zoneInfo.zone;
  const chasm = terrain.getChasmInfo(s);
  const mode = opts.mode || 'ground';
  // flight (plans/flight-paths): the wingsuit is not offered before the lip, and nothing nags in
  // the air (the flight hands out the suit itself and gives your gear back at touchdown)
  if (terrain.flight) {
    const fr = terrain.flightAt(s);
    if (fr && s >= fr.biomeS0 && s <= fr.s1 + 2) {
      return { vehicle: current === 'wing' && s < fr.s0 ? 'board' : current, reason: 'THE EDGE', optimal: true };
    }
  }

  // Exclusive zones recommend their signature sport; Open Freeride never nags optimal ground gear!
  let rec = zone.exclusive
    ? zone.exclusive
    : biome.optimalVehicles.includes(current)
      ? current
      : biome.primaryOptimal;
  let reason = zone.exclusive ? zone.name : biome.name;

  const upcomingFork = course ? course.getUpcomingFork(s) : null;
  // 1. Imminent or active Sky Chasm strongly recommends WINGSUIT!
  if (chasm.inChasm || (chasm.upcomingDist !== null && chasm.upcomingDist < 85)) {
    rec = 'wing';
    reason = 'SKY CHASM AHEAD';
  } else if (zoneInfo.remaining < 62 && zoneInfo.nextZone.exclusive) {
    // Telegraph upcoming Exclusive Sport Zone early so skilled players nail PERFECT SWAP!
    rec = zoneInfo.nextZone.exclusive;
    reason = `NEXT: ${zoneInfo.nextZone.name}`;
  } else if (biomeInfo.remaining < 65 && !zoneInfo.nextZone.exclusive) {
    rec = biomeInfo.nextBiome.optimalVehicles.includes(current) ? current : biomeInfo.nextBiome.primaryOptimal;
    reason = `NEXT: ${biomeInfo.nextBiome.name}`;
  } else if (!zone.exclusive && upcomingFork && upcomingFork.dist < 62 && upcomingFork.dist > -10) {
    // In Open Freeride, check which lane of the upcoming fork the rider is carving toward!
    let closestFeat = upcomingFork.fork.lanes[1];
    let bestDu = Infinity;
    for (const feat of upcomingFork.fork.lanes) {
      const du = Math.abs(u - feat.u);
      if (du < bestDu) {
        bestDu = du;
        closestFeat = feat;
      }
    }
    if (closestFeat && bestDu < 5.2) {
      rec = closestFeat.optimal;
      reason = closestFeat.label;
    }
  }

  // If airborne high enough over snow/chasm and approaching sky rings, recommend wing
  if (course && mode === 'air' && (opts.h || 0) > 6.5) {
    for (const f of course.features) {
      if (f.type === 'rings' && f.s <= s + 15 && f.sEnd >= s) {
        rec = 'wing';
        reason = 'SKY RINGS';
        break;
      }
    }
  }

  // Whether the current vehicle suits the terrain right here
  let optimal;
  if (chasm.inChasm) optimal = current === 'wing';
  else if (zone.exclusive) optimal = current === zone.exclusive;
  else if (mode === 'rail') optimal = current === 'board' || current === 'ski';
  else optimal = biome.optimalVehicles.includes(current);

  return { vehicle: rec, reason, optimal };
}
