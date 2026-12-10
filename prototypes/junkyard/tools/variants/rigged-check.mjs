// The rigged-rider check of the animation port (/mnt/project-files/animation-port/PLAN_REV.md 6.11, 10.1 check 5). PR 244's
// five rigged riders copy 16 toy joints onto a Mixamo skeleton every frame (riggedRider.js, rotation only, the model's own
// bone lengths), so a pose that holds on the toy can miss on them. For each forced EXT id on its scenarios, and for the
// main branch on the same scenarios, per rider, this measures over the frames:
//   hand   the grab hand (Mixamo LeftHand / RightHand) to the toy grip (solve.gripOf), on frames where the toy wrist holds
//          it (within HELD of the grip; the reach in and out is not a miss) (cm, max)
//   feet   Mixamo LeftFoot / RightFoot to the toy feet (the bindings) (cm, max)
//   leg    the shortest hips-to-foot (m): a skin collapse below 0.30
// Pass: hand within the main branch's number on the same rider + 3 cm, feet + 2 cm, and no frame with hips-to-foot under
// 0.30 m where the main branch has none.
//
//   node tools/variants/rigged-check.mjs [--batch b1a] [--ids x.a,x.b] [--scenarios spin540,plainMethod] [--riders kai,mia]
//
// Run it on a throwaway local merge onto PR 244 (10.1 check 5); on a branch without src/render/riggedRider.js it prints
// "skipped: no rigged riders on this branch". Scenarios per id: the sub's own `check: [...]` list (PLAN_REV batch tests'
// scenarios), else --scenarios, else DEFAULT below. With no EXT ids (B0) it measures the main branch only.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..', '..');
const arg = (n, d) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d);
if (!fs.existsSync(path.join(root, 'src', 'render', 'riggedRider.js'))) { console.log('skipped: no rigged riders on this branch'); process.exit(0); }

const THREE = await import('three');
const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
const { attachRigged } = await import(pathToFileURL(path.join(root, 'src/render/riggedRider.js')).href);
const { RIDER_BONES, BIND } = await import(pathToFileURL(path.join(root, 'src/render/riderModel.js')).href);
const { TOY_REST, TOY_PARENT } = await import(pathToFileURL(path.join(root, 'src/vendor/apex/rig.js')).href);
const { VEHICLE_RIGS } = await import(pathToFileURL(path.join(root, 'src/vendor/apex/vehicleRigs.js')).href);
const { POSEANIM } = await import(pathToFileURL(path.join(root, 'src/config.js')).href);
const { runScenario } = await import(pathToFileURL(path.join(root, 'tests/jank.mjs')).href);
const { createPoseAnim } = await import(pathToFileURL(path.join(root, 'src/render/poseAnim/index.js')).href);
const { createVariantPicker } = await import(pathToFileURL(path.join(root, 'src/render/poseAnim/variants.js')).href);
const { EXT_MOVES } = await import(pathToFileURL(path.join(root, 'src/render/poseAnim/ext/registry.js')).href);
const { gripOf } = await import(pathToFileURL(path.join(root, 'src/render/poseAnim/solve.js')).href);
const { GRABS } = await import(pathToFileURL(path.join(root, 'src/render/poseAnim/poses.js')).href);
POSEANIM.ON = true;
// the batches' own scenarios (tests/animPort<B>.scenarios.mjs assign into SCENARIOS): every batch's, or --batch's
for (const f of fs.readdirSync(path.join(root, 'tests')).filter((n) => /^animPort.+\.scenarios\.mjs$/.test(n))) {
  if (!arg('batch', null) || f.toLowerCase() === `animport${arg('batch').toLowerCase()}.scenarios.mjs`) await import(pathToFileURL(path.join(root, 'tests', f)).href);
}

export const DEFAULT = ['spin540', 'plainMethod', 'tapGrabIndy', 'flowLandClean', 'carveWeave', 'railCarve'];
const batch = arg('batch', null);
const riderDir = path.join(root, 'public', 'assets', 'riders');
const riders = (arg('riders', null) || fs.readdirSync(riderDir).filter((f) => f.endsWith('_rigged.glb')).map((f) => f.replace('_rigged.glb', '')).join(',')).split(',').filter(Boolean);
const subs = Object.values(EXT_MOVES).filter((M) => !batch || M.batch === batch).flatMap((M) => M.subs);
const wantIds = arg('ids', null) ? arg('ids').split(',') : subs.map((v) => v.id);
const scArg = arg('scenarios', null) ? arg('scenarios').split(',') : null;
const scOf = (id) => (id === 'main' ? null : (subs.find((v) => v.id === id)?.check) || scArg || DEFAULT);

