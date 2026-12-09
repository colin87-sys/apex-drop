// PEAK PARK AAA look: the spray planner (PLAN.md 2.9; owner: WP4). Pure: distance-based emitters weighted by the powder depth.

/** state: { dt, x, y, z, vx, vy, vz, speedReal, d (powder 0..1), carve (0..1), rock (0..1), grounded: bool, landImpact (m/s, 0 if none) };
 *  mem: the planner's own memory object (distance carried over between calls; pass the same object each frame); cfg: tables/spray.js SPRAY.
 *  Appends spawns to `out` ({ kind: 'cloud'|'clump'|'plume'|'crystal'|'sheet'|'spark', x, y, z, vx, vy, vz, size, life }) and returns it. WP0: none. */
export function planSpray(state, mem, cfg, out = []) { void state; void mem; void cfg; return out; }
