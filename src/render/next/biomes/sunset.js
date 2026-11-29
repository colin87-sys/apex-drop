// APEX DROP next — sunset biome kit (see PLAN.md section 7). WS0 stub: draws nothing.
import * as THREE from 'three';

export function createKit(ctx) {
  const root = new THREE.Group();
  root.name = 'kit:sunset';
  root.userData.budget = 'scenery';
  ctx.scene.add(root);
  return {
    id: 'sunset',
    root,
    setTerrain() {},
    update() {},
    frame() {},
    dispose() {
      ctx.scene.remove(root);
    },
  };
}
