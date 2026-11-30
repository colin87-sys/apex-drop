// APEX DROP next — sunset stadium crowd (WS8): one instanced batch of cut-out robot cards.
//
// A 1024 x 256 greyscale atlas of 8 cheering robot silhouettes (drawn once in code at start; no
// per-frame uploads): black = the figure's dark plum body, white = its accent (rim edge, visor,
// fist highlights, the neon flag or sign it waves). The material (unlit basic, alpha test, one
// program) paints black -> uCrowdFill and white -> the instance colour, picks the variant and a
// mirror flip from a hash of the instance position, and bobs each figure in the vertex shader
// (a cheap cheer: abs(sin) hop with its own rate and phase). The post ink pass outlines the cards
// like everything else. Nothing here allocates per frame.

import * as THREE from 'three';
import { makeMaterial, chainHook } from '../../core/materials.js';

export const CROWD_VARIANTS = 8;
export const CROWD_U = {
  uCrowdTime: { value: 0 },
  uCrowdFill: { value: new THREE.Color(0x2a0f3c) },
};

function drawFigure(g, v) {
  // cell: 128 x 256, figure stands on the bottom edge. Robots: blocky head + visor, chunky torso,
  // raised arms with fists; some wave a flag or hold up a sign.
  const W = '#ffffff';
  const K = '#000000';
  const rr = (x, y, w, h, r) => {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  };
  const big = v === 3 || v === 6;
  const hw = big ? 52 : 44;
  const hh = big ? 40 : 34;
  const headY = (v % 2 ? 86 : 78) + (big ? -6 : 0);
  const cx = 64 + (v === 5 ? -6 : v === 7 ? 6 : 0);
  // arms: [shoulder dx, angle (deg from up, + = outward), length]
  const arms = [
    [
      [-1, 25, 62],
      [1, 25, 62],
    ],
    [
      [-1, 80, 40],
      [1, 8, 70],
    ],
    [
      [-1, 35, 64],
      [1, 100, 38],
    ],
    [
      [-1, 10, 66],
      [1, 10, 66],
    ],
    [
      [-1, 120, 36],
      [1, 30, 66],
    ],
    [
      [-1, 5, 72],
      [1, 70, 46],
    ],
    [
      [-1, 40, 58],
      [1, 40, 58],
    ],
    [
      [-1, 20, 70],
      [1, 115, 36],
    ],
  ][v];
  const torsoY = headY + hh + 4;
  const fists = [];
  // body path (white first, grown: becomes the accent rim; then the black fill inset)
  const shape = (grow) => {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const [sd, ang, len] of arms) {
      const sx = cx + sd * 24;
      const sy = torsoY + 10;
      const a = (ang * Math.PI) / 180;
      const ex = sx + sd * Math.sin(a) * len;
      const ey = sy - Math.cos(a) * len;
      g.lineWidth = 15 + grow * 2;
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(ex, ey);
      g.stroke();
      g.beginPath();
      g.arc(ex, ey, 11 + grow, 0, Math.PI * 2);
      g.fill();
      if (!grow) fists.push([ex, ey, sd]);
    }
    rr(cx - hw / 2 - grow, headY - grow, hw + grow * 2, hh + grow * 2, 10 + grow);
    g.fill();
    rr(cx - 29 - grow, torsoY - grow, 58 + grow * 2, 120 + grow * 2, 12 + grow);
    g.fill();
    // neck + antenna
    g.fillRect(cx - 9 - grow, headY + hh - 2, 18 + grow * 2, 10);
    g.fillRect(cx - 2 - grow, headY - 12 - grow, 4 + grow * 2, 14);
    g.beginPath();
    g.arc(cx, headY - 14, 5 + grow, 0, Math.PI * 2);
    g.fill();
  };
  g.fillStyle = W;
  g.strokeStyle = W;
  shape(4);
  g.fillStyle = K;
  g.strokeStyle = K;
  // offset the fill down-left so the accent reads as a lit rim on the top / right edges
  g.save();
  g.translate(-2.5, 2.5);
  shape(0);
  g.restore();
  // visor: a bright band with two dark eyes
  g.fillStyle = W;
  rr(cx - hw / 2 + 6, headY + hh * 0.3, hw - 12, hh * 0.42, 6);
  g.fill();
  g.fillStyle = K;
  g.fillRect(cx - 10, headY + hh * 0.36, 6, hh * 0.3);
  g.fillRect(cx + 4, headY + hh * 0.36, 6, hh * 0.3);
  // chest stencil: a small chevron or bolt in the accent colour
  g.strokeStyle = W;
  g.lineWidth = 6;
  g.beginPath();
  if (v % 3 === 0) {
    g.moveTo(cx - 10, torsoY + 22);
    g.lineTo(cx + 2, torsoY + 34);
    g.lineTo(cx - 10, torsoY + 46);
  } else if (v % 3 === 1) {
    g.moveTo(cx + 6, torsoY + 18);
    g.lineTo(cx - 6, torsoY + 34);
    g.lineTo(cx + 6, torsoY + 34);
    g.lineTo(cx - 6, torsoY + 50);
  } else {
    g.arc(cx, torsoY + 34, 9, 0, Math.PI * 2);
  }
  g.stroke();
  // props: a flag on a pole (v 1, 4, 7) or a sign board (v 2)
  if (v === 1 || v === 4 || v === 7) {
    const f = fists.reduce((a, b) => (b[1] < a[1] ? b : a));
    const [fx, fy, sd] = f;
    g.strokeStyle = K;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(fx, fy + 10);
    g.lineTo(fx, Math.max(6, fy - 70));
    g.stroke();
    const top = Math.max(6, fy - 70);
    g.fillStyle = W;
    g.beginPath();
    g.moveTo(fx, top);
    g.lineTo(fx + sd * 54, top + 14);
    g.lineTo(fx + sd * 40, top + 24);
    g.lineTo(fx + sd * 54, top + 36);
    g.lineTo(fx, top + 40);
    g.closePath();
    g.fill();
    g.strokeStyle = K;
    g.lineWidth = 3;
    g.stroke();
  } else if (v === 2) {
    const f = fists[0];
    g.fillStyle = W;
    rr(f[0] - 30, f[1] - 44, 60, 40, 5);
    g.fill();
    g.strokeStyle = K;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(f[0] - 14, f[1] - 36);
    g.lineTo(f[0] + 14, f[1] - 12);
    g.moveTo(f[0] + 14, f[1] - 36);
    g.lineTo(f[0] - 14, f[1] - 12);
    g.stroke();
  }
}

