// APEX DROP next — per-biome light and grade parameters (owned by WS2).
// Sun direction comes from sky/params.js (one sun for sky and light). Colours sRGB hex.
export const LIGHT_PARAMS = {
  alpine: { sunIntensity: 3.2, hemiSky: '#9cc4f5', hemiGround: '#e8eef8', hemiIntensity: 1.1, exposure: 1.0 },
  canyon: { sunIntensity: 3.4, hemiSky: '#a8c8ec', hemiGround: '#d89a6a', hemiIntensity: 1.0, exposure: 1.0 },
  chasm: { sunIntensity: 2.6, hemiSky: '#a9b8f0', hemiGround: '#c8a8e0', hemiIntensity: 1.1, exposure: 1.0 },
  sunset: { sunIntensity: 2.4, hemiSky: '#8a70c8', hemiGround: '#e0a0b8', hemiIntensity: 1.0, exposure: 1.0 },
};
