// APEX DROP next — fog and aerial-perspective shader chunk (owned by WS1).
//
// Injected into every lit material by core/materials.js. Works in linear HDR before the post
// tone map. Inputs: world position of the fragment (vApWorldPos) and the shared atmosphere
// uniforms in core/atmosphere.js.
//
// Model (cheap enough for the medium tier: two exp, two pow, no loops):
//   - height-attenuated exponential fog integrated analytically along the view ray,
//   - per-channel extinction (uFogRGB) so distance turns things blue before it turns them white,
//   - fog colour = the sky's own horizon gradient in that direction (apexSkyBase, shared with the
//     dome), so far ridges melt into the sky behind them,
//   - sun in-scatter (forward lobe) tinted by uInscatterColor,
//   - a separate abyss tint below the track deck (chasm), following the track's descent.
//
// AERIAL_SKY_PARS (uniforms + apexSkyBase) is usable on its own by custom shaders that need the
// sky colour without the varying (sky dome, mist, cloud cards). AERIAL_PARS = it + apexAerial.

export const AERIAL_SKY_PARS = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uFogHeightFalloff;
uniform float uFogBaseY;
uniform float uFogStart;
uniform vec3 uInscatterColor;
uniform float uInscatterPower;
uniform float uInscatterStrength;
uniform vec3 uAbyssColor;
uniform float uAbyssY;
uniform float uAbyssRange;
uniform float uAbyssAmount;
uniform vec3 uCameraPos;
uniform vec3 uSkyZenith;
uniform vec3 uSkyMid;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyHorizonSun;
uniform vec3 uSkyBelow;
uniform vec4 uSkyShape;
uniform vec4 uSkyGlow;
uniform vec4 uFogRGB;
uniform vec3 uDeck;

// Sky radiance without sun disc and clouds: zenith/mid/horizon gradient, warm horizon under the
// sun, below-horizon haze, broad Mie corona. d must be normalised.
vec3 apexSkyBase(vec3 d) {
  float yc = max(d.y, 0.0);
  float tH = 1.0 - exp(-yc * uSkyShape.y);
  float tZ = smoothstep(uSkyShape.x, uSkyShape.x * 2.5 + 0.15, yc);
  vec2 sxz = uSunDir.xz;
  float sl = length(sxz);
  float hl = length(d.xz);
  float az = (sl > 1e-4 && hl > 1e-4) ? dot(d.xz, sxz) / (sl * hl) * 0.5 + 0.5 : 0.5;
  float warm = pow(az, uSkyShape.z) * (1.0 - smoothstep(0.0, uSkyShape.w, yc));
  vec3 col = mix(uSkyHorizon, uSkyHorizonSun, warm);
  col = mix(col, uSkyMid, tH * (1.0 - warm * 0.6)); // the warm sun side reaches higher
  col = mix(col, uSkyZenith, tZ);
  col = mix(col, uSkyBelow, smoothstep(-0.015, -0.12, d.y));
  float mu = max(dot(d, uSunDir), 0.0);
  float mu2 = mu * mu;
  float mu6 = mu2 * mu2 * mu2;
  col += uSunColor * (uSkyGlow.x * mu6 + uSkyGlow.y * pow(mu, 60.0));
  return col * uSkyGlow.w;
}
`;

export const AERIAL_PARS = AERIAL_SKY_PARS + /* glsl */ `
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
  float e0 = exp(-k * h0);
  float hf = (abs(k * dy) > 1e-4) ? (e0 - exp(-k * (h0 + dy))) / (k * dy) : e0;
  float tau = uFogDensity * d * clamp(hf, 0.0, 6.0);
  vec3 amount = min(vec3(1.0) - exp(-tau * uFogRGB.xyz), vec3(uFogRGB.w));
  // Fog colour: the sky behind the fragment (the horizon for downward rays) plus sun in-scatter.
  vec3 sd = normalize(vec3(dir.x, max(dir.y, 0.0), dir.z) + vec3(0.0, 1e-4, 0.0));
  vec3 fogCol = apexSkyBase(sd);
  float mu = max(dot(dir, uSunDir), 0.0);
  fogCol += uInscatterColor * uSunColor * (pow(mu, uInscatterPower) * uInscatterStrength);
  col = mix(col, fogCol, amount);
  // Abyss: violet depth below the track deck (the deck plane follows the track's descent).
  // uAbyssY is the tint's top at the camera; it descends with the deck along the track.
  float top = uAbyssY + uDeck.y * clamp(wp.z - uCameraPos.z, -uDeck.z, uDeck.z);
  float abyss = smoothstep(top, top - uAbyssRange, wp.y);
  col = mix(col, uAbyssColor * uSkyGlow.w, abyss * uAbyssAmount * (0.55 + 0.4 * (1.0 - exp(-dist * 0.01))));
  return col;
}
`;

export const AERIAL_FRAGMENT = /* glsl */ `
  gl_FragColor.rgb = apexAerial(gl_FragColor.rgb, vApWorldPos);
`;
