// The rider select's turntable (src/ui/riderSelect.js): one rider's static preview model on a disc, slowly turning,
// drawn by the game's own renderer in place of the world while the select is open (main.js asks scene.userData.overlay),
// so there is no second WebGL context and no world frame under an opaque screen.
//
// The preview GLBs are the Tripo HD meshes (about 30k triangles, meshopt) with their texture cut to 1024 (5.3 MB on the
// GPU with mips, not 85 MB at 4K). They are loaded on demand (the shown rider, then its two neighbours), kept while the
// select is open and all disposed when it closes. They are about 1 m tall facing +X: each is turned to face the camera,
// scaled to 1.8 m and grounded. Shading: the texture unlit (its paint is already cel shaded) and an ink hull.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { INK } from './skins.js';
import { glbLoad } from './glbFetch.js';

export const PREVIEW = { HEIGHT: 1.8, SPIN: 0.4 /* rad/s */, OUTLINE: 0.008, FRONT: -0.35 /* rad: the angle a rider shows first */ /* m */, SWAP_S: 0.28 };

function inkHull(geometry) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uInk: { value: new THREE.Color(INK) }, uW: { value: PREVIEW.OUTLINE } },
    vertexShader: /* glsl */ `uniform float uW; void main() {
      vec3 n = normalize(normal);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vec3 wn = normalize(mat3(modelMatrix) * n);
      gl_Position = projectionMatrix * viewMatrix * vec4(wp.xyz + wn * uW, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uInk;
    void main() {
      gl_FragColor = vec4(uInk, 1.0);
      #include <colorspace_fragment>
    }`,
  });
  return new THREE.Mesh(geometry, m);
}

export function createRiderPreview() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const cache = new Map(); // url -> Promise<Group>
  const stage = new THREE.Group();
  scene.add(stage);
  // the disc under the feet: ink base, a ring in the rider's accent
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.08, 48), new THREE.MeshBasicMaterial({ color: INK }));
  disc.position.y = -0.04;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  ring.position.y = 0.002;
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.34, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.position.y = 0.004;
  scene.add(disc, ring, shadow);
  const holder = new THREE.Group();
  stage.add(holder);
  let current = null, currentUrl = null, angle = -0.5, swapT = 1, spinV = 0, dragging = false, wanted = null;
  let w = 1, h = 1, landscape = false;

  function load(url) {
    if (!cache.has(url)) {
      cache.set(url, glbLoad(loader, url).then((gltf) => {
        const g = new THREE.Group();
        const model = gltf.scene;
        model.rotation.y = -Math.PI / 2; // +X forward -> facing the camera (+Z)
        g.add(model);
        model.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
        const k = PREVIEW.HEIGHT / Math.max(1e-3, size.y);
        model.scale.setScalar(k);
        model.updateMatrixWorld(true);
        box.setFromObject(model);
        const c = box.getCenter(new THREE.Vector3());
        model.position.set(-c.x, -box.min.y, -c.z);
        const hulls = [];
        model.traverse((o) => {
          if (!o.isMesh) return;
          const map = o.material.map;
          if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; }
          o.material = new THREE.MeshBasicMaterial({ map: map || null, color: map ? '#ffffff' : '#cccccc' });
          if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
          hulls.push(o);
        });
        for (const o of hulls) { const hl = inkHull(o.geometry); o.add(hl); }
        return g;
      }));
    }
    return cache.get(url);
  }

  const P = {
    scene, camera,
    /** Show a rider { preview, accent }; the model swaps in with a small hop once it has loaded. */
    show(rider, neighbours = []) {
      wanted = rider.preview;
      ring.material.color.set(rider.accent);
      load(rider.preview).then((g) => {
        if (wanted !== rider.preview) return;
        if (current) holder.remove(current);
        current = g; currentUrl = rider.preview; holder.add(g); swapT = 0; angle = PREVIEW.FRONT;
        P.loading = false;
      }, (e) => { console.warn('rider preview', e); P.loading = false; P.failed = rider.preview; });
      P.loading = currentUrl !== rider.preview;
      for (const n of neighbours) load(n.preview).catch(() => {});
    },
    loading: false, failed: null,
    /** Drag spin (px moved since the last call). */
    drag(dx) { angle += dx * 0.012; spinV = dx * 0.6; },
    setDragging(on) { dragging = on; },
    resize(width, height) {
      w = Math.max(1, width); h = Math.max(1, height); landscape = w > h * 1.05;
      camera.aspect = w / h;
      // portrait: the rider in the upper middle, above the card; landscape: the left half, beside the card
      camera.fov = landscape ? 26 : 30;
      camera.position.set(0, landscape ? 1.25 : 0.55, landscape ? 6.2 : 7.4);
      camera.lookAt(0, landscape ? 0.95 : 0.15, 0);
      if (landscape) camera.setViewOffset(w, h, w * 0.2, 0, w, h); else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    },
    update(dt) {
      if (!dragging) { spinV *= Math.pow(0.04, dt); angle += (PREVIEW.SPIN + spinV) * dt; }
      holder.rotation.y = angle;
      swapT = Math.min(1, swapT + dt / PREVIEW.SWAP_S);
      const hop = Math.sin(swapT * Math.PI) * 0.12;
      holder.position.y = hop;
      const s = 0.9 + 0.1 * THREE.MathUtils.smoothstep(swapT, 0, 1);
      holder.scale.setScalar(s);
    },
    render(renderer, background) {
      const prev = renderer.getClearColor(new THREE.Color()), pa = renderer.getClearAlpha();
      scene.background = background;
      renderer.render(scene, camera);
      renderer.setClearColor(prev, pa);
    },
    /** Free every loaded model (geometry, textures, materials). */
    dispose() {
      for (const p of cache.values()) p.then((g) => g.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      }), () => {});
      cache.clear();
      if (current) holder.remove(current);
      current = null; currentUrl = null;
    },
    stats() { return { loaded: cache.size }; },
  };
  return P;
}
