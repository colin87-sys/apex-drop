// Checks that every display-referred sky colour (sky/params.js DISPLAY_KEYS) is reachable through
// the post chain's display transform (lighting/grade.js) and stays below the bloom threshold.
// Run from the worktree root: node plans/aaa-visual-overhaul/log/WS2-light/check-display.mjs
import * as THREE from 'three';
import { makeDisplayCurve } from '../../../../src/render/next/lighting/grade.js';
import { setDisplayCurve, displayToScene } from '../../../../src/render/next/sky/tonemap.js';
import { LIGHT_PARAMS } from '../../../../src/render/next/lighting/params.js';
import { DISPLAY_KEYS, resolveSkyParams } from '../../../../src/render/next/sky/params.js';
function compile(p){const o={};for(const k in p){o[k]=typeof p[k]==='string'?new THREE.Color(p[k]):Array.isArray(p[k])?p[k].slice():p[k];}return o;}
for (const id of ['alpine','canyon','chasm','sunset']) {
  const lp=compile(LIGHT_PARAMS[id]); const f=makeDisplayCurve(lp); setDisplayCurve(f);
  const sp=resolveSkyParams(id); let bad=[]; let maxR=0;
  for (const k of DISPLAY_KEYS){const h=sp[k]; const c=displayToScene(h,{toneMapping:0}); const o=f([c.r,c.g,c.b],[0,0,0]); const t=new THREE.Color(h); const tt=[t.r,t.g,t.b].map(v=>v<=0.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-0.055);
    const err=Math.max(...o.map((v,i)=>Math.abs(v-tt[i])))*255; const m=Math.max(c.r,c.g,c.b)*lp.exposure; maxR=Math.max(maxR,m);
    if (err>3 || m>lp.bloomThreshold) bad.push(`${k} ${h} err=${err.toFixed(0)} rad=${m.toFixed(2)}`);}
  console.log(id, 'max radiance', maxR.toFixed(2), bad.length? '\n  '+bad.join('\n  '):'ok');
}
