import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DESKTOP_PIXEL_BUDGET,
  MOBILE_PIXEL_BUDGET,
  computeOptimalDpr,
  getRendererOptions,
  getShadowConfig,
  isMobileDevice,
  snapShadowTargetToTexels,
} from '../src/render/perfConfig.js';

test('isMobileDevice is safe in Node test environments', () => {
  const result = isMobileDevice();
  assert.equal(typeof result, 'boolean');
  assert.equal(result, false);
});

test('computeOptimalDpr clamps 4K and Retina desktop viewports to the desktop pixel budget', () => {
  // 4K CSS viewport at DPR 2: budget sqrt(4_976_640 / (3840*2160)) < 1 -> clamped to 1
  const dpr4k = computeOptimalDpr(3840, 2160, 2, false);
  assert.equal(dpr4k, 1);

  // 1920x1080 Retina (DPR 2): clamped to sqrt(4_976_640 / 2_073_600) ~= 1.5492
  const dprRetina1080 = computeOptimalDpr(1920, 1080, 2, false);
  assert.ok(dprRetina1080 > 1.5 && dprRetina1080 < 1.6, `Expected ~1.549, got ${dprRetina1080}`);
  const renderedPixels = 1920 * 1080 * dprRetina1080 * dprRetina1080;
  assert.ok(
    renderedPixels <= DESKTOP_PIXEL_BUDGET + 1,
    `Rendered pixels ${renderedPixels} should stay within desktop budget ${DESKTOP_PIXEL_BUDGET}`
  );

  // 1440p Retina (DPR 2): clamped within budget
  const dpr1440 = computeOptimalDpr(2560, 1440, 2, false);
  assert.ok(dpr1440 > 1 && dpr1440 < 1.2, `Expected ~1.162, got ${dpr1440}`);
  assert.ok(2560 * 1440 * dpr1440 * dpr1440 <= DESKTOP_PIXEL_BUDGET + 1);
});

test('computeOptimalDpr enforces mobile 1.5 DPR cap and 1080p pixel budget', () => {
  // Typical phone viewport with DPR 3 -> capped at 1.5
  const phoneDpr = computeOptimalDpr(390, 844, 3, true);
  assert.equal(phoneDpr, 1.5);

  // Large tablet viewport on mobile at DPR 2 -> clamped by mobile pixel budget
  const tabletDpr = computeOptimalDpr(1280, 960, 2, true);
  assert.ok(tabletDpr > 1.2 && tabletDpr < 1.35, `Expected ~1.299, got ${tabletDpr}`);
  assert.ok(
    1280 * 960 * tabletDpr * tabletDpr <= MOBILE_PIXEL_BUDGET + 1,
    `Tablet rendered pixels should stay within mobile budget ${MOBILE_PIXEL_BUDGET}`
  );
});

test('computeOptimalDpr leaves standard 1080p desktop untouched and handles tiny/invalid viewports', () => {
  // Standard 1080p @ 1x DPR stays 1
  assert.equal(computeOptimalDpr(1920, 1080, 1, false), 1);

  // 720p @ 2x DPR fits easily inside desktop budget -> keeps crisp 2.0
  assert.equal(computeOptimalDpr(1280, 720, 2, false), 2);

  // Tiny and degenerate viewports never produce NaN, Infinity, or < 1
  for (const [w, h, dpr, mobile] of [
    [0, 0, 2, false],
    [1, 1, 2, false],
    [-100, -50, 3, true],
    [10, 10, 0, false],
    [10, 10, undefined, false],
  ]) {
    const out = computeOptimalDpr(w, h, dpr, mobile);
    assert.ok(Number.isFinite(out), `DPR should be finite for (${w}, ${h}, ${dpr})`);
    assert.ok(out >= 1, `DPR should be >= 1, got ${out}`);
    assert.ok(out <= (mobile ? 1.5 : 2.0), `DPR should not exceed maxDpr, got ${out}`);
  }
});

