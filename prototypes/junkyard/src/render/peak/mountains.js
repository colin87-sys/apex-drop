// PEAK PARK AAA look: the procedural mid mountains against the painted panorama (PLAN.md 2.6 and addendum A; owner: WP1).
// lookScene.js calls applyPeakMountains on the group backdrop/build.js returned, after the panorama's own hiding of `backdrop-far`.

/** Hide the layers `cfg.layers` turns off (keys: near, mid, far, town, forest, spindrift; false = hidden) and, when `cfg.material` is 'peak', give the
 *  layer meshes the new material (WP1). Returns the group. WP0: every layer true and material 'old': nothing changes. */
export function applyPeakMountains(group, { cfg, tier = 'medium' } = {}) {
  void tier;
  if (!group || !cfg) return group;
  for (const c of group.children) {
    const key = String(c.name || '').replace(/^backdrop-/, '');
    if (cfg.layers && cfg.layers[key] === false) c.visible = false;
  }
  // cfg.material === 'peak': WP1 swaps the 'Backdrop' ShaderMaterial of the layer meshes here (a smooth normal attribute comes from mesh.js)
  return group;
}
