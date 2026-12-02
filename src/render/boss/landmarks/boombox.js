// Boss landmark: boombox (called with `this` = the BossScenery, like a method)
// BASS DROP (jump 8, lap 2; plans/boss-jumps/overhaul/three-jumps): a boombox 84 m wide stands
// past the lip, 3.5 m under ROOKIE, its speakers pumping either side of the ramp. Behind it a bank
// of level meters bounces to the beat while you climb, then answers your tier: for ROOKIE they fall
// away in a wave under you and light as you pass, for PRO the centre bars rise into a deck you
// ride (RIDE THE LEVELS!), for LEGEND they all shoot up under you. A mirror ball hangs from an arch
// across the valley 8 m over LEGEND, and LEGEND lands on the vinyl: a 30 m record on a turntable in
// the landing (ON THE DECKS!): the needle scratches, one forced spin, then the drop.
import * as THREE from 'three';
import { bossPerchDeck, bossTierPerchDeck, bossTierY } from '../../../sim/boss.js';
import { loadLandmark } from '../../bossScenery.js';
import { deckPose, framer, loadPieces, riderOn, sm, zoneMasts } from '../kit3.js';
import { yawAt } from '../rim.js';

/** The set, in metres past the lip and over the lip top (the brief's numbers). */
export const BASS = {
  box: { x0: 44, x1: 64, half: 42, under: 3.5, bay: 33, bayHalf: 13.5 },
  meters: { x0: 66, x1: 84, rows: 5, cols: 7, half: 15, peaks: [21, 27, 31, 25, 30, 23, 28], legend: 34, under: 3.5, centre: 1 },
  ball: { x: 112, y: 46.8, r: 5, archHalf: 42 },
  bpm: 128,
};

const NEON = [0xff3b8d, 0x3be0ff, 0xffd000, 0x8a5bff];

