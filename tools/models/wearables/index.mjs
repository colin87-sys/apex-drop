// Registry of every modular wearable builder: id -> () => Model
import * as alpine from './alpine.mjs';
import * as street from './street.mjs';
import * as dj from './dj.mjs';
import * as shark from './shark.mjs';
import * as cyber from './cyber.mjs';
import * as retro from './retro.mjs';
import * as yeti from './yeti.mjs';
import * as viking from './viking.mjs';
import * as samurai from './samurai.mjs';
import * as puffer from './puffer.mjs';

const modules = [alpine, street, dj, shark, cyber, retro, yeti, viking, samurai, puffer];

export const WEARABLE_BUILDERS = {};
for (const mod of modules) {
  for (const [name, fn] of Object.entries(mod)) {
    if (/^(head|top|bottom|feet)_/.test(name) && typeof fn === 'function') WEARABLE_BUILDERS[name] = fn;
  }
}
