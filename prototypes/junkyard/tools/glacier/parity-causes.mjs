// Why a gated parity row fails (the diagnosis of BUILD_NOTES, "Parity findings"), by what it measures.
/** Why a failing row fails (the diagnosis of BUILD_NOTES "Parity findings"), by what it measures. */
export const CAUSES = [
  [/transition radius/, 'reference: the spec polyline (profile_s_y) is rounded to 0.01 m; the arc sagitta is 0.04 to 0.64 m, so 0.005 m of rounding moves a fitted radius by 3 to 12 percent (1 percent needs 0.5 to 2 mm)'],
  [/largest single bin error|built surface through the pack's 1 m bin|kickers with rms <= 0.10/, 'reference: the pack bins are the highest mesh VERTEX per 1 m bin; the probe reads the surface maximum. Under a vertex model 63 of 75 pass; LK58, LK50, LK51, MK20 also differ at the mesh ends'],
  [/deck length after the lip/, 'probe: measures where the top falls 0.25 m, the spec top_len is the edge of the top; the corrected row passes'],
  [/length: mesh foot to front/, 'reference: length_m x cos(pitch) leaves out the height term of a pitched mesh (about 0.7 m at pitch -17.8); the built extent is the rows polyline'],
  [/take-off angle: LSQ slope/, 'probe: the pack angle is a chord (lip bin to the bin 6 m before), not a least-squares line; the chord row passes'],
  [/path length/, 'built shorter than the pack path: straight placeholder, the kinks and curves of the collider path are not in the data (DERIVED rails)'],
  [/anchor (start|end|point)/, 'spec inconsistent: the two measured points are farther apart than the pack path length (or a multi-segment rail), so no straight rail of the path length passes through both'],
  [/built elevation at the/, 'reference: table positions are rounded to 0.1 m; on the steepest stations that is up to 0.26 m of height'],
  [/10 m grade against the table: max/, 'reference: the same position rounding at the steepest stations'],
  [/mean 10 m grade in zone/, 'built terrain is 0.28 degrees steeper than the table over the Lower zone on average (bicubic against the table; not diagnosed further)'],
  [/lip height above the base terrain|landing angle|knuckle drop below the lip|table length, lip to knuckle/, 'D1: the terrain moved to the native raster at x0 2199.21875 (0.78 m west of revision 2); this revision 2 spec value was measured on the old registration, so the row is replaced by the v3 probe in D5 and D11 (not a build error)'],
  [/lift drop/, "the plan's 694.8 contradicts its own station records: 838.38 - 143.08 = 695.30"],
];
export const causeOf = (r) => (CAUSES.find(([re]) => re.test(r.quantity)) || [null, 'undiagnosed'])[1];
export const keyOf = (r) => `${r.check}|${r.id}|${r.quantity}`;

