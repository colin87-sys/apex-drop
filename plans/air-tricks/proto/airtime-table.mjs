// Air-trick budget table: how long each launch keeps you in the air today, how much rotation
// the current free-rotation rates allow, and what the proposed "airtime-fit" cap would allow.
// Run: node plans/air-tricks/proto/airtime-table.mjs
// Uses the live sim constants (GRAVITY 31, fall x1.15, long-air downforce after 1.15 s) and a
// flat landing at lip height, so world-space step-down landings (PR #7) only make airs longer.

const G = 31;
const FALL = 1.15;
const DT = 1 / 60;

function airtime(vy) {
  let h = 0;
  let t = 0;
  for (;;) {
    const fm = vy < 0 ? FALL : 1;
    const extra = t > 1.15 ? (t - 1.15) * 16 : 0;
    vy -= (G * fm + extra) * DT;
    h += vy * DT;
    t += DT;
    if (h <= 0) return t;
  }
}

// Current per-vehicle numbers from src/sim/constants.js
const VEH = {
  board: { spin: 510, flip: 460, kickerMul: 1.12, ollieVy: 11.6, spinUnit: 180 },
  ski: { spin: 630, flip: 570, kickerMul: 1.04, ollieVy: 11.4, spinUnit: 180 },
  bike: { spin: 450, flip: 470, kickerMul: 1.0, ollieVy: 10.6, spinUnit: 360 },
};

// Launch vy values in src/sim/course.js and game.js
const LAUNCH = [
  ['ollie', null],
  ['roller', 14.8],
  ['hero roller', 17.0],
  ['thermal ramp', 18.8],
  ['kicker', 19.5],
  ['hero kicker', 21.5],
  ['hero kicker, perfect pop', 21.5 * 1.2],
];

// Proposed rule constants (PLAN.md section 5)
const COMMIT_LATENCY = 0.12; // typical time from takeoff to a committed gesture
const SPOT_GAP = 0.12; // rotation must finish this long before touchdown for PERFECT
const FIT_MAX = 1.15; // assisted mode may speed the rotation up to 15% to fit the count
const FLIP_MIN_AIR = 0.9; // below this, flips are not offered (shifty/grab instead)

function cap(rate, unit, t) {
  const usable = Math.max(0, t - COMMIT_LATENCY - SPOT_GAP);
  return Math.floor((usable * rate * FIT_MAX) / unit) * unit;
}

const rows = [];
for (const [vid, v] of Object.entries(VEH)) {
  for (const [name, base] of LAUNCH) {
    const vy = base == null ? v.ollieVy : base * v.kickerMul;
    const t = airtime(vy);
    rows.push({
      vehicle: vid,
      launch: name,
      vy: vy.toFixed(1),
      air_s: t.toFixed(2),
      today_spin_deg: Math.round(v.spin * t),
      today_flip_deg: Math.round(v.flip * t),
      today_both_at_once: `${Math.round(v.spin * t)} + ${Math.round(v.flip * t)}`,
      proposed_spin_cap: cap(v.spin, v.spinUnit, t),
      proposed_flips: t < FLIP_MIN_AIR ? 0 : cap(v.flip, 360, t) / 360,
    });
  }
}
console.table(rows);
