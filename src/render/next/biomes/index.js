// APEX DROP next — biome kits (WS5 alpine, WS6 canyon, WS7 chasm, WS8 sunset).
//
// Each biome module exports createKit(ctx) returning
//   { id, setTerrain(terrain), update(game, dt), frame(frame), dispose() }
// and is responsible for its scenery, set pieces and scatter between its track range. Kits stream
// their own instances by game.s; a kit far from the camera must cost zero draw calls (pools
// empty -> invisible).
//
// Streaming (WS11): each kit is its own chunk, imported only when its biome is wanted
// (core/assets.js onBiomeAssets: the current and the next biome), so the first playable frame
// downloads two kits and each later one arrives a biome ahead. A kit's own heavy setup should go
// through core/assets.js sliceJob so it never blocks a frame.

import { onBiomeAssets, track } from '../core/assets.js';

const KIT_MODULES = {
  alpine: () => import('./alpine.js'),
  canyon: () => import('./canyon.js'),
  chasm: () => import('./chasm.js'),
  sunset: () => import('./sunset.js'),
};

export class BiomeKits {
  constructor(ctx) {
    this.ctx = ctx;
    this.kits = [];
    this.byId = {};
    this.terrain = null;
    onBiomeAssets((id) => this._load(id));
  }

  _load(id) {
    const load = KIT_MODULES[id];
    if (!load || this.byId[id] !== undefined) return null;
    this.byId[id] = null;
    return track(
      load().then((mod) => {
        const kit = mod.createKit(this.ctx);
        this.byId[id] = kit;
        this.kits.push(kit);
        if (this.terrain) kit.setTerrain(this.terrain);
      })
    );
  }

  setTerrain(terrain) {
    this.terrain = terrain;
    for (const k of this.kits) k.setTerrain(terrain);
  }
  update(game, dt) {
    for (const k of this.kits) k.update(game, dt);
  }
  frame(frame) {
    for (const k of this.kits) k.frame(frame);
  }
}
