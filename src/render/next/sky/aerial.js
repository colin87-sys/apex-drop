// APEX DROP next — fog and aerial-perspective shader chunk (owned by WS1).
//
// Injected into every lit material by core/materials.js. Works in linear HDR before the post
// tone map. Inputs: world position of the fragment (vApWorldPos) and the shared atmosphere
// uniforms in core/atmosphere.js.

export const AERIAL_PARS = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uFogHeightFalloff;
uniform float uFogBaseY;
uniform float uFogStart;
uniform vec3 uInscatterColor;
uniform float uInscatterPower;
uniform vec3 uAbyssColor;
uniform float uAbyssY;
uniform vec3 uCameraPos;
varying vec3 vApWorldPos;

vec3 apexAerial(vec3 col, vec3 wp) {
  vec3 v = wp - uCameraPos;
  float dist = length(v);
  vec3 dir = v / max(dist, 1e-3);
  float d = max(0.0, dist - uFogStart);
  // Height-attenuated exponential fog integrated along the view ray.
  float h0 = uCameraPos.y - uFogBaseY;
  float k = uFogHeightFalloff;
  float dy = dir.y * d;
  float hf = (abs(dy) > 1e-3) ? (exp(-k * h0) - exp(-k * (h0 + dy))) / (k * dy) : exp(-k * h0);
  float amount = 1.0 - exp(-uFogDensity * d * clamp(hf, 0.0, 4.0));
  float sun = pow(max(dot(dir, uSunDir), 0.0), uInscatterPower);
  vec3 fogCol = mix(uFogColor, uInscatterColor * uSunColor, sun * 0.6);
  float abyss = 1.0 - smoothstep(uAbyssY - 60.0, uAbyssY, wp.y);
  fogCol = mix(fogCol, uAbyssColor, abyss);
  amount = max(amount, abyss * 0.85);
  return mix(col, fogCol, clamp(amount, 0.0, 1.0));
}
`;

export const AERIAL_FRAGMENT = /* glsl */ `
  gl_FragColor.rgb = apexAerial(gl_FragColor.rgb, vApWorldPos);
`;
