// Fits the animation port's grab and leg-limited records to our figure (/mnt/project-files/animation-port/PLAN_REV.md
// 6.7). Reads src/render/poseAnim/shredClipData_<b>.js (tools/shredders/gen_shredClips.py) and writes ONLY
// src/render/poseAnim/shredClipFit_<b>.js. Never touches shredGrabFit.js (fit_grabs.mjs's functions are imported, its CLI
// does not run).
//   node tools/shredders/fit_ext.mjs <b> [--out file]
//
// A record with fit 'grip' (spec fields: grab: 'indy' | ..., phase: 'hold' | 'tweak', default 'hold'): each frame's
// absolute pose = GRAB_BODY[grab][phase] + the frame's delta (the record must be a delta; body and board channels),
// fitted by fitPhase with G = GRABS[grab] (the grab hand on its grip), `from` = the fitted hold for tweak records, `init`
// = GRAB_FIT[grab][phase] where present, the turn kept (w) counted from the grab's own hold. Output per frame: the fitted
// absolute pose `abs`, its `delta` from GRAB_BODY[grab].hold (what the animator adds over the main hold), w, and the report.
// A record with fit 'legs' (spec field base: 'air' (POSES.AIR, default) | 'grab' (POSES.GRAB + GRAB_BODY[grab].hold)):
// the delta is scaled down in steps of 0.05 until every frame stands with the legs >= LEG_MIN - 0.01 (as fitPhase) and the feet under 1 cm off
// their bindings; the scale is stored. A record whose least w (or scale) is under 0.5 is `cut` (not counted visible).
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { POSES, GRABS, GRAB_BODY } from '../../src/render/poseAnim/poses.js';
import { GRAB_FIT } from '../../src/render/poseAnim/shredGrabFit.js';
import { fitPhase, measure, arcs, LEG_MIN, PEN, PEN_GRABS, freeArm, penChecks } from './fit_grabs.mjs';

const BODY = ['hipX', 'hipY', 'hipZ', 'yaw', 'twist', 'bend', 'lean', 'side', 'bPitch', 'bYaw', 'bRoll', 'bX', 'bY', 'bZ'];
const r3 = (v) => +v.toFixed(3);
export const CUT = 0.5;

/** one 'grip' record: { frames: [{ abs, delta, w, report }], w (least), cut } */
export function fitGrip(rec) {
  const g = rec.grab, ph = rec.phase || 'hold', G = GRABS[g], GB = GRAB_BODY[g];
  if (!G || !GB) throw new Error(`fit_ext: record ${rec.src} names no grab (${g})`);
  if (!rec.delta) throw new Error(`fit_ext: grip record ${rec.src} must be a delta`);
  const hold = GB.hold, start = GB[ph] || hold;
  const from = ph === 'tweak' ? arcs({ ...POSES.GRAB, ...hold, reach: 1 }) : null;
  // (grabsrc) over a grab fitted clear of the board (fit_grabs.mjs PEN_GRABS), each frame is fitted clear of it too, as
  // the grab's own phases are: held (the free hand at each key of the grab's hold and tweak loops, the board's rock),
  // coming in from the fitted hold and wound out from it (fit_grabs.mjs penChecks)
  const pen = PEN_GRABS.has(g);
  if (pen) {
    const H = freeArm(g, 'hold'), T = freeArm(g, 'tweak');
    Object.assign(PEN, { on: true, grab: g, arm: { side: H.side, keys: [...H.keys, ...T.keys] }, calm: null, calmIn: null, from: arcs({ ...POSES.GRAB, ...hold, reach: 1 }) });
  }
  const frames = rec.frames.map((d) => {
    const raw = { ...start }; for (const k of BODY) if (typeof d[k] === 'number') raw[k] = (raw[k] ?? 0) + d[k];
    const { c, m, w } = fitPhase(raw, G, { from, init: GRAB_FIT[g]?.[ph] ?? null, turnFrom: start, label: rec.src });
    const abs = Object.fromEntries(BODY.filter((k) => typeof c[k] === 'number').map((k) => [k, r3(c[k])]));
    const delta = Object.fromEntries(Object.keys(abs).map((k) => [k, r3(abs[k] - (hold[k] ?? 0))]));
    const report = `wrist to grip ${(m.d * 100).toFixed(1)} cm, leg ${m.leg.toFixed(3)} m, thigh twist ${m.tw.toFixed(0)} deg, ankle twist ${m.atw.toFixed(0)} deg, turn kept ${Math.round(Math.max(0, w) * 100)}%${pen ? `; body into the board (cm, - clear) ${penChecks(c, G, PEN.from).map(([l, r]) => `${l} ${(r.d * 100).toFixed(1)} ${r.at}`).join(', ')}` : ''}`;
    return { abs, delta, w: r3(Math.max(0, w)), report };
  });
  if (pen) Object.assign(PEN, { on: false, from: undefined });
  const w = Math.min(...frames.map((f) => f.w));
  return { grab: g, phase: ph, frames, w, cut: w < CUT };
}

