// WS10: toy effects. Shader patch points exist in this three build, pools stay inside their caps,
// remote riders are capped per tier, and the effects never add triangles beyond the fx budget.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MountainTerrain } from '../src/sim/terrain.js';
import { ToyParticles } from '../src/render/next/fx/system.js';
import { CarveTrench } from '../src/render/next/fx/trench.js';

const FX_TRIS = 40000;

function chunk(lib) {
  return { vertexShader: THREE.ShaderLib[lib].vertexShader, fragmentShader: THREE.ShaderLib[lib].fragmentShader, uniforms: {} };
}

function runHooks(mat, lib) {
  const sh = chunk(lib);
  mat.onBeforeCompile(sh, null);
  return sh;
}

function makeGame(vehicle = 'board', s = 120, riders = 63) {
  const terrain = new MountainTerrain(229);
  const game = {
    terrain, s, u: 0, h: 0, vehicle, mode: vehicle === 'wing' ? 'air' : 'ground', speed: 44,
    steerSmooth: -0.3, carveIntensity: 0.6, boosting: true, apexActiveT: 0, proximityActive: false,
    rivals: [],
    getBiomeInfo() { return terrain.getBiomeInfo(this.s); },
  };
  for (let i = 0; i < riders; i++) {
    game.rivals.push({ id: i, s: s + 6 + (i * 84) / riders, u: ((i * 37) % 26) - 13, h: i % 6 === 5 ? 8 : 0, vehicle: i % 6 === 5 ? 'wing' : 'board', speed: 36, color: '#ff2e93', vu: 0.4 });
  }
  return game;
}

function tris(fx) {
  return fx.puffs.mesh.count * 2 + fx.bits.mesh.count * 8 + fx.lines.mesh.count * 2 + fx.ribbons.mesh.geometry.index.count / 3;
}

function camera(game) {
  const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.3, 6000);
  const t = game.terrain;
  cam.position.set(t.centerX(game.s - 4.6), t.groundY(game.s - 4.6, 0) + 2.5, -(game.s - 4.6));
  cam.lookAt(t.centerX(game.s + 16), t.groundY(game.s + 16, 0) + 1, -(game.s + 16));
  cam.updateMatrixWorld(true);
  return cam;
}

function simulate(fx, game, seconds, tracks = null) {
  const cam = camera(game);
  const p = new THREE.Vector3();
  const t = game.terrain;
  const dt = 1 / 60;
  for (let i = 0; i < seconds * 60; i++) {
    game.s += game.speed * dt;
    for (const r of game.rivals) r.s += r.speed * dt;
    p.set(t.centerX(game.s) + game.u, (game.mode === 'air' ? t.baseY(game.s) + t.crossOffset(game.s, game.u) + 10 : t.groundY(game.s, game.u)), -game.s);
    cam.position.z -= game.speed * dt;
    cam.updateMatrixWorld(true);
    if (tracks) tracks.update(game, p, dt);
    fx.emitContinuous(game, p, dt);
    fx.update(dt, cam, game);
  }
  return cam;
}

test('puff and bit shader hooks find their patch points', () => {
  const fx = new ToyParticles({ scene: new THREE.Scene(), tier: { id: 'high' } });
  const puff = runHooks(fx.puffs.mesh.material, 'lambert');
  assert.ok(puff.fragmentShader.includes('if ( puffR2 > 1.0 ) discard;'), 'disc cut-out');
  assert.ok(puff.fragmentShader.includes('normal = normalize( normal + normalize( ( viewMatrix * vec4( uSunDir'), 'sphere normal');
  assert.ok(puff.vertexShader.includes('vPuffUv = uv * 2.0 - 1.0;'));
  const bit = runHooks(fx.bits.mesh.material, 'basic');
  assert.ok(bit.vertexShader.includes('transformed.xy *= mix( 1.0, iShape, aInner );'), 'star shape');
});

for (const tier of ['high', 'medium', 'low']) {
  test(`pack of 63 on ${tier}: pools capped, fx triangles under ${FX_TRIS}`, () => {
    for (const vehicle of ['board', 'bike', 'wing']) {
      const fx = new ToyParticles({ scene: new THREE.Scene(), tier: { id: tier } });
      const game = makeGame(vehicle, vehicle === 'bike' ? 900 : vehicle === 'wing' ? 1900 : 120);
      simulate(fx, game, 2);
      if (vehicle === 'wing') assert.ok(fx.ribbons.has[0] && fx.ribbons.has[1], 'wing: jet trails running');
      else assert.ok(fx.puffs.live > 0, `${vehicle}: spray emitted`);
      assert.ok(fx.puffs.live <= fx.puffs.cap && fx.bits.live <= fx.bits.cap);
      assert.ok(tris(fx) < FX_TRIS, `${vehicle} ${tier}: ${tris(fx)} tris`);
      let owners = 0;
      for (const o of fx.slotOwner) if (o >= 0) owners++;
      assert.ok(owners <= fx.caps.trails, 'remote trail cap');
    }
  });
}

test('remote riders beyond range emit nothing', () => {
  const fx = new ToyParticles({ scene: new THREE.Scene(), tier: { id: 'high' } });
  const game = makeGame('board', 120);
  game.speed = 0; // local rider emits nothing
  game.boosting = false;
  for (const r of game.rivals) r.s = game.s + 200;
  simulate(fx, game, 1);
  assert.equal(fx.puffs.live, 0);
});

test('carve trench stamps a band behind a grounded rider and clears', () => {
  const tr = new CarveTrench(new THREE.Scene());
  const fx = new ToyParticles({ scene: new THREE.Scene(), tier: { id: 'high' } });
  const game = makeGame('board', 300, 0);
  simulate(fx, game, 1, tr);
  assert.ok(tr.live > 20, `live quads ${tr.live}`);
  assert.ok(tr.mesh.visible);
  tr.clear();
  assert.equal(tr.live, 0);
});
