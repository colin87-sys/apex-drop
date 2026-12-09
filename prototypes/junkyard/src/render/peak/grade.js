// PEAK PARK AAA look: the in-shader grade (PLAN.md 2.2; owner: WP1). shaderLib.js appends gradeGLSL(LOOK.aaa.grade) to three's colorspace_pars_fragment
// and calls jjGrade(gl_FragColor.rgb) in colorspace_fragment, before the sRGB encode, in every non-raw program unless JJ_NO_GRADE is defined.
// Constants are baked into the source at module load (no uniforms, never re-compiled).

/** GLSL source of `vec3 jjGrade(vec3 c)` for a grade table (tables/sky.js GRADE). WP0: `identity: true` gives `return c;` (pixel-identical). */
export function gradeGLSL(cfg = {}) {
  if (!cfg || cfg.identity) return /* glsl */ `
vec3 jjGrade(vec3 c) { return c; }`;
  const f = (v) => Number(v).toFixed(5);
  const k = cfg.knee ?? 0.55, sh = cfg.split?.shadow || [1, 1, 1], hi = cfg.split?.highlight || [1, 1, 1];
  // v0 (WP1 tunes): exposure, a C1 rational shoulder above the knee, split toning by luminance
  return /* glsl */ `
vec3 jjGrade(vec3 c) {
  c *= ${f(cfg.exposure ?? 1)};
  vec3 x = max(c - ${f(k)}, 0.0);
  c = min(c, vec3(${f(k)})) + x / (1.0 + x / ${f(1 - k)});
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return c * mix(vec3(${sh.map(f).join(', ')}), vec3(${hi.map(f).join(', ')}), smoothstep(0.15, 0.85, l));
}`;
}
