// APEX DROP next — canyon biome kit (see PLAN.md section 7). WS0 stub: draws nothing.
import * as THREE from 'three';

export function createKit(ctx) {
  const root = new THREE.Group();
  root.name = 'kit:canyon';
  root.userData.budget = 'scenery';
  ctx.scene.add(root);
  return {
    id: 'canyon',
    root,
    setTerrain() {},
    update() {},
    frame() {},
    dispose() {
      ctx.scene.remove(root);
    },
  };
}
