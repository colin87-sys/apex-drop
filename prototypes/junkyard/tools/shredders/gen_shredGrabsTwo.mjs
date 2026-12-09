// Shredders' two-hand grabs and flip shapes as our channels, read straight from their pose files
// (~/shred_anim/raw/poseanim, PLAN.md 3.4 of the move variants): 8106_DoubleHander (double), 8114_Rocket (rocket),
// 8104_Bloodydracula2 (bloody), and the flip's tuck and stretch (8059_JumpPoseData FlipInput / FlipForward /
// FlipBackward). Unlike the one-hand grabs (gen_shredGrabs.py: FK on their full-skeleton clips) these have no clip:
// the pose's own numbers are converted, by rules checked on the one-hand grabs that have both (mute, nose, tail):
//   board      bPitch = -x, bYaw = -y, bRoll = +z of BoardEulerAngles (deg -> rad)
//   hips       hipX = pBip.x, hipZ = -pBip.z * 0.87; yaw = -BipEulerAngles.y (mute -0.155 against the clip's -0.185)
//   torso      their fold = -(BipEulerAngles.z + the three spine bones' z), x 1.27, split 0.45 / 0.55 into bend / lean
//              (as gen_shredGrabs.py); side = +(Bip.x + spine x) (the up axis tips toward the nose); twist = +spine y
//   board pos  from the hips: x and z scaled 0.87 (z flipped), y scaled 0.87 plus the 0.10 m our figure has more
//              between board and hips (mute 0.55 against the clip's 0.55, nose 0.62 / 0.61, tail 0.67 / 0.64)
//   grips      each hand's lock on their board (Left/RightHandLockPosition, their board frame) scaled 0.87, z flipped,
//              plus the wrist's offset from the lock measured on the one-hand grab that holds the same part of the
//              board (our GRAB_DATA grip against its lock: indy and mute for the toe edge, nose, tail)
//   arms       poseAnim/shredAir.js conv(): ours = NOMINAL + ((x, y - 0.02, -z) - their shoulder) * 0.435 / 0.511
// Writes src/render/poseAnim/shredGrabTwoData.js.   node tools/shredders/gen_shredGrabsTwo.mjs [dir of the pose files]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GRAB_DATA } from '../../src/render/poseAnim/shredGrabData.js';

const DIR = process.argv[2] || path.join(os.homedir(), 'shred_anim/raw/poseanim');
const R = Math.PI / 180, S = 0.87, K = 0.435 / 0.511, GAP = 0.10, TG = 1.27, AIR_HIP = 0.74;
const NOM = { L: [0.05, 0.4, -0.22], R: [0.05, 0.4, 0.22] }, SH = { L: [0.04, 0.44, -0.18], R: [0.04, 0.44, 0.18] };
const r3 = (x) => +x.toFixed(3);
const vec = (d) => [d.x, d.y, d.z];
// (the dumps are Python's: NaN and Infinity as bare words)
const load = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f + '.json'), 'utf8').replace(/(-?)\b(NaN|Infinity)\b/g, 'null'));
const seq = (d, n) => d.sequences.find((s) => s.Name.toLowerCase() === n.toLowerCase() && !s.IsSwitch) || null;
const arm = (v, side) => { const n = NOM[side], h = SH[side]; return [r3(n[0] + (v[0] - h[0]) * K), r3(n[1] + (v[1] - 0.02 - h[1]) * K), r3(n[2] + (-v[2] - h[2]) * K)]; };
const lockOurs = (l) => [l[0] * S, l[1] * S, -l[2] * S];
/** A pose of theirs -> our body and board channels. */
function body(p) {
  const be = vec(p.BoardEulerAngles), bp = vec(p.BoardPosition), bip = vec(p.BipEulerAngles), pb = vec(p.pBip);
  const sp = p.SpineAngles.slice(0, 3).map(vec), sum = (i) => sp.reduce((a, s) => a + s[i], 0);
  const wrap = (a) => ((a + 180) % 360 + 360) % 360 - 180;
  const fold = -(wrap(bip[2]) + sum(2)) * R * TG;
  const hipX = pb[0], hipZ = -pb[2] * S;
  return {
    hipX: r3(hipX), hipY: AIR_HIP, hipZ: r3(hipZ), yaw: r3(-wrap(bip[1]) * R), twist: r3(sum(1) * R), bend: r3(0.45 * fold), lean: r3(0.55 * fold), side: r3((wrap(bip[0]) + sum(0)) * R),
    bPitch: r3(-wrap(be[0]) * R), bYaw: r3(-wrap(be[1]) * R), bRoll: r3(wrap(be[2]) * R),
    bX: r3(hipX + (bp[0] - pb[0]) * S), bY: r3(AIR_HIP - (-(bp[1] - pb[1]) * S + GAP)), bZ: r3(hipZ - (bp[2] - pb[2]) * S),
  };
}
const their = (p) => ({ board: vec(p.BoardEulerAngles).map((x) => +x.toFixed(2)), boardPos: vec(p.BoardPosition).map(r3), bip: vec(p.BipEulerAngles).map((x) => +x.toFixed(2)), pBip: vec(p.pBip).map(r3),
  spine: p.SpineAngles.slice(0, 3).map((s) => vec(s).map((x) => +x.toFixed(1))), lockL: vec(p.LeftHandLockPosition).map(r3), lockR: vec(p.RightHandLockPosition).map(r3), stretch: r3(p.GroundStretchDistance), moi: vec(p.MOI).map((x) => +x.toFixed(1)) });

