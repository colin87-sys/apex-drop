// APEX DROP next — alpine biome kit (see PLAN.md section 7). WS0 stub: draws nothing.
import * as THREE from 'three';

export function createKit(ctx) {
  const root = new THREE.Group();
  root.name = 'kit:alpine';
  root.userData.budget = 'scenery';
  ctx.scene.add(root);
  return {
    id: 'alpine',
    root,
    setTerrain() {},
    update() {},
    frame() {},
    dispose() {
      ctx.scene.remove(root);
    },
  };
}
