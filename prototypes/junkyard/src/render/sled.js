// The snowmobile (backcountry flow S3): one merged mesh (body, hood, windscreen, track, two skis, seat, driver: 144 triangles, one draw call) and the rope as one cylinder (one draw call),
// drawn from `r.sled` between the call and the end of the outro. Flat vertex colours (no textures). Map frame: x, z flipped to three's -z; the model's nose is its -Z.
import * as THREE from 'three';
import { SLED } from '../config.js';

const BOX = (w, h, d, x, y, z, c, out) => {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed();
  const n = g.attributes.position.count, col = new Float32Array(n * 3), cc = new THREE.Color(c);
  for (let i = 0; i < n; i++) { col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  out.push(g);
};
function merge(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return m;
}
/** The model's geometry (exported for the triangle budget test): about 1.0 m wide, 2.6 m long, nose at -Z. */
export function sledGeometry() {
  const l = [];
  BOX(0.9, 0.5, 1.6, 0, 0.55, -0.3, '#C62828', l);   // body
  BOX(0.8, 0.35, 0.8, 0, 0.5, -1.25, '#E53935', l);  // hood
  BOX(0.7, 0.35, 0.08, 0, 0.95, -0.85, '#9BD8FF', l); // windscreen
  BOX(0.5, 0.28, 1.5, 0, 0.2, 0.55, '#1B1F3B', l);   // track
  BOX(0.12, 0.08, 1.1, -0.42, 0.14, -1.35, '#DDE3F0', l); // skis
  BOX(0.12, 0.08, 1.1, 0.42, 0.14, -1.35, '#DDE3F0', l);
  BOX(0.55, 0.14, 0.9, 0, 0.88, 0.25, '#1B1F3B', l); // seat
  BOX(0.45, 0.6, 0.3, 0, 1.3, 0.2, '#FFC21A', l);    // driver: torso
  BOX(0.26, 0.26, 0.26, 0, 1.78, 0.15, '#7FD8FF', l); // helmet
  BOX(0.2, 0.2, 0.7, 0, 0.55, 1.1, '#9a9a9a', l);    // rack
  return merge(l);
}

export function createSledView(scene) {
  const geo = sledGeometry();
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'sled'; mesh.visible = false; mesh.frustumCulled = false;
  const ropeGeo = new THREE.CylinderGeometry(0.02, 0.02, 1, 4, 1, true).translate(0, 0.5, 0);
  const rope = new THREE.Mesh(ropeGeo, new THREE.MeshBasicMaterial({ color: '#1B1F3B', fog: true }));
  rope.visible = false; rope.frustumCulled = false;
  scene.add(mesh, rope);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
  return {
    mesh, rope,
    /** Every frame: `r` the rider (r.sled), `view` the drawn rider ({ x, y, z, yaw }). */
    update(r, view) {
      const s = r.sled, on = !!s && s.state !== 'idle';
      mesh.visible = on;
      rope.visible = on && (s.state === 'grab' || s.state === 'tow');
      if (!on) return;
      mesh.position.set(s.x, s.y, -s.z);
      mesh.rotation.set(0, -s.heading, 0);
      const fade = s.state === 'outro' ? Math.min(1, s.t / SLED.OUTRO_TIME) : 0;
      mesh.scale.setScalar(1 - 0.0 * fade);
      if (rope.visible) {
        const hx = Math.sin(s.heading), hz = Math.cos(s.heading);
        a.set(s.x - hx * 1.2, s.y + 0.9, -(s.z - hz * 1.2)); // the sled's tow bar
        b.set(view.x + Math.sin(view.yaw) * 0.35, view.y + 1.15, -(view.z + Math.cos(view.yaw) * 0.35)); // the rider's hands
        d.subVectors(a, b); const len = d.length(); // (no allocation per frame)
        rope.position.copy(b); rope.scale.set(1, len, 1); rope.quaternion.copy(q.setFromUnitVectors(up, d.normalize()));
      }
    },
  };
}
