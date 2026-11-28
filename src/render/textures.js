// APEX DROP — Procedural PBR Canvas Textures (Zero External Asset Dependencies)

import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Deterministic fast PRNG for crisp reproducible procedural detail */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Crisp alpine snow corduroy / powder / dirt universal diffuse texture (multiplied with biome vertex colors) */
export function createTerrainTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  const rand = mulberry32(4091);

  // Neutral bright base so biome vertex colors (alpine snow, red-rock dirt, glacier ice) shine accurately
  ctx.fillStyle = '#f3f5f8';
  ctx.fillRect(0, 0, 512, 512);

  // Groomed snow-cat corduroy longitudinal ribs with sunlit crest & cool trough shading
  for (let x = 0; x < 512; x += 8) {
    const grad = ctx.createLinearGradient(x, 0, x + 8, 0);
    grad.addColorStop(0.0, 'rgba(170, 188, 210, 0.16)');
    grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.34)');
    grad.addColorStop(0.7, 'rgba(235, 242, 250, 0.08)');
    grad.addColorStop(1.0, 'rgba(155, 175, 200, 0.18)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 8, 512);
  }

  // Subtle wind-swept sastrugi & longitudinal carve streaks
  for (let i = 0; i < 65; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const len = 45 + rand() * 110;
    const w = 1.5 + rand() * 3.5;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(150,168,192,0.12)';
    ctx.fillRect(x, y, w, len);
  }

  // Organic powder drifts, mineral grit & micro-crystal snow sparkles
  for (let i = 0; i < 3600; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = rand();
    if (r > 0.86) {
      // Crisp sunlit snow crystal glint
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillRect(x, y, 2, 2);
    } else if (r > 0.45) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.fillRect(x, y, 2 + (i % 4), 4 + (i % 10));
    } else {
      ctx.fillStyle = 'rgba(135, 150, 172, 0.11)';
      ctx.fillRect(x, y, 2 + (i % 4), 3 + (i % 9));
    }
  }

  // Subtle groomed piste edge markings
  ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.fillRect(0, 0, 10, 512);
  ctx.fillRect(502, 0, 10, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 18);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Procedural PBR bump/height map for terrain corduroy ridges, carve tracks & snow/dirt micro-grain */
export function createTerrainBumpTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  const rand = mulberry32(8123);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);

  // Groomed corduroy parallel height waves
  for (let x = 0; x < 512; x += 8) {
    const grad = ctx.createLinearGradient(x, 0, x + 8, 0);
    grad.addColorStop(0.0, '#4a4a4a');
    grad.addColorStop(0.45, '#d6d6d6');
    grad.addColorStop(0.85, '#686868');
    grad.addColorStop(1.0, '#4a4a4a');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 8, 512);
  }

  // Wind-rippled transverse snow drifts / dirt erosion ripples
  for (let i = 0; i < 90; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 18 + rand() * 44;
    const h = 4 + rand() * 10;
    const v = rand() > 0.5 ? 'rgba(225,225,225,0.22)' : 'rgba(55,55,55,0.22)';
    ctx.fillStyle = v;
    ctx.fillRect(x, y, w, h);
  }

  // Fine granular crystalline / dirt height noise
  for (let i = 0; i < 4800; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.28)' : 'rgba(25,25,25,0.26)';
    ctx.fillRect(x, y, 2, 2 + (i % 4));
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 18);
  tex.anisotropy = 8;
  return tex;
}

/** Procedural PBR roughness map for sunlit snow micro-sparkles & packed-track sheen */
export function createTerrainRoughnessTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rand = mulberry32(9973);

  // Base matte snow/dirt roughness (~0.72)
  ctx.fillStyle = '#b8b8b8';
  ctx.fillRect(0, 0, 256, 256);

  // Slightly smoother glazed corduroy crests
  for (let x = 0; x < 256; x += 8) {
    ctx.fillStyle = 'rgba(130,130,130,0.45)';
    ctx.fillRect(x + 2, 0, 3, 256);
  }

  // Tiny low-roughness ice-crystal glints that sparkle in directional sunlight
  for (let i = 0; i < 950; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.35 ? '#353535' : '#e0e0e0';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 18);
  return tex;
}

