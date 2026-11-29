// WS2: the toon hook must find its patch points in this three.js build (a three upgrade that
// renames them would silently drop the toy lighting back to plain N.L).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { injectToon, TOON } from '../src/render/next/lighting/toon.js';

function shaderFor(lib) {
  return { fragmentShader: THREE.ShaderLib[lib].fragmentShader, vertexShader: THREE.ShaderLib[lib].vertexShader, uniforms: {} };
}

for (const lib of ['standard', 'physical', 'lambert', 'phong']) {
  test(`toon hook patches the ${lib} family`, () => {
    const sh = shaderFor(lib);
    injectToon(sh);
    assert.ok(sh.fragmentShader.includes('apexToonIrradiance( dot( geometryNormal'), 'sun N.L replaced by the ramp');
    assert.ok(sh.fragmentShader.includes('uApexToonShade'), 'shade hue applied after the lights');
    for (const k of Object.keys(TOON)) assert.equal(sh.uniforms[k], TOON[k], `shared uniform ${k}`);
  });
}

test('toon hook leaves unlit materials alone', () => {
  const sh = shaderFor('basic');
  const before = sh.fragmentShader;
  injectToon(sh);
  assert.equal(sh.fragmentShader, before);
  assert.equal(Object.keys(sh.uniforms).length, 0);
});
