// PEAK PARK AAA look: the terrain snow / rock material and the terrain shadow bake (owner: WP2). Pure data. Read through LOOK.aaa.snow.
export const SNOW = {
  material: 'old', // 'old': createPeakSnowMaterial returns snow.js's material (WP0); 'peak': the new one
  detailTaps: { low: 1, medium: 2, high: 2 },
  glitterLayers: { low: 0, medium: 1, high: 3 },
  packTint: '#B7D7EC',
  tshadow: { baked: false, cell: 1.5, url: 'assets/peak/tshadow.bin' }, // baked: false keeps the runtime computeTerrainShadow (WP0)
};
