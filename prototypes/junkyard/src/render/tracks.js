// The ground map (junkyard-proto/v2-look/FABLE-RIDER-AND-TRAIL-LOOK-PLAN.md, sections 3.2 to 3.8; stage L1). It
// replaces the Scrap-Garden-only track map: a square window of PAINT.SIZE texels at PAINT.CELL m that follows the
// rider over the whole mountain, in two render targets (ping-pong). Channels: R the board's groove, G the paint field
// (1 on a stamp's centre line falling to 0 at its edge), B the colour slot ((slot + 0.5) / 4). Everything blends with
// MAX in one draw per frame, so where two paints overlap the higher (hotter) slot wins. The snow shader thresholds G
// into flat colour with an ink edge (snow.js, SHARED.uGround and uGroundRect).
// A (PEAK PARK AAA deep snow, PLAN.md 2.8): the powder trench's depth, 0..1 of tables/deep.js maxSink (0.42 m), from the TRENCH and CRATER stamps
// (paintRules.js); written 0 everywhere else, carried unworn by the copy, cleared with the map. The stamps write 0 to R, G and B, so with MAX blending
// those channels are byte-identical to a map without the trench. The snow shader (WP2, peak/snowMaterial.js) reads A as the trench.
//
// When the rider is PAINT.RECENTRE m from the window's centre the window moves: one full-quad copy into the other
// target, shifted by whole texels, wearing G by PAINT.WEAR (old paint shrinks from its edges and is gone after about
// five moves). A spot sessioned for PAINT.WEAR_IDLE_S without a move gets one copy in place for the wear only.
//
// Map axes: u runs down the hill (pz from the origin), v across it (px), as the old track map. Stamps are quads in
// (pz, px) drawn with an orthographic camera over the window. The rules that make stamps are render/paintRules.js.
import * as THREE from 'three';
import { SHARED } from './shaderLib.js';
import { PAINT } from '../config.js';
import { STAMP } from './paintRules.js';

const REC = 9; // floats per stamp record: kind, z0, x0, z1, x1, hw, a, b, slot

/** The window's maths (pure, tested in tests/groundMap.test.mjs). */
export function groundWindow(size = PAINT.SIZE, cell = PAINT.CELL) {
  const span = size * cell;
  const w = {
    size, cell, span, oz: 0, ox: 0,
    /** Centre the window on (px, pz), snapped to whole texels; returns the shift in texels [du, dv]. */
    centre(px, pz) {
      const oz = Math.round((pz - span / 2) / cell) * cell, ox = Math.round((px - span / 2) / cell) * cell;
      const du = Math.round((oz - w.oz) / cell), dv = Math.round((ox - w.ox) / cell);
      w.oz = oz; w.ox = ox;
      return [du, dv];
    },
    /** uv of a park point (the snow shader's mapping). */
    uv(px, pz) { return [(pz - w.oz) / span, (px - w.ox) / span]; },
    /** The texel of a park point. */
    texel(px, pz) { return [Math.floor((pz - w.oz) / cell), Math.floor((px - w.ox) / cell)]; },
    /** Distance of a park point from the window's centre (m, the larger axis). */
    off(px, pz) { return Math.max(Math.abs(pz - w.oz - span / 2), Math.abs(px - w.ox - span / 2)); },
  };
  return w;
}

/** One window copy applied to a G value (the wear): after enough copies it is 0. */
export const wearG = (g, wear = PAINT.WEAR) => Math.max(0, g - wear);