test('snapShadowTargetToTexels eliminates sub-texel jitter and advances cleanly on multi-texel steps', () => {
  const frustumHalf = 22;
  const mapSize = 1024;
  const texelSize = (2 * frustumHalf) / mapSize; // 44 / 1024 ~= 0.04296875m

  // Light pointing along +Z so light-space right/up align cleanly with world X/Y
  const lightDir = { x: 0, y: 0, z: 1 };
  const snappedA = { x: 0, y: 0, z: 0 };
  const snappedB = { x: 0, y: 0, z: 0 };

  // Start exactly on a texel center (10 * texelSize, -4 * texelSize)
  const basePos = { x: 10 * texelSize, y: -4 * texelSize, z: 5.25 };
  const retRef = snapShadowTargetToTexels(snappedA, basePos, lightDir, frustumHalf, mapSize);
  assert.equal(retRef, snappedA, 'Should mutate and return outVec without allocating');

  // Sub-texel jitter (< 0.5 * texelSize) must produce the exact same snapped target
  const jitteredPos = {
    x: basePos.x + 0.35 * texelSize,
    y: basePos.y - 0.4 * texelSize,
    z: basePos.z,
  };
  snapShadowTargetToTexels(snappedB, jitteredPos, lightDir, frustumHalf, mapSize);
  assert.ok(Math.abs(snappedA.x - snappedB.x) < 1e-12);
  assert.ok(Math.abs(snappedA.y - snappedB.y) < 1e-12);
  assert.ok(Math.abs(snappedA.z - snappedB.z) < 1e-12);

  // Multi-texel movement (e.g. +7 texels in X, -3 texels in Y) advances by exact texel multiples
  const movedPos = {
    x: basePos.x + 7 * texelSize,
    y: basePos.y - 3 * texelSize,
    z: basePos.z,
  };
  const snappedC = { x: 0, y: 0, z: 0 };
  snapShadowTargetToTexels(snappedC, movedPos, lightDir, frustumHalf, mapSize);
  assert.ok(Math.abs(snappedC.x - (snappedA.x + 7 * texelSize)) < 1e-10);
  assert.ok(Math.abs(snappedC.y - (snappedA.y - 3 * texelSize)) < 1e-10);
});

test('snapShadowTargetToTexels handles oblique, vertical, and degenerate lights with zero NaN', () => {
  const out = {
    x: 0,
    y: 0,
    z: 0,
    set(x, y, z) {
      this.x = x;
      this.y = y;
      this.z = z;
    },
  };

  const cases = [
    // Real apex-drop sun direction (unnormalized)
    { target: { x: 12.34, y: -56.78, z: 910.11 }, light: { x: 80, y: 120, z: -140 } },
    // Straight vertical light (collinear with world up)
    { target: { x: 3.1, y: 2.2, z: -4.7 }, light: { x: 0, y: 1, z: 0 } },
    { target: { x: 3.1, y: 2.2, z: -4.7 }, light: { x: 0, y: -1, z: 0 } },
    // Degenerate zero-length light
    { target: { x: 1.5, y: 2.5, z: 3.5 }, light: { x: 0, y: 0, z: 0 } },
  ];

  for (const c of cases) {
    snapShadowTargetToTexels(out, c.target, c.light, 22, 1024);
    assert.ok(Number.isFinite(out.x) && Number.isFinite(out.y) && Number.isFinite(out.z));
  }

  // Verify oblique sun sub-texel invariance along the light-space plane
  const sunDir = { x: 80, y: 120, z: -140 };
  const s1 = { x: 0, y: 0, z: 0 };
  const s2 = { x: 0, y: 0, z: 0 };
  const origin = { x: 0, y: 0, z: 0 };
  const tinyShift = { x: 0.001, y: 0.001, z: 0.001 };
  snapShadowTargetToTexels(s1, origin, sunDir, 22, 1024);
  snapShadowTargetToTexels(s2, tinyShift, sunDir, 22, 1024);
  // Distance between s1 and s2 should be only along the light forward axis (<= |tinyShift|)
  const dist = Math.hypot(s2.x - s1.x, s2.y - s1.y, s2.z - s1.z);
  assert.ok(dist < 0.005, `Tiny sub-texel shift should not jump shadow target, got dist=${dist}`);
});

test('getShadowConfig returns tight hero shadow configs for desktop and mobile', () => {
  const desktop = getShadowConfig(false);
  assert.deepEqual(desktop, {
    mapSize: 1024,
    frustumHalf: 22,
    near: 15,
    far: 280,
    bias: -0.0005,
    normalBias: 0.035,
  });

  const mobile = getShadowConfig(true);
  assert.deepEqual(mobile, {
    mapSize: 768,
    frustumHalf: 18,
    near: 15,
    far: 240,
    bias: -0.0006,
    normalBias: 0.04,
  });
});

test('getRendererOptions disables default MSAA when PostPipeline is active', () => {
  const fakeCanvas = { tagName: 'CANVAS' };

  const withPost = getRendererOptions(fakeCanvas, true);
  assert.equal(withPost.canvas, fakeCanvas);
  assert.equal(withPost.antialias, false);
  assert.equal(withPost.powerPreference, 'high-performance');

  // Default argument should also assume PostPipeline is enabled
  const defaultOpts = getRendererOptions(fakeCanvas);
  assert.equal(defaultOpts.antialias, false);

  // Direct rendering without PostPipeline should enable backbuffer antialias
  const withoutPost = getRendererOptions(fakeCanvas, false);
  assert.equal(withoutPost.antialias, true);
  assert.equal(withoutPost.powerPreference, 'high-performance');
});
