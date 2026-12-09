// PEAK PARK AAA look: the sky dome and the sun glare (PLAN.md 2.4; owner: WP1). WP0: today's sky.js objects.
import { buildSkyDome, buildGlare } from '../sky.js';

/** The sky dome for Peak Park: a THREE.Object3D added once to the scene (renderOrder -10 like sky.js's). Horizon colour must stay LOOK.haze.col. */
export function buildPeakSky({ tier = 'medium' } = {}) { return buildSkyDome({ cirrus: tier !== 'low' }); }

/** The sun glare: a THREE.Object3D (WP1: a small additive quad, ±8°, JJ_NO_GRADE). WP0: sky.js's glare. */
export function buildPeakGlare(/* { tier } */) { return buildGlare(); }
