// S7 dense (backcountry flow): the invented snow shapes of the Glacier backcountry as pure height functions. NOT the real map: every shape here is ours (flagged approx, MANIFEST cls NAT, grade NOT AVAILABLE).
// A stamp is a record { id, kind, c: [x, z], rot (map degrees of travel over it = the way the ground falls, or a side hit's own heading), p: { ... } }; its added height h(s, t) is a smooth function of
// the stamp's own frame: s metres along the heading (downhill), t metres to the RIGHT of it (axis (cos rot, -sin rot) in the map frame). The patch is the terrain plus h (stamps.js).
// Pure: no imports. The profiles are tabulated at 0.1 m and Gaussian smoothed so no crease is sharper than the 0.25 m patch cells can draw.
//   windlip  W m wide, lip H (1.0 to 1.8 m), take-off `ang` degrees (20 to 28) against the terrain, a run of p x H / tan(ang), a lee that falls away over `fall` m
//   pillow   a stack of domes ({ s, t, a (uphill radius), a2 (downhill radius), b, H }), stepping down the slope
//   ledge    a bench raised D m over `L` m of approach that ends in a steep face (about 2 D long): a small drop into the terrain below
//   whoops   n crests `lam` m apart, amplitude A, W m wide
//   sidehit  a wedge bank on a wall: a wind-lip profile whose height grows toward one side (`wedge`), 30 degree face
export const STAMP_KINDS = ['windlip', 'pillow', 'ledge', 'whoops', 'sidehit'];
const PI = Math.PI;
export const smooth01 = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** A 1-D profile: tabulate fn on [s0, s1] at `step`, then smooth with a Gaussian of `sigma`. Returns lookup(s) (0 outside). */
function tab(fn, s0, s1, step = 0.1, sigma = 0.5) {
  const n = Math.round((s1 - s0) / step) + 1, a = new Float64Array(n), b = new Float64Array(n);
  for (let i = 0; i < n; i++) a[i] = fn(s0 + i * step);
  const R = Math.ceil((3 * sigma) / step), ker = [];
  let ks = 0;
  for (let d = -R; d <= R; d++) { const v = Math.exp(-((d * step) ** 2) / (2 * sigma * sigma)); ker.push(v); ks += v; }
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let d = -R; d <= R; d++) { const j = Math.min(n - 1, Math.max(0, i + d)); s += ker[d + R] * a[j]; }
    b[i] = s / ks;
  }
  return (s) => {
    const u = (s - s0) / step;
    if (u <= 0 || u >= n - 1) return u <= 0 ? b[0] : b[n - 1];
    const i = Math.floor(u), f = u - i;
    return b[i] * (1 - f) + b[i + 1] * f;
  };
}
/** Lateral window: 1 inside half-width W/2, a cosine fade to 0 over `fade` m. */
const lat = (t, W, fade) => { const u = Math.abs(t) - W / 2; return u <= 0 ? 1 : u >= fade ? 0 : 0.5 + 0.5 * Math.cos((PI * u) / fade); };

/** The wind lip profile: rise s in [-run, 0] as H u^1.5 (tangent to the terrain at the start, `ang` at the lip), a cosine lee over `fall`. */
function lipProfile(H, ang, fall, sigma = 0.5, ease = 1.5) {
  const run = (ease * H) / Math.tan((ang * PI) / 180);
  return { run, f: tab((s) => (s <= -run ? 0 : s < 0 ? H * Math.pow((s + run) / run, ease) : s < fall ? H * (0.5 + 0.5 * Math.cos((PI * s) / fall)) : 0), -run - 1, fall + 1, 0.1, sigma) };
}

