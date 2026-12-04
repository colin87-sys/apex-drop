// B. The design-speed launch, analytic: vy, apex above the lip, air time and distance on a 20 degree landing slope,
// per size class at the speed sweep, today's law against the model for P = 0, 0.25, 0.5. node model-table.mjs
const G = 15, DEG = Math.PI / 180, KNEE = 1.1, SPEEDS = [8, 11, 14, 17, 20, 24, 28, 32, 38], LAND = 20 * DEG;
const CLASSES = [['WEDGE', 12, 14], ['S', 18, 12], ['M', 22, 14], ['TABLE', 22, 15], ['L', 26, 17], ['XL', 28, 20], ['King (PLX)', 35, 21], ['Last Send', 50, 27], ['terrain', 25, 16]];
const fly = (v, vy) => { const vh = Math.sqrt(Math.max(v * v - vy * vy, 0.25 * v * v)); const T = 2 * (vy + vh * Math.tan(LAND)) / G; return { apex: vy * vy / (2 * G), T, D: vh * T }; };
const law = (v, lip, vd, P) => { const k = vd * KNEE, s = Math.sin(lip * DEG); return v <= k || P === 1 ? v * s : k * s * (v / k) ** P; };
for (const P of [1, 0.25, 0, 0.5]) {
  console.log(`\n#### ${P === 1 ? "Today's law on a kicker (vy = v sin lip)" : `Model, P = ${P}`}: apex above the lip m / air s / distance m (landing slope 20 degrees)\n`);
  console.log(`| class | lip | design v | ${SPEEDS.join(' | ')} |`); console.log(`|---|---|---|${SPEEDS.map(() => '---').join('|')}|`);
  for (const [c, lip, vd] of CLASSES) console.log(`| ${c} | ${lip} | ${vd} | ${SPEEDS.map((v) => { const f = fly(v, law(v, lip, vd, P)); return `${f.apex.toFixed(1)} / ${f.T.toFixed(1)} / ${f.D.toFixed(0)}`; }).join(' | ')} |`);
}
console.log('\n#### With a PERFECT POP (+5.4 m/s up, speed x 1.1), model P = 0.25: apex above the lip m\n');
console.log(`| class | ${SPEEDS.join(' | ')} |`); console.log(`|---|${SPEEDS.map(() => '---').join('|')}|`);
for (const [c, lip, vd] of CLASSES.slice(0, 7)) console.log(`| ${c} | ${SPEEDS.map((v) => { const a = (law(Math.min(38, v * 1.1), lip, vd, 0.25) + 5.4) ** 2 / (2 * G), b = (Math.min(38, v * 1.1) * Math.sin(lip * DEG) + 5.4) ** 2 / (2 * G); return `${a.toFixed(1)} (today ${b.toFixed(1)})`; }).join(' | ')} |`);
