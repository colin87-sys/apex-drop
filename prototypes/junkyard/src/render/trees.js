// Stylised frosted trees as two instanced meshes: birches (thin dark trunk with 5 to 7 squashed white-lilac
// puffs) and snowy firs (four stacked cones with white caps). Positions come from layout.TREES.
import * as THREE from 'three';
import { PropBuilder, lin } from './props/builder.js';
import { createJunkMaterial } from './junk.js';
import { TREES } from '../park/layout.js';
import { snowAt } from '../park/terrain.js';
import { PALETTE } from '../config.js';

function birchGeometry() {
  const pb = new PropBuilder();
  const trunk = lin(PALETTE.birchTrunk);
  pb.rod(new THREE.Vector3(0, -0.5, 0), new THREE.Vector3(0.1, 7.2, 0.05), 0.13, { colour: trunk, cap: 0 }, 6, 0.04);
  pb.rod(new THREE.Vector3(0.05, 3.4, 0), new THREE.Vector3(1.3, 5.2, 0.3), 0.05, { colour: trunk, cap: 0 }, 5, 0.02);
  pb.rod(new THREE.Vector3(0.05, 4.2, 0), new THREE.Vector3(-1.1, 5.8, -0.4), 0.05, { colour: trunk, cap: 0 }, 5, 0.02);
  const puffs = [[0.1, 7.3, 0, 1.25], [1.2, 5.6, 0.3, 1.0], [-1.0, 6.1, -0.4, 1.05], [0.5, 4.6, -0.8, 0.85], [-0.4, 4.9, 0.8, 0.85], [0.2, 6.2, 0.9, 0.9], [-0.2, 8.2, -0.1, 0.8]];
  puffs.forEach(([x, y, z, r], i) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.scale(1.25, 0.78, 1.25);
    g.translate(x, y, z);
    pb.add(g, { colour: lin(i % 2 ? '#EFEEF8' : '#F8F8FD'), cap: 1, flat: true });
  });
  return pb.build().geo;
}

function firGeometry() {
  const pb = new PropBuilder();
  pb.rod(new THREE.Vector3(0, -0.5, 0), new THREE.Vector3(0, 2.0, 0), 0.22, { colour: lin(PALETTE.birchTrunk), cap: 0 }, 6, 0.18);
  const tiers = [[1.4, 2.1, 3.0], [3.2, 1.7, 2.7], [4.8, 1.3, 2.4], [6.3, 0.85, 2.1]];
  tiers.forEach(([y, r, h], i) => {
    const g = new THREE.ConeGeometry(r, h, 9, 1);
    g.translate(0, y + h / 2, 0);
    g.rotateY(i * 0.7);
    pb.add(g, { colour: lin(PALETTE.firGreen), cap: 1, flat: true });
  });
  return pb.build().geo;
}

export function buildTrees() {
  const birches = TREES.filter((t) => t.kind === 'birch'), firs = TREES.filter((t) => t.kind === 'fir');
  const out = [];
  const make = (geo, list, mat, name) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    const q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    list.forEach((t, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot);
      s.setScalar(t.scale);
      p.set(t.px, snowAt(t.px, t.pz) - 0.2, -t.pz);
      m.setMatrixAt(i, new THREE.Matrix4().compose(p, q, s));
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    m.name = name;
    out.push(m);
  };
  // birch puffs are all frost: every face takes the snow palette (the trunk has no cap and stays dark)
  make(birchGeometry(), birches, createJunkMaterial({ capThreshold: -2, name: 'Birch' }), 'birches');
  make(firGeometry(), firs, createJunkMaterial({ capThreshold: 0.42, name: 'Fir' }), 'firs');
  return out;
}
