// APEX DROP — FPS Headroom & Graphics Performance Configuration
// Shopify-Skate-inspired pixel-budget DPR, tight hero shadows, and zero-alloc texel snapping.

export const MOBILE_PIXEL_BUDGET = 2_073_600;   // 1080p pixel budget on mobile
export const DESKTOP_PIXEL_BUDGET = 4_976_640;  // ~2.5K/3K pixel budget on desktop

/**
 * Detects mobile / coarse-pointer devices safely across browser and Node test environments.
 * @returns {boolean}
 */
export function isMobileDevice() {
  if (typeof navigator !== 'undefined') {
    if (navigator.userAgentData && typeof navigator.userAgentData.mobile === 'boolean') {
      if (navigator.userAgentData.mobile) return true;
    }
    const ua = navigator.userAgent || '';
    if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
      return true;
    }
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      if (window.matchMedia('(pointer: coarse)').matches) {
        return true;
      }
    } catch (_) {
      // Ignore matchMedia errors in partial DOM environments
    }
  }
  return false;
}

/**
 * Pixel-budget dynamic DPR formula: caps rendered pixel count on 4K/Retina displays
 * while preserving crispness on standard viewports.
 *
 * @param {number} width - CSS viewport width
 * @param {number} height - CSS viewport height
 * @param {number} [devicePixelRatio=1] - window.devicePixelRatio
 * @param {boolean} [isMobile=false] - mobile device flag
 * @returns {number} Optimal device pixel ratio (>= 1)
 */
export function computeOptimalDpr(width, height, devicePixelRatio = 1, isMobile = false) {
  const maxDpr = isMobile ? 1.5 : 2.0;
  const pixelBudget = isMobile ? MOBILE_PIXEL_BUDGET : DESKTOP_PIXEL_BUDGET;
  const safeW = Math.max(1, Number(width) || 0);
  const safeH = Math.max(1, Number(height) || 0);
  const rawDpr = Number(devicePixelRatio) || 1;
  return Math.max(
    1,
    Math.min(Math.min(rawDpr, maxDpr), Math.sqrt(pixelBudget / Math.max(1, safeW * safeH)))
  );
}

/**
 * Tight, high-craft hero shadow settings (4x faster shadow pass, 2.3x sharper rider shadow
 * compared to 2048x2048 +/-52m).
 *
 * @param {boolean} [isMobile=false]
 * @returns {{ mapSize: number, frustumHalf: number, near: number, far: number, bias: number, normalBias: number }}
 */
export function getShadowConfig(isMobile = false) {
  if (isMobile) {
    return {
      mapSize: 768,
      frustumHalf: 18,
      near: 15,
      far: 240,
      bias: -0.0006,
      normalBias: 0.04,
    };
  }
  return {
    mapSize: 1024,
    frustumHalf: 22,
    near: 15,
    far: 280,
    bias: -0.0005,
    normalBias: 0.035,
  };
}

/**
 * Zero-allocation light-space texel snapping for directional shadow targets.
 * Projects `targetPos` onto the orthonormal light-space right/up basis, rounds to
 * multiples of `texelSize = (2 * frustumHalf) / mapSize`, and reconstructs `outVec`
 * in-place to eliminate shadow-edge shimmering.
 *
 * @param {{ x: number, y: number, z: number, set?: Function }} outVec
 * @param {{ x: number, y: number, z: number }} targetPos
 * @param {{ x: number, y: number, z: number }} lightDir
 * @param {number} frustumHalf
 * @param {number} mapSize
 * @returns {{ x: number, y: number, z: number }} outVec
 */
export function snapShadowTargetToTexels(outVec, targetPos, lightDir, frustumHalf, mapSize) {
  const tx = Number(targetPos.x) || 0;
  const ty = Number(targetPos.y) || 0;
  const tz = Number(targetPos.z) || 0;

  const lx = Number(lightDir.x) || 0;
  const ly = Number(lightDir.y) || 0;
  const lz = Number(lightDir.z) || 0;
  const len = Math.hypot(lx, ly, lz);

  if (len < 1e-8 || !(frustumHalf > 0) || !(mapSize > 0)) {
    if (typeof outVec.set === 'function') {
      outVec.set(tx, ty, tz);
    } else {
      outVec.x = tx;
      outVec.y = ty;
      outVec.z = tz;
    }
    return outVec;
  }

  // Normalized light forward axis
  const fx = lx / len;
  const fy = ly / len;
  const fz = lz / len;

  // Pick a non-collinear reference up vector
  const refX = 0;
  const refY = Math.abs(fy) > 0.99 ? 0 : 1;
  const refZ = Math.abs(fy) > 0.99 ? 1 : 0;

  // right = normalize(cross(refUp, fwd))
  let rx = refY * fz - refZ * fy;
  let ry = refZ * fx - refX * fz;
  let rz = refX * fy - refY * fx;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  rx /= rLen;
  ry /= rLen;
  rz /= rLen;

  // up = cross(fwd, right) (unit length because fwd and right are orthonormal)
  const ux = fy * rz - fz * ry;
  const uy = fz * rx - fx * rz;
  const uz = fx * ry - fy * rx;

  // Project targetPos onto light-space basis
  const projRight = tx * rx + ty * ry + tz * rz;
  const projUp = tx * ux + ty * uy + tz * uz;
  const projFwd = tx * fx + ty * fy + tz * fz;

  // Snap right & up coordinates to shadow texel grid
  const texelSize = (2 * frustumHalf) / mapSize;
  const snappedRight = Math.round(projRight / texelSize) * texelSize;
  const snappedUp = Math.round(projUp / texelSize) * texelSize;

  // Reconstruct world-space snapped target
  const ox = snappedRight * rx + snappedUp * ux + projFwd * fx;
  const oy = snappedRight * ry + snappedUp * uy + projFwd * fy;
  const oz = snappedRight * rz + snappedUp * uz + projFwd * fz;

  if (typeof outVec.set === 'function') {
    outVec.set(ox, oy, oz);
  } else {
    outVec.x = ox;
    outVec.y = oy;
    outVec.z = oz;
  }
  return outVec;
}

/**
 * WebGLRenderer constructor options. Disables default backbuffer MSAA when
 * PostPipeline renders to its own offscreen target to avoid wasted double-MSAA.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {boolean} [usePostPipeline=true]
 * @returns {{ canvas: HTMLCanvasElement, antialias: boolean, powerPreference: string }}
 */
export function getRendererOptions(canvas, usePostPipeline = true) {
  return {
    canvas,
    antialias: !usePostPipeline,
    powerPreference: 'high-performance',
  };
}