export default function boombox(g, b, L) {
  const t = this.terrain;
  const P = framer(t, b);
  const lipTop = t.groundY(b.lipS, 0) + b.lipH;
  const RK = bossTierY(b, t, 'ROOKIE');
  const B = BASS;

  // ---------- the boombox: its top 3.5 m under the ROOKIE arc over its whole depth ----------
  let top = Infinity;
  for (let x = B.box.x0; x <= B.box.x1; x += 1) top = Math.min(top, RK(x) - B.box.under);
  const xm = (B.box.x0 + B.box.x1) / 2;
  const gy = Math.min(t.groundY(b.lipS + B.box.x0, 0), t.groundY(b.lipS + B.box.x1, 0)) - 1;
  const H = top - gy;
  // the open tape bay through its middle (art/landmarks/boombox-build.py: |x| <= 13.5, foot to 33
  // of the model's 40.8): a short flight comes off the lip under the top and flies through it
  const sY = H / 40.8;
  const bayTop = gy + B.box.bay * sY;
  g.userData.boombox = { x0: B.box.x0, x1: B.box.x1, topY: top, top: top - lipTop, bayTop: bayTop - lipTop, bayHalf: B.box.bayHalf };
  const box = new THREE.Group();
  box.name = 'hero';
  box.userData.dynamic = true;
  box.userData.heroMesh = true;
  box.userData.shadow = true;
  box.position.copy(P(xm, 0, gy));
  box.rotation.y = yawAt(t, b.lipS + xm);
  // stand-in until boombox.glb loads: two cabinets and the bridge over the bay
  const stand = new THREE.Group();
  const standMat = new THREE.MeshStandardMaterial({ color: 0x22242c, roughness: 0.6 });
  const cw = 42 - B.box.bayHalf;
  for (const [w, h, x, y] of [[cw, H, -(B.box.bayHalf + cw / 2), H / 2], [cw, H, B.box.bayHalf + cw / 2, H / 2], [2 * B.box.bayHalf, H - B.box.bay * sY, 0, (H + B.box.bay * sY) / 2]]) {
    const m = new THREE.Mesh(this.box, standMat);
    m.scale.set(w, h, 20);
    m.position.set(x, y, 0);
    stand.add(m);
  }
  box.add(stand);
  g.add(box);
  const cones = [];
  let door = null;
  loadPieces('boombox', ['boombox']).then((src) => {
    if (!src || !src.boombox || !box.parent) return;
    const m = src.boombox;
    m.scale.set(1, sY, 1);
    box.remove(stand);
    box.add(m);
    m.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
      if (o.name === 'coneL' || o.name === 'coneR') cones.push({ o, z: o.position.z });
      if (o.name === 'door') door = o;
    });
  });

  // ---------- the level meters: one InstancedMesh per material of the meter bar ----------
  const M = B.meters;
  const n = M.rows * M.cols;
  const pitchU = (2 * M.half) / M.cols;
  const pitchX = (M.x1 - M.x0) / M.rows;
  const bars = [];
  for (let r = 0; r < M.rows; r++) {
    for (let c = 0; c < M.cols; c++) {
      const x = M.x0 + pitchX * (r + 0.5);
      const u = -M.half + pitchU * (c + 0.5);
      const base = t.groundY(b.lipS + x, u) - 0.5;
      bars.push({ r, c, x, u, base, top: base + 2, peak: lipTop + M.peaks[c] - (r % 2) * 1.5, centre: Math.abs(c - (M.cols - 1) / 2) <= M.centre, lit: 0 });
    }
  }
  const meterGroup = new THREE.Group();
  meterGroup.userData.dynamic = true;
  meterGroup.userData.heroMesh = true;
  g.add(meterGroup);
  let parts = [];
  const housing = new THREE.MeshStandardMaterial({ color: 0x22242c, roughness: 0.6 });
  // the lit faces glow in their column's neon (instance colours), brighter on each beat
  const face = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const makeParts = (meshes) => {
    for (const p of parts) meterGroup.remove(p.im);
    parts = meshes.map(({ geo, mat, m4, lit }) => {
      const im = new THREE.InstancedMesh(geo, lit ? face : mat, n);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false;
      if (lit) for (let i = 0; i < n; i++) im.setColorAt(i, new THREE.Color(NEON[bars[i].c % NEON.length]));
      meterGroup.add(im);
      return { im, m4, lit };
    });
  };
  // stand-in: a housing and a lit face, the GLB's meter swaps in when it loads
  {
    const hgeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const fgeo = new THREE.BoxGeometry(0.82, 0.96, 0.06).translate(0, 0.5, 0.52);
    makeParts([{ geo: hgeo, mat: housing, m4: new THREE.Matrix4() }, { geo: fgeo, mat: face, m4: new THREE.Matrix4(), lit: true }]);
  }
  loadLandmark('boombox').then((src) => {
    const node = src && src.getObjectByName('meter');
    if (!node || !g.parent) return;
    node.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(node.matrixWorld).invert();
    const meshes = [];
    node.traverse((o) => {
      if (!o.isMesh) return;
      const m4 = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      meshes.push({ geo: o.geometry, mat: o.material, m4, lit: o.material.name === 'Lit' });
    });
    if (meshes.length) makeParts(meshes);
  });

  // ---------- the mirror ball on its arch ----------
  const ballY = lipTop + B.ball.y;
  const gBall = t.groundY(b.lipS + B.ball.x, 0);
  const archH = ballY + B.ball.r + 8 - gBall + 1;
  const arch = new THREE.Group();
  arch.position.copy(P(B.ball.x, 0, gBall));
  arch.rotation.y = yawAt(t, b.lipS + B.ball.x);
  arch.userData.dynamic = true;
  g.add(arch);
  const ball = new THREE.Group();
  ball.position.copy(P(B.ball.x, 0, ballY));
  ball.userData.dynamic = true;
  g.add(ball);
  const ballStand = new THREE.Mesh(this.sphere, new THREE.MeshStandardMaterial({ color: 0xe8eef8, metalness: 0.35, roughness: 0.2, emissive: 0x9098b0, emissiveIntensity: 0.55 }));
  ballStand.scale.setScalar(B.ball.r * 2);
  ball.add(ballStand);
  g.userData.mirrorBall = { x: B.ball.x, y: ballY, r: B.ball.r };
  loadPieces('boombox', ['mirrorball', 'arch']).then((src) => {
    if (!src || !g.parent) return;
    if (src.mirrorball) {
      ball.remove(ballStand);
      // a full mirror reads black with no sky to reflect: half metal, lit from inside
      src.mirrorball.traverse((o) => {
        if (o.isMesh && o.material && o.material.name === 'Mirror') o.material = ballStand.material;
      });
      ball.add(src.mirrorball);
    }
    if (src.arch) {
      src.arch.scale.set(B.ball.archHalf / 42, archH / 70, 1);
      arch.add(src.arch);
    }
  });
  // light beams off the ball: thin additive cones that sweep
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beams = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(2.2, 70, 8, 1, true).translate(0, -35, 0), beamMat.clone());
    m.material.color.setHex(NEON[i % NEON.length]);
    ball.add(m);
    beams.push(m);
  }

  // ---------- LEGEND's vinyl: the turntable on speaker stacks, its record on the sim's deck ----------
  const d = bossPerchDeck(b, t);
  const vinyl = new THREE.Group();
  vinyl.userData.dynamic = true;
  g.add(vinyl);
  let platter = null;
  let arm = null;
  if (d) {
    const pose = deckPose(t, b, d);
    vinyl.position.copy(pose.p);
    vinyl.quaternion.copy(pose.q);
    const len = d.x1 - d.x0;
    const k = len / 30;
    vinyl.scale.setScalar(k);
    const standIn = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 0.6, 32).translate(0, -0.3, 0), new THREE.MeshStandardMaterial({ color: 0x101012 }));
    vinyl.add(standIn);
    loadPieces('boombox', ['turntable']).then((src) => {
      if (!src || !src.turntable || !vinyl.parent) return;
      vinyl.remove(standIn);
      vinyl.add(src.turntable);
      src.turntable.traverse((o) => {
        if (o.name === 'platter') platter = o;
        if (o.name === 'tonearm') arm = o;
        if (o.isMesh) o.castShadow = true;
      });
      if (arm) arm.userData.rest = arm.rotation.y;
    });
    // speaker stacks under its corners, down to the landing
    const stackMat = new THREE.MeshStandardMaterial({ color: 0x1a1a20, roughness: 0.7 });
    const coneMat = new THREE.MeshStandardMaterial({ color: 0x404048, roughness: 0.5, metalness: 0.4 });
    for (const xf of [0.12, 0.88]) {
      for (const side of [-1, 1]) {
        const x = d.x0 + len * xf;
        const uu = side * 13;
        const topY = d.y0 + (d.y1 - d.y0) * xf - 6 * k;
        const gyy = t.groundY(b.lipS + x, uu);
        const h = Math.max(1, topY - gyy);
        const p = P(x, uu, gyy + h / 2);
        this._put(g, this.box, stackMat, p, 7, h, 7);
        for (let y = gyy + 3; y < topY - 2; y += 5) this._put(g, this.cyl, coneMat, P(x, uu, y).add(new THREE.Vector3(0, 0, 3.6)), 3.6, 0.4, 3.6, Math.PI / 2);
      }
    }
    // the glowing near edge: the line to land on
    this._put(g, this.box, new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffc81a, emissiveIntensity: 1.6 }), P(d.x0 + 0.6, 0, d.y0 + 0.15), 30, 0.4, 1.2);
  }

  zoneMasts(this, g, b, 30);

  // ---------- per frame ----------
  const m4 = new THREE.Matrix4();
  const tmp = new THREE.Matrix4();
  const pq = new THREE.Quaternion();
  const one = new THREE.Vector3();
  const pp = new THREE.Vector3();
  const proDeck = bossTierPerchDeck(b, t, 'PRO');
  const beat = 60 / B.bpm;
  g.userData.anim = (u, game, dt) => {
    const clock = u.clock || 0;
    const r = riderOn(game, b, u, dt);
    const ph = (clock % beat) / beat;
    const kick = Math.exp(-ph * 5); // a hard attack each beat, then decay
    for (const c of cones) c.o.position.z = c.z + kick * 1.4;
    if (door) door.rotation.x = 0.05 * kick;
    // the meters' targets
    const flying = r.air || r.tier;
    for (let i = 0; i < n; i++) {
      const bar = bars[i];
      let target;
      if (!flying && !(game.mode === 'air' && r.x > 0)) {
        // the run-in and the ramp: bouncing to the beat, each column its own peak
        const env = Math.exp(-(((clock + bar.c * 0.07 + bar.r * 0.05) % beat) / beat) * 3);
        target = bar.base + 8 + (bar.peak - bar.base - 8) * (0.35 + 0.65 * env);
      } else if (r.tier === 'ROOKIE') {
        // fall away in a wave, 3.5 m under ROOKIE, ahead of the rider
        const due = sm(bar.x - 60, bar.x - 25, r.x);
        target = (RK(bar.x) - M.under) * due + (bar.base + 8 + (bar.peak - bar.base - 8) * 0.6) * (1 - due);
      } else if (r.tier === 'PRO') {
        target = bar.centre && proDeck ? proDeck.y0 + ((proDeck.y1 - proDeck.y0) * (bar.x - proDeck.x0)) / (proDeck.x1 - proDeck.x0) : RK(bar.x) - M.under;
      } else if (r.tier === 'LEGEND' || r.tier === 'APEX') {
        target = lipTop + M.legend;
      } else {
        // a short flight or a bail: flat to the ground (you would pass through them)
        target = bar.base + 0.3;
      }
      const rate = r.tier ? 40 : 70;
      bar.top += Math.max(-rate * dt, Math.min(rate * dt, target - bar.top));
      bar.lit += ((r.air && r.x > bar.x - 2 ? 1 : 0) - bar.lit) * Math.min(1, dt * 8);
      const h = Math.max(0.3, bar.top - bar.base);
      const yaw = yawAt(t, b.lipS + bar.x);
      pq.setFromAxisAngle(one.set(0, 1, 0), yaw);
      pp.copy(P(bar.x, bar.u, bar.base));
      m4.compose(pp, pq, one.set(pitchU * 0.8, h, pitchX * 0.78));
      for (const p of parts) {
        tmp.multiplyMatrices(m4, p.m4);
        p.im.setMatrixAt(i, tmp);
      }
    }
    for (const p of parts) p.im.instanceMatrix.needsUpdate = true;
    face.color.setScalar(0.75 + 0.5 * kick);
    // the ball turns, its beams sweep
    ball.rotation.y = clock * 0.8;
    beams.forEach((m, i) => {
      m.rotation.set(0.6 + 0.35 * Math.sin(clock * 0.9 + i), (i * Math.PI) / 3 + clock * 0.5, 0.4 * Math.cos(clock * 0.7 + i * 2));
      m.material.opacity = 0.12 + 0.16 * kick;
    });
    // the record spins; LEGEND on it: the needle drops on, the record scratches back, then plays on
    if (platter) {
      let spin = 2.4;
      if (r.tier === 'LEGEND' && r.ba && r.ba.perched) {
        const dT = r.ba.deckT || 0;
        spin = dT < 0.35 ? -6 : 2.4 + 3 * sm(0.35, 0.9, dT);
      }
      u.disc = (u.disc || 0) + spin * dt;
      platter.rotation.y = u.disc;
    }
    if (arm) {
      const onRecord = r.tier === 'LEGEND' && r.x > (d ? d.x0 - 40 : 0) ? 1 : 0;
      u.armK = (u.armK || 0) + (onRecord - (u.armK || 0)) * Math.min(1, dt * 3);
      arm.rotation.y = arm.userData.rest + 0.55 * (1 - u.armK);
    }
  };
}
