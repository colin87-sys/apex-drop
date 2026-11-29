// APEX DROP next — per-biome sky, cloud and fog parameters (owned by WS1).
// Colours are sRGB hex; sky/index.js converts to linear. Sun direction is given as
// azimuth (degrees, 0 = straight down the track (-Z), +90 = right (+X)) and elevation (degrees).
export const SKY_PARAMS = {
  alpine: {
    zenith: '#0b4fc4', horizon: '#cfe8ff', groundHaze: '#e6f1ff',
    sunAzimuth: 35, sunElevation: 48, sunColor: '#fff4dc', sunIntensity: 1.0,
    fogColor: '#bcd8f5', fogDensity: 0.0011, fogHeightFalloff: 0.010, inscatter: '#fff1d6',
  },
  canyon: {
    zenith: '#1557c0', horizon: '#bcd9f2', groundHaze: '#f1d7b8',
    sunAzimuth: -40, sunElevation: 55, sunColor: '#fff0d0', sunIntensity: 1.0,
    fogColor: '#c9d4e6', fogDensity: 0.0010, fogHeightFalloff: 0.008, inscatter: '#ffe2b8',
  },
  chasm: {
    zenith: '#3f6fc9', horizon: '#ffc9b5', groundHaze: '#d9b8e6',
    sunAzimuth: 30, sunElevation: 12, sunColor: '#ffd9b0', sunIntensity: 1.0,
    fogColor: '#c4b5e8', fogDensity: 0.0013, fogHeightFalloff: 0.006, inscatter: '#ffc8a0',
  },
  sunset: {
    zenith: '#3b2a7a', horizon: '#ff9a4a', groundHaze: '#e58fb0',
    sunAzimuth: -55, sunElevation: 3, sunColor: '#ffb070', sunIntensity: 1.0,
    fogColor: '#c89ac8', fogDensity: 0.0012, fogHeightFalloff: 0.007, inscatter: '#ffa060',
  },
};