/** Shredders-style corrugated steel shipping container texture with vibrant street-art graffiti */
export function createContainerTexture(variant = 0) {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  const rand = mulberry32(1337 + variant * 211);

  const palettes = [
    { base: '#a93c1e', dark: '#6b2210', light: '#d6603b', g1: '#00f0ff', g2: '#ff2e93', g3: '#ffe12b', tag: 'APEX' },
    { base: '#1d456b', dark: '#0f2740', light: '#356da1', g1: '#ff6d24', g2: '#ffe12b', g3: '#10ff96', tag: 'SHRED' },
    { base: '#344c3d', dark: '#1c2c22', light: '#53755f', g1: '#ff3b8d', g2: '#00e5ff', g3: '#ffffff', tag: 'DROP' },
  ];
  const pal = palettes[Math.abs(variant) % palettes.length];

  // Base painted steel
  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, 512, 256);

  // Deep vertical corrugated steel ribs (classic ISO container profile)
  const ribW = 16;
  for (let x = 24; x < 488; x += ribW) {
    const grad = ctx.createLinearGradient(x, 0, x + ribW, 0);
    grad.addColorStop(0.0, pal.dark);
    grad.addColorStop(0.22, pal.light);
    grad.addColorStop(0.55, pal.base);
    grad.addColorStop(0.85, pal.dark);
    grad.addColorStop(1.0, pal.base);
    ctx.fillStyle = grad;
    ctx.fillRect(x, 18, ribW, 220);
  }

  // Top & bottom heavy structural steel header/sill beams
  ctx.fillStyle = pal.dark;
  ctx.fillRect(0, 0, 512, 22);
  ctx.fillRect(0, 234, 512, 22);
  ctx.fillStyle = pal.light;
  ctx.fillRect(0, 20, 512, 4);
  ctx.fillRect(0, 232, 512, 3);

  // Corner posts & ISO corner castings with bolt holes
  ctx.fillStyle = pal.dark;
  ctx.fillRect(0, 0, 24, 256);
  ctx.fillRect(488, 0, 24, 256);
  ctx.fillStyle = '#1b2028';
  for (const cx of [12, 500]) {
    for (const cy of [12, 244]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Industrial stenciled ISO shipping codes (like Shredders containers!)
  ctx.fillStyle = 'rgba(245, 240, 228, 0.78)';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('APXU 240891 [2]', 36, 46);
  ctx.font = '10px monospace';
  ctx.fillText('MAX. GROSS  30,480 KG', 36, 62);
  ctx.fillText('TARE WGT     2,210 KG', 36, 75);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(424, 34, 48, 14);
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('22G1', 435, 45);

  // Vibrant street-art graffiti piece painted across the corrugated ribs!
  ctx.save();
  ctx.globalAlpha = 0.88;
  // Spray splatter backdrop
  const sprayG = ctx.createRadialGradient(270, 142, 12, 270, 142, 145);
  sprayG.addColorStop(0, pal.g2);
  sprayG.addColorStop(0.55, 'rgba(0,0,0,0.35)');
  sprayG.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sprayG;
  ctx.fillRect(110, 55, 320, 165);

  // Bold angled graffiti throw-up lettering with thick dark outline + neon fill + highlight
  ctx.translate(272, 148);
  ctx.rotate(-0.07);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 76px "Archivo Black", "Arial Black", sans-serif';

  ctx.lineWidth = 14;
  ctx.strokeStyle = '#0d1117';
  ctx.strokeText(pal.tag, 4, 4);

  ctx.lineWidth = 8;
  ctx.strokeStyle = pal.g3;
  ctx.strokeText(pal.tag, 0, 0);

  const fillGrad = ctx.createLinearGradient(0, -40, 0, 36);
  fillGrad.addColorStop(0, pal.g1);
  fillGrad.addColorStop(1, pal.g2);
  ctx.fillStyle = fillGrad;
  ctx.fillText(pal.tag, 0, 0);

  // Wildstyle underline slash & star flare
  ctx.strokeStyle = pal.g3;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-125, 40);
  ctx.quadraticCurveTo(0, 26, 130, 44);
  ctx.stroke();
  ctx.restore();

  // Re-overlay subtle corrugation shadow lines so graffiti conforms to the steel ribs!
  for (let x = 24; x < 488; x += ribW) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.fillRect(x, 22, 3, 212);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(x + 4, 22, 3, 212);
  }

  // Subtle weathering, snow frost & paint chips along bottom sill
  for (let i = 0; i < 420; i++) {
    const x = rand() * 512;
    const y = rand() * 256;
    ctx.fillStyle = y > 200
      ? 'rgba(235, 245, 255, 0.22)'
      : (rand() > 0.5 ? 'rgba(20, 14, 10, 0.18)' : 'rgba(255, 255, 255, 0.1)');
    ctx.fillRect(x, y, 2 + rand() * 6, 1 + rand() * 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Matching corrugated steel bump map for shipping containers */
export function createContainerBumpTexture() {
  const c = makeCanvas(256, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 128);

  const ribW = 8;
  for (let x = 12; x < 244; x += ribW) {
    const g = ctx.createLinearGradient(x, 0, x + ribW, 0);
    g.addColorStop(0.0, '#202020');
    g.addColorStop(0.3, '#efefef');
    g.addColorStop(0.65, '#dcdcdc');
    g.addColorStop(1.0, '#202020');
    ctx.fillStyle = g;
    ctx.fillRect(x, 10, ribW, 108);
  }
  ctx.fillStyle = '#f0f0f0';
  ctx.fillRect(0, 0, 256, 10);
  ctx.fillRect(0, 118, 256, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

/** Weathered alpine timber plank texture for kicker trusses, grandstands & park craft */
export function createWoodTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rand = mulberry32(5519);

  ctx.fillStyle = '#7e4e2a';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal weathered planks
  const plankH = 32;
  for (let y = 0; y < 256; y += plankH) {
    const shade = Math.floor((rand() - 0.5) * 26);
    ctx.fillStyle = `rgb(${128 + shade}, ${79 + Math.floor(shade * 0.7)}, ${42 + Math.floor(shade * 0.5)})`;
    ctx.fillRect(0, y, 256, plankH - 2);

    // Fine wood grain fibers
    for (let g = 0; g < 18; g++) {
      const gy = y + rand() * (plankH - 3);
      ctx.fillStyle = rand() > 0.5 ? 'rgba(42, 22, 8, 0.22)' : 'rgba(210, 155, 96, 0.16)';
      ctx.fillRect(0, gy, 256, 1 + rand() * 1.5);
    }

    // Dark plank seam
    ctx.fillStyle = '#361e0e';
    ctx.fillRect(0, y + plankH - 2, 256, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Stratified Bryce Canyon terracotta sandstone texture for towering red-rock cliff walls & mesas */
export function createSandstoneTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rand = mulberry32(7741);

  const strata = [
    '#9e3414', '#d95b26', '#f29544', '#7d240c',
    '#f7be74', '#c7481c', '#6e1f0b', '#e87930',
    '#b83d18', '#f0a659',
  ];

  let y = 0;
  let idx = 0;
  while (y < 256) {
    const bandH = 8 + Math.floor(rand() * 18);
    ctx.fillStyle = strata[idx % strata.length];
    ctx.fillRect(0, y, 256, bandH);

    // Crisp horizontal sedimentary ledge shadow & sunlit top edge
    ctx.fillStyle = 'rgba(42, 10, 4, 0.34)';
    ctx.fillRect(0, y, 256, 2);
    ctx.fillStyle = 'rgba(255, 232, 185, 0.24)';
    ctx.fillRect(0, y + 2, 256, 2);

    // Fine erosion striations inside each stratum
    for (let s = 0; s < 5; s++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 226, 175, 0.18)' : 'rgba(55, 14, 6, 0.24)';
      ctx.fillRect(0, y + rand() * bandH, 256, 2);
    }
    y += bandH;
    idx++;
  }

  // Subtle vertical canyon rain-erosion flutes
  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = 'rgba(58, 16, 6, 0.15)';
    ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 4, 24 + rand() * 54);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Glowing directional chevron runway texture for Kickers, Smash Lanes, and Launchers */
export function createChevronTexture(primaryHex, bgHex = '#101828') {
  const c = makeCanvas(256, 512);
  const ctx = c.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle carbon-grip runway texture
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 0; y < 512; y += 8) {
    ctx.fillRect(20, y, 216, 2);
  }

  // Bright side rails with inner hazard ticks
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 18, 512);
  ctx.fillRect(238, 0, 18, 512);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(14, 0, 4, 512);
  ctx.fillRect(238, 0, 4, 512);

  // Bold SSX-style forward chevrons pointing uphill-to-downhill (-Z)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 40; y < 520; y += 92) {
    ctx.strokeStyle = primaryHex;
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(46, y + 48);
    ctx.lineTo(128, y);
    ctx.lineTo(210, y + 48);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(62, y + 48);
    ctx.lineTo(128, y + 10);
    ctx.lineTo(194, y + 48);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Sharp brushed-metal overhead Festival Gantry Banner readable from 130m away! */
export function createBannerTexture(title, subtitle, accentHex) {
  const c = makeCanvas(512, 160);
  const ctx = c.getContext('2d');

  // Dark gunmetal brushed-aluminum plate gradient
  const bg = ctx.createLinearGradient(0, 0, 0, 160);
  bg.addColorStop(0.0, '#192436');
  bg.addColorStop(0.45, '#0c1320');
  bg.addColorStop(1.0, '#131d2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);

  // Fine horizontal brushed-metal grain lines
  for (let y = 0; y < 160; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, 512, 1);
  }

  // Subtle metallic specular sheen sweep across center
  const sheen = ctx.createLinearGradient(90, 0, 420, 160);
  sheen.addColorStop(0.0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 14, 512, 132);

  // Vivid top/bottom LED accent bars with white hot inner core
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 15);
  ctx.fillRect(0, 145, 512, 15);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(0, 5, 512, 3);
  ctx.fillRect(0, 150, 512, 3);

  // Diagonal brushed racing chevrons on left & right gantry wings
  ctx.save();
  ctx.fillStyle = accentHex;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(14 + i * 22, 145);
    ctx.lineTo(30 + i * 22, 15);
    ctx.lineTo(42 + i * 22, 15);
    ctx.lineTo(26 + i * 22, 145);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(498 - i * 22, 145);
    ctx.lineTo(482 - i * 22, 15);
    ctx.lineTo(470 - i * 22, 15);
    ctx.lineTo(486 - i * 22, 145);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Riveted metallic corner bolts
  ctx.fillStyle = '#94a3b8';
  for (const bx of [12, 500]) {
    for (const by of [28, 132]) {
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crisp big uppercase label with subtle dark drop-shadow
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 54px "Archivo Black", "Arial Black", sans-serif';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillText(title, 259, 71);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(title, 256, 68);

  ctx.font = '800 24px "Chakra Petch", sans-serif';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.fillText(subtitle, 258, 120);
  ctx.fillStyle = accentHex;
  ctx.fillText(subtitle, 256, 118);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Weathered timber festival smash crate texture with wood grain & stenciled stripes (or glowing repair crate!) */
export function createCrateTexture(isRepair = false) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rand = mulberry32(isRepair ? 3011 : 2049);

  // Outer timber frame base
  ctx.fillStyle = isRepair ? '#0ea574' : '#c26b25';
  ctx.fillRect(0, 0, 256, 256);

  // Recessed horizontal wood planks
  const slatBg = isRepair ? '#064e3b' : '#7a3f15';
  ctx.fillStyle = slatBg;
  ctx.fillRect(22, 22, 212, 212);

  for (let y = 22; y < 234; y += 35) {
    // Individual plank tone variation
    ctx.fillStyle = isRepair
      ? `rgba(16, 185, 129, ${0.12 + rand() * 0.14})`
      : `rgba(217, 130, 52, ${0.14 + rand() * 0.18})`;
    ctx.fillRect(22, y, 212, 33);

    // Fine wood grain lines
    for (let g = 0; g < 10; g++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(255,225,180,0.12)';
      ctx.fillRect(22, y + rand() * 32, 212, 1.5);
    }

    // Dark plank seam
    ctx.fillStyle = 'rgba(15, 8, 4, 0.65)';
    ctx.fillRect(22, y + 33, 212, 2);
  }

  // Diagonal timber cross-braces with stenciled hazard stripes
  ctx.save();
  ctx.strokeStyle = isRepair ? '#34d399' : '#f59e0b';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(26, 26);
  ctx.lineTo(230, 230);
  ctx.moveTo(230, 26);
  ctx.lineTo(26, 230);
  ctx.stroke();

  // Stenciled inner dark stripe on cross-braces
  ctx.strokeStyle = isRepair ? '#065f46' : '#291508';
  ctx.lineWidth = 6;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.moveTo(30, 30);
  ctx.lineTo(226, 226);
  ctx.moveTo(226, 30);
  ctx.lineTo(30, 226);
  ctx.stroke();
  ctx.restore();

  // Outer beveled wooden frame + dark steel corner brackets
  ctx.strokeStyle = isRepair ? '#a7f3d0' : '#f7cf62';
  ctx.lineWidth = 18;
  ctx.strokeRect(10, 10, 236, 236);
  ctx.strokeStyle = 'rgba(20, 12, 6, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, 216, 216);

  // Riveted steel corner plates
  ctx.fillStyle = '#1f2937';
  const corners = [
    [0, 0], [224, 0], [0, 224], [224, 224],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillRect(cx, cy, 32, 32);
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(cx + 16, cy + 16, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f2937';
  }

  if (isRepair) {
    // Crisp white shield-plus emblem
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(113, 77, 36, 108);
    ctx.fillRect(77, 113, 108, 36);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(110, 74, 36, 108);
    ctx.fillRect(74, 110, 108, 36);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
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

/** Optical camera lens-flare ring with subtle chromatic amber/emerald fringe (Steep-style golden sun) */
export function createLensFlareRingTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');

  // Subtle translucent inner chromatic ring
  const g = ctx.createRadialGradient(64, 64, 18, 64, 64, 60);
  g.addColorStop(0.0, 'rgba(255, 220, 150, 0.0)');
  g.addColorStop(0.55, 'rgba(255, 195, 110, 0.06)');
  g.addColorStop(0.76, 'rgba(130, 235, 180, 0.22)');
  g.addColorStop(0.86, 'rgba(255, 155, 95, 0.34)');
  g.addColorStop(0.95, 'rgba(255, 210, 140, 0.08)');
  g.addColorStop(1.0, 'rgba(255, 210, 140, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft billowing valley cloud-sea texture for low-altitude alpine mist plane */
export function createCloudSeaTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  const rand = mulberry32(6047);

  ctx.clearRect(0, 0, 512, 512);

  // Soft billowing cloud puffs arranged across the valley floor
  for (let i = 0; i < 140; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * 215;
    const x = 256 + Math.cos(ang) * dist;
    const y = 256 + Math.sin(ang) * dist;
    const r = 28 + rand() * 68;
    const g = ctx.createRadialGradient(x, y, r * 0.12, x, y, r);
    const alpha = 0.16 + rand() * 0.2;
    g.addColorStop(0.0, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.55, `rgba(240, 248, 255, ${alpha * 0.55})`);
    g.addColorStop(1.0, 'rgba(230, 242, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Smooth radial edge fade so the cloud sea merges seamlessly into horizon fog
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(256, 256, 90, 256, 256, 252);
  mask.addColorStop(0.0, 'rgba(255,255,255,0.92)');
  mask.addColorStop(0.65, 'rgba(255,255,255,0.68)');
  mask.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
