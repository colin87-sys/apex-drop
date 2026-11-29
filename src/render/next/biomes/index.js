// APEX DROP next — biome kits (WS5 alpine, WS6 canyon, WS7 chasm, WS8 sunset).
//
// Each biome module exports createKit(ctx) returning
//   { id, setTerrain(terrain), update(game, dt), frame(frame), dispose() }
// and is responsible for its scenery, set pieces and scatter between its track range. Kits are
// created up front (cheap) and stream their own instances by game.s; a kit far from the camera
// must cost zero draw calls (pools empty -> invisible).

import { createKit as alpine } from './alpine.js';
import { createKit as canyon } from './canyon.js';
import { createKit as chasm } from './chasm.js';
import { createKit as sunset } from './sunset.js';

export class BiomeKits {
  constructor(ctx) {
    this.kits = [alpine(ctx), canyon(ctx), chasm(ctx), sunset(ctx)];
  }
  setTerrain(terrain) {
    for (const k of this.kits) k.setTerrain(terrain);
  }
  update(game, dt) {
    for (const k of this.kits) k.update(game, dt);
  }
  frame(frame) {
    for (const k of this.kits) k.frame(frame);
  }
}
