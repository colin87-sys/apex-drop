// APEX DROP next — alpine (resort / snowpark) biome kit (WS5). See alpine/kit.js for the draw
// layout and streaming, alpine/scatter.js for the deterministic layout, alpine/geo.js,
// alpine/props.js and alpine/setpieces.js for the shapes (kit_snowpark.jpg model sheet).
import { AlpineKit } from './alpine/kit.js';

export function createKit(ctx) {
  return new AlpineKit(ctx);
}