// [ours, file, hold sequence, start sequence, tweak sequences, the one-hand grab whose lock calibrates each hand's wrist: L, R]
const TWO = [
  ['double', '8106_DoubleHander', 'double', 'startDouble', ['doubletweak1'], { L: ['8112_Mute', 'mute', 'mute'], R: ['8107_Indy', 'indy', 'indy'] }],
  ['rocket', '8114_Rocket', 'rocket', 'startRocket', ['rockettweak1', 'rockettweak2'], { L: ['8113_Nosegrab2', 'nosegrab', 'nose'], R: ['8113_Nosegrab2', 'nosegrab', 'nose'] }],
  ['bloody', '8104_Bloodydracula2', 'bloody', 'startBloody', ['bloodytweak1', 'bloodytweak2'], { L: ['8117_TailGrab', 'tailgrab', 'tail'], R: ['8117_TailGrab', 'tailgrab', 'tail'] }],
];
const out = {};
for (const [name, file, hold, start, tweaks, cal] of TWO) {
  const d = load(file), H = seq(d, hold), hp = H.poses[H.poses.length - 1];
  const o = { src: `${file}/${H.Name}`, their: their(hp), body: body(hp) };
  for (const s of 'LR') {
    // the wrist's offset from the lock, on the one-hand grab of the same part of the board
    const [cf, cs, cg] = cal[s], cp = seq(load(cf), cs).poses.slice(-1)[0], ch = GRAB_DATA[cg].hold;
    const one = ['L', 'R'].find((x) => cp[(x === 'L' ? 'Left' : 'Right') + 'HandLockStrength'] > 0.5);
    const cl = lockOurs(vec(cp[(one === 'L' ? 'Left' : 'Right') + 'HandLockPosition'])), cgp = [ch[`grip${one}x`], ch[`grip${one}y`], ch[`grip${one}z`]];
    const off = [cgp[0] - cl[0], cgp[1] - cl[1], cgp[2] - cl[2]];
    const l = lockOurs(vec(hp[(s === 'L' ? 'Left' : 'Right') + 'HandLockPosition']));
    o['grip' + s] = [r3(l[0] + off[0]), r3(l[1] + off[1]), r3(l[2] + off[2])];
    o['cal' + s] = `${cf}/${cs} ${one} lock -> GRAB_DATA.${cg} grip, offset ${off.map((x) => x.toFixed(3)).join(' ')}`;
  }
  // each hand's place before it goes on: the free arm's target in the one-hand grab the other hand holds
  o.free = {};
  for (const s of 'LR') {
    const [cf, cs] = cal[s === 'L' ? 'R' : 'L'], cp = seq(load(cf), cs).poses.slice(-1)[0];
    if (cp[(s === 'L' ? 'Left' : 'Right') + 'HandLockStrength'] < 0.5) o.free[s] = arm(vec(cp[s + 'ArmTarget']), s);
  }
  const st = seq(d, start);
  if (st) o.start = { src: `${file}/${st.Name}`, len: +st.length.toFixed(2), keys: st.poses.map((p) => [+p.phase.toFixed(2), arm(vec(p.LArmTarget), 'L'), arm(vec(p.RArmTarget), 'R')]) };
  o.tweaks = {};
  for (const t of tweaks) {
    const s = seq(d, t); if (!s) continue;
    // each end as a delta of the board's turn from the hold (our channels)
    o.tweaks[t] = s.poses.map((p) => { const a = body(p); return { phase: +p.phase.toFixed(2), bPitch: r3(a.bPitch - o.body.bPitch), bYaw: r3(a.bYaw - o.body.bYaw), bRoll: r3(a.bRoll - o.body.bRoll), yaw: r3(a.yaw - o.body.yaw) }; });
  }
  out[name] = o;
}

