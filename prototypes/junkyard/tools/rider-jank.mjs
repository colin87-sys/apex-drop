// Frame-to-frame smoothness of the rider animation on an autopilot run: the largest bone turn each frame (60 fps).
//   node tools/rider-jank.mjs <prototype root, absolute> [line]   (e.g. "$PWD" main)
const root = process.argv[2];
const { createRider } = await import(root + '/src/sim/rider.js');
const { createAutopilot } = await import(root + '/src/sim/autopilot.js');
const { SPAWN } = await import(root + '/src/park/zones.js');
const { popZoneAt } = await import(root + '/src/sim/rider.js');
const { createRiderAnim, riderState } = await import(root + '/src/render/riderAnim.js');
globalThis.atob ??= (s) => Buffer.from(s, 'base64').toString('binary');
const line = process.argv[3] || 'main';
const r = createRider({ spawn: SPAWN });
const ap = createAutopilot({ line, railPops: true, tricks: true });
const anim = createRiderAnim();
const DT = 1 / 60; let seen = 0; let prev = null;
const bones = anim.pose.L.bones; const per = {}; const spikes = []; let n = 0, sum = 0;
for (let t = 0; t < 80; t += DT) {
  // the game steps the sim at SIM.DT; here 2 substeps of 1/120
  for (let k = 0; k < 2; k++) r.step(DT / 2, ap.input(r));
  for (; seen < r.events.length; seen++) anim.event(r.events[seen]);
  anim.update(DT, riderState(r, { zone: !!popZoneAt(r.x, r.z) }));
  const q = anim.pose.q;
  if (prev) {
    let worst = 0, wb = '';
    for (let b = 0; b < bones.length; b++) {
      if (['board','nose','tail','root'].includes(bones[b])) continue;
      const o = b * 4; const dd = Math.abs(q[o]*prev[o]+q[o+1]*prev[o+1]+q[o+2]*prev[o+2]+q[o+3]*prev[o+3]);
      const ang = 2 * Math.acos(Math.min(1, dd)) * 180 / Math.PI;
      if (ang > worst) { worst = ang; wb = bones[b]; }
    }
    sum += worst; n++;
    if (worst > 8) spikes.push(`${r.time.toFixed(2)} ${wb} ${worst.toFixed(1)} ${r.mode} ${anim.clips().join(',')}`);
  }
  prev = Float32Array.from(q);
}
console.log(`mean worst-bone turn per frame ${(sum / n).toFixed(2)} deg; frames over 8 deg: ${spikes.length} of ${n}`);
console.log(spikes.slice(0, 15).join('\n'));
