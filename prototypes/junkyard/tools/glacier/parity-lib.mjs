// Geometry helpers of the parity checks (ports of scripts/v2geom.py: circle fit, the landing finder).
/** Algebraic (Kasa) circle fit of [[s, y], ...]: the radius (Infinity when straight). */
export function fitCircle(pts) {
  const n = pts.length;
  let sx = 0, sy = 0; for (const [x, y] of pts) { sx += x; sy += y; }
  const mx = sx / n, my = sy / n;
  let suu = 0, suv = 0, svv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
  for (const [x, y] of pts) { const u = x - mx, v = y - my; suu += u * u; suv += u * v; svv += v * v; suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u; }
  const det = suu * svv - suv * suv;
  if (Math.abs(det) < 1e-12) return Infinity;
  const a = 0.5 * (suuu + suvv), b = 0.5 * (svvv + svuu);
  const uc = (a * svv - b * suv) / det, vc = (suu * b - suv * a) / det;
  return Math.sqrt(uc * uc + vc * vc + (suu + svv) / n);
}
/** Linear interpolation in sorted [[s, y]...] (clamped). */
export function interp(pts, s) {
  if (s <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (s <= pts[i][0]) { const [a, ya] = pts[i - 1], [b, yb] = pts[i]; return b > a ? ya + (yb - ya) * (s - a) / (b - a) : yb; }
  return pts[pts.length - 1][1];
}
/** The landing, as scripts/v2geom.py landing(): h(d) is the terrain along the heading, d in metres from the lip. */
export function landingOf(hAt, yLip, dmax = 120) {
  const d = [], h = [];
  for (let x = 0; x <= dmax; x += 1) { d.push(x); h.push(hAt(x)); }
  const sl = [], ds = [];
  for (let i = 0; i + 4 < h.length; i++) { sl.push(Math.atan(-(h[i + 4] - h[i]) / 4) * 180 / Math.PI); ds.push(d[i] + 2); }
  const n = sl.length;
  const mean = (i, k) => { let s = 0; for (let j = i; j < i + k; j++) s += sl[j]; return s / k; };
  let kn = null;
  for (let i = 0; i < n - 6; i++) if (sl[i] >= 12 && mean(i, 6) >= 15) { kn = i; break; }
  if (kn === null) return { table_len: null, kind: 'no landing face' };
  const dk = Math.max(ds[kn] - 2, 0), ik = Math.round(dk);
  let j = kn;
  while (j < n - 6 && !(sl[j] < 8 && mean(j, 6) < 8)) j++;
  const i20 = Math.min(ik + 20, h.length - 1);
  const ang = Math.atan(-(h[i20] - h[ik]) / Math.max(d[i20] - d[ik], 1e-6)) * 180 / Math.PI;
  return { table_len: +dk.toFixed(1), knuckle_drop: +(yLip - h[ik]).toFixed(2), landing_angle: +ang.toFixed(1), kind: dk < 3 ? 'step-down' : 'table' };
}