let _tex = null;
export function crowdTexture() {
  if (_tex) return _tex;
  if (typeof document === 'undefined') {
    _tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    _tex.needsUpdate = true;
    return _tex;
  }
  const c = document.createElement('canvas');
  c.width = 128 * CROWD_VARIANTS;
  c.height = 256;
  const g = c.getContext('2d');
  for (let v = 0; v < CROWD_VARIANTS; v++) {
    g.save();
    g.translate(v * 128, 0);
    g.beginPath();
    g.rect(2, 0, 124, 256);
    g.clip();
    drawFigure(g, v);
    g.restore();
  }
  _tex = new THREE.CanvasTexture(c);
  _tex.colorSpace = THREE.NoColorSpace; // a mask, not a colour
  _tex.anisotropy = 4;
  _tex.generateMipmaps = true;
  return _tex;
}

const VERT = /* glsl */ `
{
  vec3 cwP = vec3( instanceMatrix[ 3 ] );
  float cwH = fract( sin( dot( cwP.xz, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
  float cwH2 = fract( cwH * 17.31 + 0.13 );
  float cwV = floor( cwH * ${CROWD_VARIANTS}.0 );
  float cwU = cwH2 > 0.5 ? 1.0 - uv.x : uv.x;
  vMapUv = vec2( ( cwV + 0.04 + cwU * 0.92 ) / ${CROWD_VARIANTS}.0, uv.y );
  // cheer: a hop with its own rate and phase; a quarter of the crowd only sways
  float cwHop = abs( sin( uCrowdTime * ( 4.2 + cwH2 * 3.0 ) + cwH * 31.0 ) );
  transformed.y += cwHop * ( cwH2 < 0.25 ? 0.05 : 0.24 );
  transformed.x += sin( uCrowdTime * 2.1 + cwH * 17.0 ) * 0.06 * uv.y;
}
`;

export function crowdMaterial() {
  const mat = makeMaterial('basic', { map: crowdTexture(), alphaTest: 0.5, side: THREE.DoubleSide });
  mat.name = 'sunset:crowd';
  mat.userData.noToon = true;
  mat.userData.noHalftone = true;
  chainHook(mat, 'sunsetCrowd', (shader) => {
    Object.assign(shader.uniforms, CROWD_U);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uCrowdTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uCrowdFill;')
      .replace(
        '#include <color_fragment>',
        `{
  float cwM = smoothstep( 0.25, 0.75, diffuseColor.r );
  #ifdef USE_COLOR
    vec3 cwA = vColor.rgb;
  #else
    vec3 cwA = vec3( 1.0 );
  #endif
  diffuseColor.rgb = mix( uCrowdFill, cwA * 1.15, cwM );
}`
      );
  });
  return mat;
}
