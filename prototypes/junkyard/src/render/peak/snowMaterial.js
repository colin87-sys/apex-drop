// PEAK PARK AAA look: the terrain snow and rock material (PLAN.md 2.5; owner: WP2). Same signature, attributes and uniforms as snow.js's
// createSnowMaterial, which stays untouched. WP0: returns today's material.
import { createSnowMaterial } from '../snow.js';

/** opts: { tier: 'low'|'medium'|'high', sparkle: bool, cheapShadow: bool, doubleFace?: bool } -> THREE.ShaderMaterial named 'Snow'. */
export function createPeakSnowMaterial(opts = {}) { return createSnowMaterial(opts); }
