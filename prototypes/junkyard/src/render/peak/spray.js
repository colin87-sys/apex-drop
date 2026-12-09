// PEAK PARK AAA look: the instanced spray pool (PLAN.md 2.9; owner: WP4). effects.js forwards to it under LOOK.aaa.spray when `active`.

/** scene: the THREE.Scene; { tier, cfg (tables/spray.js SPRAY) }. Returns { active, update(dt, rider, deep, camera), burst(kind, x, y, z, strength),
 *  count(), dispose() }. rider: game.js's fx.update rider object; deep: riderFrame's out.deep ({ d, sink, pitch, trench }) or undefined.
 *  WP0: active false (effects.js keeps today's emitters), every method a no-op. */
export function createPeakSpray(scene, { tier = 'medium', cfg = null } = {}) {
  void scene; void tier; void cfg;
  return { active: false, update() {}, burst() {}, count: () => 0, dispose() {} };
}