/** a GLB with its images and textures dropped (node has no image decoder) */
function strip(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset); const jl = dv.getUint32(12, true);
  const js = JSON.parse(new TextDecoder().decode(buf.subarray(20, 20 + jl)));
  delete js.images; delete js.textures; delete js.samplers;
  for (const m of js.materials || []) { if (m.pbrMetallicRoughness) { delete m.pbrMetallicRoughness.baseColorTexture; delete m.pbrMetallicRoughness.metallicRoughnessTexture; } delete m.normalTexture; delete m.emissiveTexture; delete m.occlusionTexture; }
  let s = JSON.stringify(js); while (s.length % 4) s += ' ';
  const jb = new TextEncoder().encode(s), rest = buf.subarray(20 + jl);
  const out = new Uint8Array(20 + jb.length + rest.length); const o = new DataView(out.buffer);
  out.set(buf.subarray(0, 12)); o.setUint32(8, out.length, true); o.setUint32(12, jb.length, true); o.setUint32(16, 0x4E4F534A, true);
  out.set(jb, 20); out.set(rest, 20 + jb.length); return out.buffer;
}
/** the toy skeleton as riderView.js builds it (its buildSkeleton, without the meshes) */
function toySkeleton() {
  const bones = RIDER_BONES.map((name) => { const b = new THREE.Bone(); b.name = name; return b; });
  const by = Object.fromEntries(bones.map((b) => [b.name, b])), tops = [];
  for (const b of bones) {
    const rest = TOY_REST[b.name];
    if (rest) { b.position.fromArray(rest); const parent = TOY_PARENT[b.name]; if (parent) by[parent].add(b); else tops.push(b); }
    else { const v = VEHICLE_RIGS.board.bones.find((x) => x.name === b.name); b.position.fromArray(v.rest); if (v.parent) by[v.parent].add(b); else tops.push(b); }
  }
  return { bones, by, tops };
}
async function rider(id) {
  const g = await new GLTFLoader().parseAsync(strip(fs.readFileSync(path.join(riderDir, `${id}_rigged.glb`))), '');
  const body = new THREE.Group(), T = toySkeleton();
  for (const t of T.tops) body.add(t);
  const R = attachRigged(g, body);
  const mx = {}; R.mesh.skeleton.bones.forEach((b) => { mx[b.name.replace(/^mixamorig:?/, '')] = b; });
  return { id, body, T, R, mx };
}
const HELD = 0.05; // m: a frame counts for the hand when the toy wrist is this close to its grip
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), gp = [0, 0, 0];
/** one id (or 'main') through one scenario on one rider: { hand, feet, leg, collapse } */
function measure(rd, id, sc) {
  const anim = createPoseAnim({ variants: createVariantPicker({ seed: 1, force: id === 'main' ? 'main' : id }) });
  const m = { hand: 0, feet: 0, leg: 9, collapse: 0, frames: 0 };
  runScenario(sc, { anim, onFrame: (pose) => {
    const { bones, by } = rd.T, q = pose.q, t = pose.t, lt = pose.L.tindex;
    for (let i = 0; i < bones.length; i++) bones[i].quaternion.set(q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]);
    bones[pose.L.index.root].position.set(t[lt.root * 3], t[lt.root * 3 + 1], t[lt.root * 3 + 2]);
    bones[pose.L.index.board].position.set(t[lt.board * 3], t[lt.board * 3 + 1], t[lt.board * 3 + 2]);
    rd.body.updateMatrixWorld(true);
    rd.R.retarget(by);
    rd.body.updateMatrixWorld(true);
    m.frames++;
    for (const [s, f] of [['Left', 'footL'], ['Right', 'footR']]) {
      rd.mx[`${s}Foot`].getWorldPosition(v1); by[f].getWorldPosition(v2);
      m.feet = Math.max(m.feet, v1.distanceTo(v2) * 100);
      rd.mx.Hips.getWorldPosition(v2); const l = v1.distanceTo(v2); m.leg = Math.min(m.leg, l); if (l < 0.3) m.collapse++;
    }
    const g = anim.info.grab;
    if (g && GRABS[g]) {
      const G = GRABS[g]; gripOf(pose, G, gp);
      by[G.hand === 'L' ? 'handL' : 'handR'].getWorldPosition(v2);
      if (Math.hypot(v2.x - gp[0], v2.y - gp[1], v2.z - gp[2]) < HELD) { // (the toy hand on the board: not the reach in or out)
        rd.mx[G.hand === 'L' ? 'LeftHand' : 'RightHand'].getWorldPosition(v1);
        m.hand = Math.max(m.hand, Math.hypot(v1.x - gp[0], v1.y - gp[1], v1.z - gp[2]) * 100);
      }
    }
  } });
  return m;
}

const rows = [];
let fails = 0;
const allSc = [...new Set([...(scArg || DEFAULT), ...wantIds.flatMap((id) => scOf(id))])];
for (const rid of riders) {
  const rd = await rider(rid);
  const main = {};
  for (const sc of allSc) main[sc] = measure(rd, 'main', sc);
  for (const sc of allSc) { const m = main[sc]; rows.push({ rider: rid, id: 'main', sc, ...m, ok: true }); console.log(`${rid.padEnd(6)} main ${sc.padEnd(16)} hand ${m.hand.toFixed(1)} cm, feet ${m.feet.toFixed(1)} cm, hips-to-foot min ${m.leg.toFixed(3)} m${m.collapse ? `, ${m.collapse} frames under 0.30` : ''}`); }
  for (const id of wantIds) for (const sc of scOf(id)) {
    const m = measure(rd, id, sc), b = main[sc];
    const ok = m.hand <= b.hand + 3 && m.feet <= b.feet + 2 && !(m.collapse > 0 && b.collapse === 0);
    if (!ok) fails++;
    rows.push({ rider: rid, id, sc, ...m, ok });
    console.log(`${ok ? '  ' : 'FAIL'} ${rid.padEnd(6)} ${id} ${sc}: hand ${m.hand.toFixed(1)} (main ${b.hand.toFixed(1)}) cm, feet ${m.feet.toFixed(1)} (main ${b.feet.toFixed(1)}) cm, legs min ${m.leg.toFixed(3)} m${m.collapse ? ` (${m.collapse} frames under 0.30; main ${b.collapse})` : ''}`);
  }
}
fs.mkdirSync(path.join(root, 'shots'), { recursive: true });
fs.writeFileSync(path.join(root, 'shots', `rigged-check-${batch || 'all'}.json`), JSON.stringify(rows, null, 1));
console.log(`\nrigged check ${batch || 'all'}: ${riders.length} riders, ${wantIds.length} EXT ids${wantIds.length ? '' : ' (main only)'}, ${fails ? `${fails} FAIL` : 'pass'}`);
process.exitCode = fails ? 1 : 0;
