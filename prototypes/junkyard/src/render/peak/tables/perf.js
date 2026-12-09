// PEAK PARK AAA look: the texture platform, tiers and memory switches (owner: WP5a). Pure data. Read through LOOK.aaa.perf.
export const PERF = {
  ktx2: false, // the KTX2 loader (peak/textures.js); false: PNG/WebP only
  ktx2Timeout: 3000,
  anisotropy: { low: 1, medium: 2, high: 4 },
  skipUnusedAtlas: true, // lookScene.js: no 2048 graffiti atlas when nothing on the map samples it (no decals, no tag spots)
  lodSteps: [1, 2, 3], // uLod levels (shaderLib SHARED.uLod, from the resolution governor)
};