export function createTracks(renderer, { low = false } = {}) {
  const size = low ? PAINT.SIZE_LOW : PAINT.SIZE, cell = low ? PAINT.CELL_LOW : PAINT.CELL;
  const win = groundWindow(size, cell);
  const mkTarget = (name) => {
    const t = new THREE.WebGLRenderTarget(size, size, {
      depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.UnsignedByteType,
    });
    t.texture.name = name;
    return t;
  };
  let cur = mkTarget('GroundMapA'), next = mkTarget('GroundMapB');
  const cam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
  const setCam = () => { cam.left = win.oz; cam.right = win.oz + win.span; cam.top = win.ox + win.span; cam.bottom = win.ox; cam.updateProjectionMatrix(); };

  // ---- the stamps: one pre-allocated mesh, one draw per pass ----
  const N = PAINT.MAX_STAMPS;
  const pos = new Float32Array(N * 6 * 3), val = new Float32Array(N * 6 * 4);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aVal', new THREE.BufferAttribute(val, 4).setUsage(THREE.DynamicDrawUsage));
  const stampMat = new THREE.ShaderMaterial({
    name: 'GroundStamp',
    depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */ `
      attribute vec4 aVal; // x depth or peak, y across (-1..1), z the slot's B (0 a groove, -1 a trench or crater), w along (-1..1 a dot, 3 a segment)
      varying vec4 vVal;
      void main() { vVal = aVal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec4 vVal;
      void main() {
        if (vVal.z < -0.5) {
          // the trench (A): a smooth U across a segment, a smooth bowl in a crater
          float r = vVal.w > 2.0 ? abs(vVal.y) : length(vVal.yw);
          float a = vVal.x * (1.0 - smoothstep(0.15, 1.0, r));
          if (a <= 0.0) discard;
          gl_FragColor = vec4(0.0, 0.0, 0.0, a);
          return;
        }
        if (vVal.z <= 0.0) {
          float edge = 1.0 - smoothstep(0.55, 1.0, abs(vVal.y));
          gl_FragColor = vec4(vVal.x * edge, 0.0, 0.0, 0.0);
          return;
        }
        float f = vVal.x * (vVal.w > 2.0 ? 1.0 - abs(vVal.y) : 1.0 - length(vVal.yw));
        // under 0.15 nothing is written, so a hotter slot's colour bleeds at most a few cm past its ink edge
        if (f < 0.15) discard;
        gl_FragColor = vec4(0.0, f, vVal.z, 0.0);
      }`,
  });
  const stampMesh = new THREE.Mesh(geo, stampMat);
  stampMesh.frustumCulled = false;
  const stampScene = new THREE.Scene();
  stampScene.add(stampMesh);

  // ---- the copy: the old target into the other, shifted by whole texels, G worn ----
  const copyMat = new THREE.ShaderMaterial({
    name: 'GroundCopy',
    depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    uniforms: { uSrc: { value: null }, uShift: { value: new THREE.Vector2() }, uWear: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSrc;
      uniform vec2 uShift;
      uniform float uWear;
      varying vec2 vUv;
      void main() {
        vec2 s = vUv + uShift;
        if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) { gl_FragColor = vec4(0.0); return; }
        vec4 c = texture2D(uSrc, s); // whole-texel shift: the linear filter lands on texel centres
        c.g = max(0.0, c.g - uWear);
        if (c.g <= 0.0) c.b = 0.0;
        gl_FragColor = c;
      }`,
  });
  const copyScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copyMat);
  quad.frustumCulled = false;
  copyScene.add(quad);
  const copyCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);

  const clearTarget = (t) => {
    const prev = renderer.getRenderTarget();
    const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
    renderer.setRenderTarget(t);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, false, false);
    renderer.setRenderTarget(prev);
    renderer.setClearColor(cc, ca);
  };
  const publish = () => {
    SHARED.uGround.value = cur.texture;
    SHARED.uGroundRect.value.set(win.oz, win.ox, 1 / win.span, PAINT.EDGE_FADE / win.span);
  };
  clearTarget(cur); clearTarget(next);
  win.centre(0, 0); setCam(); publish();
  SHARED.uGroundOn.value = 1;

  /** One vertex of a stamp quad (w 1: a dot's along coordinate, else 3: a segment). */
  function put(i, z, x, across, along, peak, B, w) {
    const p = i * 3, q = i * 4;
    pos[p] = z; pos[p + 1] = x; pos[p + 2] = 0;
    val[q] = peak; val[q + 1] = across; val[q + 2] = B; val[q + 3] = w ? along : 3;
  }

  // ---- the queue: a fixed ring of records ----
  const ring = new Float32Array(N * REC);
  let head = 0, count = 0;
  let stamped = 0, passes = 0, lastMove = 0, clock = 0, haveRider = false, riderX = 0, riderZ = 0;
  let moveWanted = false, clearWanted = false;

  function copy(du, dv, wear) {
    copyMat.uniforms.uSrc.value = cur.texture;
    copyMat.uniforms.uShift.value.set(du / size, dv / size);
    copyMat.uniforms.uWear.value = wear;
    const prevT = renderer.getRenderTarget();
    renderer.setRenderTarget(next);
    renderer.render(copyScene, copyCam);
    renderer.setRenderTarget(prevT);
    const t = cur; cur = next; next = t;
    passes++;
  }
  /** Move the window onto the rider (or clear it after a jump); runs before a frame's stamps. */
  function move() {
    if (clearWanted) {
      clearTarget(cur); win.centre(riderX, riderZ);
    } else {
      const [du, dv] = win.centre(riderX, riderZ);
      copy(du, dv, low ? 0 : PAINT.WEAR);
    }
    setCam(); publish();
    moveWanted = false; clearWanted = false; lastMove = clock;
  }

  const tracks = {
    get target() { return cur; },
    win,
    get stamped() { return stamped; },
    get passes() { return passes; },
    get queued() { return count; },
    low, size,
    skipOdd: false, // governor level 2 and up: stamp every second frame
    /** Compile both programs ahead of the first stamp (perf plan stage 3.1: no link in the middle of a ride). */
    warm() {
      const prevT = renderer.getRenderTarget();
      renderer.setRenderTarget(next);
      const a = renderer.compileAsync(stampScene, cam);
      const b = renderer.compileAsync(copyScene, copyCam);
      renderer.setRenderTarget(prevT);
      return Promise.all([a, b]);
    },
    /** The rider's position each fixed step (the window follows it). */
    rider(px, pz, dt = 0) {
      clock += dt;
      if (haveRider && Math.hypot(px - riderX, pz - riderZ) > PAINT.JUMP_CLEAR) { clearWanted = true; moveWanted = true; count = 0; }
      if (!haveRider) { haveRider = true; clearWanted = true; moveWanted = true; }
      riderX = px; riderZ = pz;
      const off = win.off(px, pz);
      if (off > PAINT.RECENTRE) moveWanted = true;
      else if (!low && clock - lastMove > PAINT.WEAR_IDLE_S) moveWanted = true; // the idle wear
      // a fast-forward: flush and move before a stamp could fall outside the window
      if (off > PAINT.FORCE_FLUSH) tracks.flush();
    },
    /** The paint rules' sink: one stamp record. */
    push(kind, z0, x0, z1, x1, hw, a, b, slot) {
      if (count >= N) tracks.flush(); // a long fast-forward
      const o = ((head + count) % N) * REC;
      ring[o] = kind; ring[o + 1] = z0; ring[o + 2] = x0; ring[o + 3] = z1; ring[o + 4] = x1; ring[o + 5] = hw; ring[o + 6] = a; ring[o + 7] = b; ring[o + 8] = slot;
      count++;
    },
    /** Move the window if due, then stamp what was fed since the last frame: at most one pass for the stamps. */
    flush(frameNo = 0) {
      if (moveWanted) move();
      if (!count) return 0;
      if (tracks.skipOdd && frameNo % 2 === 1) return 0;
      let n = 0;
      while (count && n < N) {
        const o = head * REC;
        head = (head + 1) % N; count--;
        const kind = ring[o], z0 = ring[o + 1], x0 = ring[o + 2], z1 = ring[o + 3], x1 = ring[o + 4], hw = ring[o + 5], a = ring[o + 6], b = ring[o + 7];
        const dent = kind === STAMP.TRENCH || kind === STAMP.CRATER;
        const B = dent ? -1 : kind === STAMP.GROOVE ? 0 : (ring[o + 8] + 0.5) / 4;
        let Az, Ax, Bz, Bx, Cz, Cx, Dz, Dx;
        if (kind === STAMP.DOT || kind === STAMP.CRATER) {
          Az = z0 - hw; Ax = x0 - hw; Bz = z0 - hw; Bx = x0 + hw; Cz = z0 + hw; Cx = x0 + hw; Dz = z0 + hw; Dx = x0 - hw;
        } else {
          const dz = z1 - z0, dx = x1 - x0, L = Math.hypot(dz, dx) || 1;
          // the perpendicular in (pz, px) to the travel's right; ends extended so consecutive segments overlap
          const nz = -dx / L, nx = dz / L, e = kind === STAMP.GROOVE ? 0.03 : hw * 0.5;
          const ez = dz / L * e, ex = dx / L * e, h1 = hw * (kind === STAMP.SEG ? b : 1);
          Az = z0 - ez - nz * hw; Ax = x0 - ex - nx * hw; Bz = z0 - ez + nz * hw; Bx = x0 - ex + nx * hw;
          Cz = z1 + ez + nz * h1; Cx = x1 + ex + nx * h1; Dz = z1 + ez - nz * h1; Dx = x1 + ex - nx * h1;
        }
        // two triangles A B C, A C D; across: A, D -1 and B, C +1; along (dots): A, B -1 and C, D +1
        const v = n * 6, aL = a, aR = kind === STAMP.GROOVE ? b : a, w = kind === STAMP.DOT || kind === STAMP.CRATER ? 1 : 0;
        put(v, Az, Ax, -1, -1, aL, B, w); put(v + 1, Bz, Bx, 1, -1, aR, B, w); put(v + 2, Cz, Cx, 1, 1, aR, B, w);
        put(v + 3, Az, Ax, -1, -1, aL, B, w); put(v + 4, Cz, Cx, 1, 1, aR, B, w); put(v + 5, Dz, Dx, -1, 1, aL, B, w);
        n++;
      }
      geo.setDrawRange(0, n * 6);
      // upload only the stamps drawn
      const ap = geo.attributes.position, av = geo.attributes.aVal;
      ap.clearUpdateRanges(); ap.addUpdateRange(0, n * 18); ap.needsUpdate = true;
      av.clearUpdateRanges(); av.addUpdateRange(0, n * 24); av.needsUpdate = true;
      const prevT = renderer.getRenderTarget();
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(cur);
      renderer.render(stampScene, cam);
      renderer.setRenderTarget(prevT);
      renderer.autoClear = auto;
      stamped += n; passes++;
      return n + (count ? tracks.flush(0) : 0);
    },
    /** How many texels of the map hold a groove (R) and paint (G over the body threshold) (tools). */
    coverage() {
      const buf = new Uint8Array(size * size * 4);
      renderer.readRenderTargetPixels(cur, 0, 0, size, size, buf);
      let n = 0, paint = 0;
      for (let i = 0; i < buf.length; i += 4) { if (buf[i] > 20) n++; if (buf[i + 1] > 77) paint++; }
      return { texels: n, paint };
    },
    /** The whole map's RGBA bytes, row by row (tools: the ground-map identity check of PEAK PARK's trench). */
    pixels(buf = new Uint8Array(size * size * 4)) {
      renderer.readRenderTargetPixels(cur, 0, 0, size, size, buf);
      return buf;
    },
    /** Groove depth (0..1) at park points, read back from the GPU (tests and tools); 0 outside the window. channel 3: the trench (A). */
    sample(points, channel = 0) {
      const out = [];
      const buf = new Uint8Array(4);
      for (const [px, pz] of points) {
        const [x, y] = win.texel(px, pz);
        let best = 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          if (x + ox < 0 || y + oy < 0 || x + ox >= size || y + oy >= size) continue;
          renderer.readRenderTargetPixels(cur, x + ox, y + oy, 1, 1, buf);
          best = Math.max(best, buf[channel] / 255);
        }
        out.push(best);
      }
      return out;
    },
  };
  return tracks;
}
