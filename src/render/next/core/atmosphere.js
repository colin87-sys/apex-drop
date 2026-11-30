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
  uAbyssY: { value: -1e6 }, // world Y below which the abyss tint takes over (at the camera)
  uTime: { value: 0 },
  uWind: { value: new THREE.Vector2(0.6, 0.2) },
  uCameraPos: { value: new THREE.Vector3() },
  uExposure: { value: 1.0 },

  // --- WS1 additions (additive; written by sky/index.js every frame) ---
  // Sky gradient shared by the dome and the fog colour, so far terrain melts into the sky.
  uSkyZenith: { value: new THREE.Color('#0b3fb0') },
  uSkyMid: { value: new THREE.Color('#2a78e0') },
  uSkyHorizon: { value: new THREE.Color('#b9d6f2') },
  uSkyHorizonSun: { value: new THREE.Color('#e8eef5') },
  uSkyBelow: { value: new THREE.Color('#c8d8ea') },
  // x midHeight, y horizonSharp, z horizonSunPow, w horizonSunHeight
  uSkyShape: { value: new THREE.Vector4(0.22, 7, 3, 0.18) },
  // x wide corona, y mid corona, z unused, w sky intensity
  uSkyGlow: { value: new THREE.Vector4(0.18, 0.45, 0, 1) },
  // per-channel extinction scale (aerial perspective blue shift), w = max fog amount
  uFogRGB: { value: new THREE.Vector4(0.7, 0.9, 1.25, 1.0) },
  uInscatterStrength: { value: 0.6 },
  // Track deck plane: x deck Y under the camera, y rise per metre of +Z (the track descends
  // toward -Z), z clamp distance (m) beyond which the plane goes flat. Used for the abyss tint.
  uDeck: { value: new THREE.Vector3(0, 0.26, 400) },
  uAbyssRange: { value: 60 },
  uAbyssAmount: { value: 0 },
};

/** Per-frame update of the camera/time uniforms. */
export function updateAtmosphereFrame(camera, time) {
  atmosphere.uCameraPos.value.copy(camera.position);
  atmosphere.uTime.value = time;
}
