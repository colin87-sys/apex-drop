// Compares airtime options for trick launches: today, removing the long-air downforce,
// and an apex "float" (reduced gravity while |vy| is small), with apex height and distance.
// Run: node plans/air-tricks/proto/hang-options.mjs
const G = 31, FALL = 1.15, DT = 1 / 60;
function fly(vy0, { downforce = true, floatBand = 0, floatMul = 1 } = {}) {
  let vy = vy0, h = 0, t = 0, apex = 0;
  for (;;) {
    let g = G * (vy < 0 ? FALL : 1);
    if (floatBand > 0 && Math.abs(vy) < floatBand) g *= floatMul;
    const extra = downforce && t > 1.15 ? (t - 1.15) * 16 : 0;
    vy -= (g + extra) * DT; h += vy * DT; t += DT; apex = Math.max(apex, h);
    if (h <= 0) return { t, apex };
  }
}
const OPTS = {
  today: {},
  'no long-air downforce': { downforce: false },
  'float |vy|<8 x0.5, no downforce': { downforce: false, floatBand: 8, floatMul: 0.5 },
  'float |vy|<10 x0.4, no downforce': { downforce: false, floatBand: 10, floatMul: 0.4 },
};
const LAUNCH = [['ollie (board)', 11.6], ['roller (board)', 16.6], ['kicker (board)', 21.8], ['hero kicker (board)', 24.1], ['hero perfect (board)', 28.9], ['kicker (ski)', 20.3], ['kicker (bike)', 19.5]];
const speed = { board: 47.5, ski: 63.7, bike: 64.5 };
const rows = [];
for (const [name, vy] of LAUNCH) {
  const v = name.includes('ski') ? 'ski' : name.includes('bike') ? 'bike' : 'board';
  for (const [o, cfg] of Object.entries(OPTS)) {
    const r = fly(vy, cfg);
    rows.push({ launch: name, option: o, air_s: r.t.toFixed(2), apex_m: r.apex.toFixed(1), distance_m: Math.round(r.t * speed[v]) });
  }
}
console.table(rows);
