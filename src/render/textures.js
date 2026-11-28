// APEX DROP — Procedural Canvas Textures (Zero External Asset Dependencies)

import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Crisp alpine snow / dirt universal detail texture (multiplied with biome vertex colors) */
export function createTerrainTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');

  // Neutral bright base so biome vertex colors shine accurately
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle longitudinal groomed corduroy / speed-flow grain
  for (let x = 0; x < 512; x += 16) {
    ctx.fillStyle = x % 32 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(180,195,215,0.12)';
    ctx.fillRect(x, 0, 7, 512);
  }

  // Organic powder drifts & dirt speckles
  for (let i = 0; i < 2400; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    const w = 2 + (i % 5);
    const h = 4 + (i % 14);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.34)' : 'rgba(130,145,165,0.11)';
    ctx.fillRect(x, y, w, h);
  }

  // Crisp subtle lane guide markings along outer edges
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(0, 0, 12, 512);
  ctx.fillRect(500, 0, 12, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 18);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Glowing directional chevron runway texture for Kickers, Smash Lanes, and Launchers */
export function createChevronTexture(primaryHex, bgHex = '#101828') {
  const c = makeCanvas(256, 512);
  const ctx = c.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 512);

  // Bright side rails
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 18, 512);
  ctx.fillRect(238, 0, 18, 512);

  // Bold SSX-style forward chevrons pointing uphill-to-downhill (-Z)
  ctx.strokeStyle = primaryHex;
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 40; y < 520; y += 92) {
    ctx.beginPath();
    ctx.moveTo(48, y + 48);
    ctx.lineTo(128, y);
    ctx.lineTo(208, y + 48);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(64, y + 48);
    ctx.lineTo(128, y + 10);
    ctx.lineTo(192, y + 48);
    ctx.stroke();
    ctx.strokeStyle = primaryHex;
    ctx.lineWidth = 22;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Bold high-contrast overhead Festival Arch Banner readable from 120m away! */
export function createBannerTexture(title, subtitle, accentHex) {
  const c = makeCanvas(512, 160);
  const ctx = c.getContext('2d');

  // Deep slate sports placard with vivid top/bottom accent stripes
  ctx.fillStyle = '#0e1726';
  ctx.fillRect(0, 0, 512, 160);

  // Diagonal racing stripes on left & right wings
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillRect(0, 144, 512, 16);

  ctx.save();
  ctx.fillStyle = accentHex;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(14 + i * 24, 160);
    ctx.lineTo(32 + i * 24, 0);
    ctx.lineTo(44 + i * 24, 0);
    ctx.lineTo(26 + i * 24, 160);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(498 - i * 24, 160);
    ctx.lineTo(480 - i * 24, 0);
    ctx.lineTo(468 - i * 24, 0);
    ctx.lineTo(486 - i * 24, 160);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Crisp big uppercase label
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px "Archivo Black", "Arial Black", sans-serif';
  ctx.fillText(title, 256, 68);

  ctx.fillStyle = accentHex;
  ctx.font = '800 24px "Chakra Petch", sans-serif';
  ctx.fillText(subtitle, 256, 118);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Wooden festival smash crate texture (or glowing repair crate!) */
export function createCrateTexture(isRepair = false) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');

  ctx.fillStyle = isRepair ? '#10b981' : '#d97724';
  ctx.fillRect(0, 0, 256, 256);

  // Inner wood slats
  ctx.fillStyle = isRepair ? '#065f46' : '#8a3d10';
  ctx.fillRect(24, 24, 208, 208);

  // Diagonal cross brace
  ctx.strokeStyle = isRepair ? '#34d399' : '#f59e0b';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(28, 28);
  ctx.lineTo(228, 228);
  ctx.moveTo(228, 28);
  ctx.lineTo(28, 228);
  ctx.stroke();

  // Outer frame
  ctx.strokeStyle = isRepair ? '#a7f3d0' : '#ffdf6b';
  ctx.lineWidth = 18;
  ctx.strokeRect(10, 10, 236, 236);

  if (isRepair) {
    // Crisp white shield-plus emblem
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(110, 74, 36, 108);
    ctx.fillRect(74, 110, 108, 36);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft radial glow sprite for sun halo, particles, and blob shadow */
export function createRadialGlowTexture(innerRgba, outerRgba = 'rgba(255,255,255,0)') {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.45, innerRgba);
  g.addColorStop(1, outerRgba);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
