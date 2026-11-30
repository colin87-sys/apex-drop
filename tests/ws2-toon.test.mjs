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

// Halftone: the dot screen must find its patch points in every lit family, pick the toon mask
// after the toon hook, and WS3's band edge when their TOON_LIGHT is present.
import { injectHalftone, HALFTONE } from '../src/render/next/lighting/toon.js';
import { TOON_LIGHT } from '../src/render/next/terrain/material.js';

for (const lib of ['standard', 'physical', 'lambert', 'phong']) {
  test(`halftone hook patches the ${lib} family (after toon)`, () => {
    const sh = shaderFor(lib);
    injectToon(sh);
    injectHalftone(sh);
    assert.ok(sh.fragmentShader.includes('apexHalftone( outgoingLight, apexToonLit'), 'toon mask drives the dots');
    for (const k of Object.keys(HALFTONE)) assert.equal(sh.uniforms[k], HALFTONE[k], `shared uniform ${k}`);
  });
}

test('halftone hook skips surfaces that print their own dots (WS3 TOON_LIGHT, WS4 course)', () => {
  const sh = shaderFor('standard');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <color_fragment>', '#include <color_fragment>\nfloat tVis = 1.0; float tAO = 1.0; float tLevel = 1.0; vec2 tBandE = vec2(0.035, 0.13); vec3 tLit = diffuseColor.rgb; vec3 tShd = tLit;')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + TOON_LIGHT);
  const before = sh.fragmentShader;
  injectHalftone(sh);
  assert.equal(sh.fragmentShader, before, 'no second dot screen on the terrain family');
  const sc = shaderFor('standard');
  sc.fragmentShader = sc.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uCourseHT;');
  const b2 = sc.fragmentShader;
  injectHalftone(sc);
  assert.equal(sc.fragmentShader, b2, 'no second dot screen on course paint');
});

test('halftone hook leaves unlit materials alone', () => {
  const sh = shaderFor('basic');
  const before = sh.fragmentShader;
  injectHalftone(sh);
  assert.equal(sh.fragmentShader, before);
});

// Round 4: painted form gradient on toon-lit and WS3 TOON_LIGHT materials; hero key on riders.
import { injectForm, injectHeroKey, FORM, HERO } from '../src/render/next/lighting/toon.js';

test('form hook grades toon-lit materials with the toon mask', () => {
  const sh = shaderFor('standard');
  injectToon(sh);
  injectForm(sh);
  assert.ok(sh.fragmentShader.includes('apexForm( outgoingLight, apexToonLit, apexToonK, apexToonN'));
  for (const k of Object.keys(FORM)) assert.equal(sh.uniforms[k], FORM[k], `shared uniform ${k}`);
});

test('form hook uses the WS3 band on TOON_LIGHT materials', () => {
  const sh = shaderFor('standard');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <map_fragment>', '#include <map_fragment>\n  float tVis = 1.0; vec2 tBandE = vec2(0.1, 0.2);')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + TOON_LIGHT);
  injectForm(sh);
  assert.ok(sh.fragmentShader.includes('apexFormK * tVis'));
  assert.ok(sh.fragmentShader.indexOf('apexFormK = fRef') < sh.fragmentShader.indexOf('#include <lights_fragment_end>'));
});

test('hero key hook swaps the ramp direction after toon', () => {
  const sh = shaderFor('physical');
  injectToon(sh);
  injectHeroKey(sh);
  assert.ok(sh.fragmentShader.includes('apexToonIrradiance( dot( geometryNormal, uApexHeroKey )'));
  assert.ok(!sh.fragmentShader.includes('apexToonIrradiance( dot( geometryNormal, directLight.direction )'));
  assert.equal(sh.uniforms.uApexHeroKey, HERO.uApexHeroKey);
});