/** one 'legs' record: { scale, cut, report } */
export function fitLegs(rec) {
  const g = rec.grab || 'indy', G = GRABS[g];
  const base = rec.base === 'grab' ? { ...POSES.GRAB, ...GRAB_BODY[g].hold } : { ...POSES.AIR };
  let scale, worst = null;
  for (scale = 1; scale > 0; scale = +(scale - 0.05).toFixed(2)) {
    worst = { leg: 9, off: 0 };
    for (const d of rec.frames) {
      const c = { ...base };
      for (const k of BODY) if (typeof d[k] === 'number') c[k] = rec.delta ? (base[k] ?? 0) + d[k] * scale : (base[k] ?? 0) + (d[k] - (base[k] ?? 0)) * scale;
      const m = measure(arcs({ ...c, reach: 0 }), G);
      worst.leg = Math.min(worst.leg, m.leg); worst.off = Math.max(worst.off, m.off);
    }
    if (worst.leg >= LEG_MIN - 0.01 && worst.off < 0.01) break; // (fitPhase's own tolerance: the fitted holds stand at 0.36 to 0.37)
  }
  scale = Math.max(0, scale);
  return { scale, cut: scale < CUT, report: `scale ${scale.toFixed(2)}, leg ${worst.leg.toFixed(3)} m, feet off ${(worst.off * 100).toFixed(1)} cm` };
}

/** the file's text for batch b from its DATA */
export function fitFile(b, DATA) {
  const out = {}, rep = [];
  for (const [key, rec] of Object.entries(DATA)) {
    if (rec.fit === 'grip') { const f = fitGrip(rec); out[key] = f; rep.push(`${key} (${rec.src}): least turn kept ${Math.round(f.w * 100)}%${f.cut ? ' CUT' : ''}; ${f.frames.map((x) => x.report).join(' | ')}`); }
    else if (rec.fit === 'legs') { const f = fitLegs(rec); out[key] = f; rep.push(`${key} (${rec.src}): ${f.report}${f.cut ? ' CUT' : ''}`); }
  }
  const body = Object.entries(out).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n');
  return `// The animation port's grab and leg-limited records of batch ${b} (shredClipData_${b}.js, fit: 'grip' | 'legs') fitted to our
// figure. Generated by tools/shredders/fit_ext.mjs ${b}; do not hand-edit.
${rep.map((r) => `//   ${r}\n`).join('')}export const FIT = {
${body}${body ? '\n' : ''}};
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const b = process.argv[2];
  if (!/^b[0-9][a-z]?$/.test(b || '')) { console.error('usage: node tools/shredders/fit_ext.mjs <b> [--out file]'); process.exit(2); }
  const { DATA } = await import(`../../src/render/poseAnim/shredClipData_${b}.js`);
  const at = process.argv.indexOf('--out');
  const file = at > 0 ? process.argv[at + 1] : new URL(`../../src/render/poseAnim/shredClipFit_${b}.js`, import.meta.url);
  const txt = fitFile(b, DATA);
  fs.writeFileSync(file, txt);
  console.log(txt.split('\n').filter((l) => l.startsWith('//   ')).join('\n') || `${b}: no grip or legs records`);
}