/** Build the height function of a stamp record: { h(s, t), s0, s1, t0, t1 } (extent of the support, own frame). */
export function shapeOf(rec) {
  const p = rec.p;
  switch (rec.kind) {
    case 'windlip': {
      const P = lipProfile(p.H, p.ang, p.fall);
      const half = p.W / 2 + p.fade + Math.abs(p.curve) * (p.W / 2 + p.fade) ** 2;
      return { s0: -P.run - 1.5 - half * 0, s1: p.fall + 1.5 + half * 0, t0: -(p.W / 2 + p.fade), t1: p.W / 2 + p.fade, pad: Math.abs(p.curve) * (p.W / 2 + p.fade) ** 2, h: (s, t) => P.f(s - p.curve * t * t) * lat(t, p.W, p.fade) };
    }
    case 'sidehit': {
      const P = lipProfile(p.H, p.ang, p.fall, 0.4, 1.3);
      return { s0: -P.run - 1.5, s1: p.fall + 1.5, t0: -(p.W / 2 + p.fade), t1: p.W / 2 + p.fade, pad: Math.abs(p.curve) * (p.W / 2 + p.fade) ** 2, h: (s, t) => P.f(s - p.curve * t * t) * lat(t, p.W, p.fade) * (1 + p.wedge * Math.max(-1, Math.min(1, t / (p.W / 2))) * 0.5) };
    }
    case 'pillow': {
      let s0 = 1e9, s1 = -1e9, t0 = 1e9, t1 = -1e9;
      for (const d of p.domes) { s0 = Math.min(s0, d.s - 1.25 * d.a); s1 = Math.max(s1, d.s + 1.1 * d.a2); t0 = Math.min(t0, d.t - 1.1 * d.b); t1 = Math.max(t1, d.t + 1.1 * d.b); }
      return {
        s0: s0 - 0.5, s1: s1 + 0.5, t0: t0 - 0.5, t1: t1 + 0.5, pad: 0,
        h: (s, t) => {
          let m = 0;
          for (const d of p.domes) {
            const ds = s - d.s, dt = t - d.t;
            const r2 = (ds / (ds < 0 ? d.a : d.a2)) ** 2 + (dt / d.b) ** 2;
            if (r2 < 1) { const v = d.H * (0.5 + 0.5 * Math.cos(PI * Math.sqrt(r2))); if (v > m) m = v; }
          }
          return m;
        },
      };
    }
    case 'ledge': {
      const f = p.face * p.D, run = p.L;
      const P = tab((s) => (s <= -run ? 0 : s < -0.6 ? p.D * smooth01((s + run) / (run - 0.6)) : s < 0.6 ? p.D : s < 0.6 + f ? p.D * (1 - smooth01((s - 0.6) / f)) : 0), -run - 1, f + 2.6, 0.1, 0.45);
      return { s0: -run - 1.5, s1: f + 2.5, t0: -(p.W / 2 + p.fade), t1: p.W / 2 + p.fade, pad: Math.abs(p.curve) * (p.W / 2 + p.fade) ** 2, h: (s, t) => P(s - p.curve * t * t) * lat(t, p.W, p.fade) };
    }
    case 'whoops': {
      const L = p.lam, n = p.n, env = (s) => (s < 0 || s > n * L ? 0 : 1);
      // crest k at s = (k + 0.5) L; the profile is a raised cosine per bump, the first and last bump taper from 60 percent
      const P = tab((s) => {
        if (s < 0 || s > n * L) return 0;
        const k = Math.min(n - 1, Math.floor(s / L)), u = s / L - k, amp = p.A * (k === 0 || k === n - 1 ? 0.7 : 1);
        return amp * (0.5 - 0.5 * Math.cos(2 * PI * u)) * env(s);
      }, -1, n * L + 1, 0.1, 0.35);
      return { s0: -1.5, s1: n * L + 1.5, t0: -(p.W / 2 + p.fade), t1: p.W / 2 + p.fade, pad: Math.abs(p.curve) * (p.W / 2 + p.fade) ** 2, h: (s, t) => P(s - p.curve * t * t) * lat(t, p.W, p.fade) };
    }
    default: throw new Error('stamp kind ' + rec.kind);
  }
}

/** The lip line a rider takes off on, in the stamp's frame: lip(s at crest...) used by the placer; see tools/glacier/bc-stamps.mjs for the records. */
export const frameOf = (rec) => { const r = (rec.rot * PI) / 180; return { fx: Math.sin(r), fz: Math.cos(r), lx: Math.cos(r), lz: -Math.sin(r) }; };
/** Own frame -> map. */
export const toMap = (rec, s, t, out = [0, 0]) => { const f = frameOf(rec); out[0] = rec.c[0] + s * f.fx + t * f.lx; out[1] = rec.c[1] + s * f.fz + t * f.lz; return out; };
