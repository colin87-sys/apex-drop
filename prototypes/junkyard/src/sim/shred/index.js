// ?air=shred: the pose library is loaded once (main.js, or a test) and each rider makes its own engine from it.
import { prepareLib, createShredAir, channelsOf } from './engine.js';
let raw = null;
/** Hand over the packed library (the default export of airLibData.js). */
export function setShredLib(lib) { raw = lib; }
/** A new engine (its own scoring jobs and follower), or null before the library is set. */
export function newShredAir() { return raw ? createShredAir(prepareLib(raw)) : null; }
export { channelsOf };