// the flip held open (our lawn dart): their stall poses. StallTamdog is the pose the held jump button brings while the
// rider is upside down in a flip (controls: JumpInput 1, UpsideDownError 0.9 / 0.75): legs long (the board 0.90 m under
// the hips, the ride's 0.83), the spine arched back 47 deg, the arms down by the sides, and the largest moment of
// inertia of any air pose (13.6 / 3.3 / 12.0; the flip's tuck FlipInput: 5.1 / 4.1 / 5.1), so the turn all but stops.
// Its other orientations: -Center0 (upright: straight, no arch), -LeanRight0 / -LeanLeft0 (rolled onto a side: a
// cork's), -TiltBack0, -TiltForward0; StallSpin is the same stall in a spin (arms up and wide, 15.0 / 3.9 / 13.1).
// `arch`: the hips' pitch and the spine's fold as theirs split them (rad, + forward), not scaled.
const flipTheir = (p) => { const t = their(p); delete t.lockL; delete t.lockR; delete t.stretch; return t; };
const archOf = (p) => { const w = (a) => ((a + 180) % 360 + 360) % 360 - 180; return { bend: r3(-w(p.BipEulerAngles.z) * R), lean: r3(-p.SpineAngles.slice(0, 3).reduce((a, x) => a + x.z, 0) * R) }; };
const J = load('8059_JumpPoseData'), flip = {};
for (const n of ['FlipInput', 'FrontFlip', 'BackFlip', 'StallTamdog', 'StallTamdog-Center0', 'StallTamdog-LeanRight0', 'StallTamdog-LeanLeft0', 'StallTamdog-TiltBack0', 'StallTamdog-TiltForward0', 'StallSpin']) {
  const s = seq(J, n); if (!s) continue;
  flip[n] = { len: +s.length.toFixed(2), poses: s.poses.map((p) => ({ phase: +p.phase.toFixed(2), their: flipTheir(p), body: body(p), armL: arm(vec(p.LArmTarget), 'L'), armR: arm(vec(p.RArmTarget), 'R'), arch: archOf(p),
    key: vec(p.KeyAngles).map((x) => +x.toFixed(1)), head: vec(p.HeadPosition).map(r3) })) };
}

const js = `// Shredders' two-hand grabs (DoubleHander, Rocket, Bloodydracula2) and the flip's tuck and stretch poses, converted
// from their pose files to our channels: body and board of each hold (before the fit to our figure), where each wrist
// holds the board (our board frame from its centre), the start sequence's arm targets, each tweak end's board turn.
// Generated by tools/shredders/gen_shredGrabsTwo.mjs (the conversion rules are at its top); do not hand-edit.
export const GRAB_TWO_DATA = ${JSON.stringify(out).replace(/,"(rocket|bloody)":/g, ',\n  "$1":')};
export const FLIP_POSE_DATA = ${JSON.stringify(flip).replace(/\},"(\w+)":\{"len"/g, '},\n  "$1":{"len"')};
`;
fs.writeFileSync(new URL('../../src/render/poseAnim/shredGrabTwoData.js', import.meta.url), js);
for (const [n, o] of Object.entries(out)) console.log(n, JSON.stringify(o.body), '\n  gripL', o.gripL, 'gripR', o.gripR, '\n  ', o.calL, '\n  ', o.calR, '\n  start', JSON.stringify(o.start), '\n  tweaks', JSON.stringify(o.tweaks));
for (const [n, o] of Object.entries(flip)) for (const p of o.poses) console.log(n, p.phase, JSON.stringify(p.arch), JSON.stringify(p.body), 'L', p.armL, 'R', p.armR, 'key', p.key, 'moi', p.their.moi);
