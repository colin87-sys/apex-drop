// Real maps (Glacier, 540 INDY): small pure helpers of the builders.
/** D20: the end of a rail's polyline the rider leaves by when riding it downhill: 'end' (the last vertex is lower), 'start' (the first is lower) or 'both' (within EXIT_FLAT m). */
export const EXIT_FLAT = 0.3;
export const exitOf = (pts) => { const d = pts[0][2] - pts[pts.length - 1][2]; return d > EXIT_FLAT ? 'end' : d < -EXIT_FLAT ? 'start' : 'both'; };
export const wrap180 = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
/** The rotation of a heading in the map frame: heading minus the frame's bearing, wrapped. */
export const makeRotOf = (bearingDeg) => (headingDeg) => +wrap180(headingDeg - bearingDeg).toFixed(4);
