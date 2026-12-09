// PEAK PARK AAA look: the texture platform, tiers and memory switches (owner: WP5a). Pure data (no imports; loads in Node and the tile worker).
// Read through LOOK.aaa.perf, or imported directly by peak/textures.js and render/quality.js. PLAN.md 3.1, 3.4, 3.5; PLAN_REV2.md R2.7.
export const PERF = {
  // ---- textures (peak/textures.js) ----
  ktx2: true, // KTX2 (Basis) first, PNG/WebP fallback; false (or ?ktx2=0): PNG/WebP only. Nothing is fetched until a package calls loadPeakTexture
  ktx2Timeout: 3000, // ms for the transcoder to start, and to transcode a file, once their bytes have arrived; past it KTX2 is off for the session
  netTimeout: 20000, // ms of network for one file (transcoder, .ktx2, image) before it counts as failed
  transcoderPath: 'assets/basis/', // basis_transcoder.js + .wasm (copied from three/examples/jsm/libs/basis), relative to the page
  texturePath: 'assets/peak/', // <name>[_md].ktx2 / .png / .webp
  fallbackExt: 'png', // the image fallback ('png' or 'webp')
  // `_md` (512^2) variants for textures registered with { md: true } (R2.7: medium loads _md until the panorama has KTX2; the all-image fallback
  // uses _md everywhere). mdTiers: tiers that always load _md; mdOnImage: tiers that load _md when the texture falls back to PNG/WebP
  mdTiers: ['low', 'medium'],
  mdOnImage: ['low', 'medium', 'high'],
  anisotropy: { low: 1, medium: 2, high: 4 }, // snow textures (3.5); clamped to the device's maximum
  skipUnusedAtlas: true, // lookScene.js: no 2048 graffiti atlas when nothing on the map samples it (no decals, no tag spots)

  // ---- tiers (PLAN.md 3.5): what each tier draws. Packages read their own row: TIERS.<feature>[tier] ----
  TIERS: {
    pixelRatioCap: { low: 1.25, medium: 1.5, high: 2 }, // (existing: config.js QUALITY.maxPixelRatio, kept equal)
    snowDetailTaps: { low: 1, medium: 2, high: 2 },
    glitterLayers: { low: 0, medium: 1, high: 3 },
    rockTaps: { low: 1, medium: 2, high: 2 }, // low: planar; medium: biplanar; high: biplanar + height bump
    rockBump: { low: false, medium: false, high: true },
    trench: { low: 'tint', medium: 'bump', high: 'gradient' }, // tint only / tint + derivative bump / + gradient bump and rim
    nearShadow: { low: 1024, medium: 2048, high: 4096 }, // (existing: QUALITY.shadowMap)
    shadowTaps: { low: 4, medium: 4, high: 16 },
    cirrusTaps: { low: 0, medium: 1, high: 2 },
    mountainTaps: { low: 0, medium: 1, high: 2 }, // R2.2.6 skirt: low vertex lit
    propDetailTaps: { low: 0, medium: 1, high: 1 },
    sprayPool: { low: 256, medium: 512, high: 768 },
    sprayCloudCap: { low: 30, medium: 60, high: 90 },
    snowAnisotropy: { low: 1, medium: 2, high: 4 },
  },

  // ---- governor look steps (PLAN.md 3.4): SHARED.uLod = the resolution governor's level (0..3, main.js). Shaders branch on the uniform
  // (render/quality.js LOD_GLSL), never on a define; CPU users read lodLook(level). A step is on at uLod >= its level. ----
  LOD: {
    glitterDrop: 1, // drop one glitter layer
    sprayScale: [1, 0.7, 0.6, 0.5], // spray spawn share by level
    trenchBump: 2, // trench bump off (tint stays)
    detailTapDrop: 2, // one snow detail tap fewer (the 11 m ripple)
    glitterOff: 3, // last resort: no glitter, no rock bump, no cirrus
    rockBumpOff: 3,
    cirrusOff: 3,
  },
  lodSteps: [1, 2, 3], // (WP0 name kept) the levels that change the look
};
