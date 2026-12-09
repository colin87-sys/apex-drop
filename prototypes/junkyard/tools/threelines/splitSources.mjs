// The Three Lines files that PEAK PARK and MAPLE & PETROV are cut from (tools/threelines/split.mjs): their hashes are recorded in split.meta.js, and
// tests/mapSplit.test.mjs fails when one changed and the cut was not made again.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../src/park/layout/threelines');
export const SOURCES = ['data/heightfield.b64.txt', 'data/diag.b64.txt', 'data/features.b64.txt', 'data/meshes.json', 'data/dress.b64.txt', 'data/dress.meta.js', 'guide.js'];
export const sourceHashes = () => Object.fromEntries(SOURCES.map((f) => [f, crypto.createHash('sha256').update(fs.readFileSync(path.join(root, f))).digest('hex').slice(0, 16)]));
