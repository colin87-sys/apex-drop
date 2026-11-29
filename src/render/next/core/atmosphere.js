// APEX DROP next — shared atmosphere uniforms (sun, fog, wind, time, camera).
//
// One object, referenced (not copied) by every material through core/materials.js, so the sky,
// lighting and biome systems update it once per frame and every shader sees the same values.
// The GLSL that consumes these (fog and aerial perspective) lives in sky/aerial.js (WS1).

import * as THREE from 'three';

export const atmosphere = {
  uSunDir: { value: new THREE.Vector3(0.3, 0.6, -0.7).normalize() },
  uSunColor: { value: new THREE.Color(1, 0.96, 0.88) },
  uFogColor: { value: new THREE.Color('#bcd9f2') }, // horizon haze colour (linear)
  uFogDensity: { value: 0.0016 }, // per metre
  uFogHeightFalloff: { value: 0.012 }, // per metre above uFogBaseY
  uFogBaseY: { value: 0 },
  uFogStart: { value: 25 },
  uInscatterColor: { value: new THREE.Color(1, 0.85, 0.6) },
  uInscatterPower: { value: 8.0 },
  uAbyssColor: { value: new THREE.Color('#5a4a9a') },
  uAbyssY: { value: -1e6 }, // world Y below which the abyss tint takes over
  uTime: { value: 0 },
  uWind: { value: new THREE.Vector2(0.6, 0.2) },
  uCameraPos: { value: new THREE.Vector3() },
  uExposure: { value: 1.0 },
};

/** Per-frame update of the camera/time uniforms. */
export function updateAtmosphereFrame(camera, time) {
  atmosphere.uCameraPos.value.copy(camera.position);
  atmosphere.uTime.value = time;
}
