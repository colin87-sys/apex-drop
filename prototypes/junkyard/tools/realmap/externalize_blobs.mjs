// F9: moves the big string literals of Frozen Wood's generated data modules into text files next to them (src/park/blob.js: realmap.js fetches them before the data modules run), so the page and the tile worker share one asset each
// instead of each bundle carrying a copy. Run after tools/realmap/build_data.py --map frozenwood [--pack] (which writes the literals inline): idempotent (a module already externalised is left alone).
//   node tools/realmap/externalize_blobs.mjs
import fs from 'node:fs';
import path from 'node:path';
const D = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../src/park/layout/frozenwood/data');
const W = (f, t) => fs.writeFileSync(path.join(D, f), t);
const R = (f) => fs.readFileSync(path.join(D, f), 'utf8');
const IMP = "import { blob } from '../../../blob.js';\n";
// heightfield.js: HF_B64
{ let s = R('heightfield.js');
  const m = s.match(/^export const HF_B64 = "([^"]*)";?\s*$/m);
  if (m) { W('heightfield.b64.txt', m[1]); s = s.replace(m[0], "export const HF_B64 = blob('fw.heightfield', new URL('./heightfield.b64.txt', import.meta.url));"); s = s.replace(/^(\/\/ GENERATED[^\n]*\n)/, (h) => h) ; s = IMP + s; W('heightfield.js', s); console.log('heightfield.js', m[1].length); } }
// features.real.js: const Z = "...";
{ let s = R('features.real.js');
  const m = s.match(/^const Z = "([^"]*)";\s*$/m);
  if (m) { W('features.b64.txt', m[1]); s = s.replace(m[0], "const Z = blob('fw.features', new URL('./features.b64.txt', import.meta.url));"); s = s.replace("import { inflateZlib } from '../../../inflate.js';", "import { inflateZlib } from '../../../inflate.js';\n" + IMP.trim()); W('features.real.js', s); console.log('features', m[1].length); } }
// meshes.js: export const MESHES = {...};
{ let s = R('meshes.js');
  const m = s.match(/^export const MESHES = (\{.*\});\s*$/m);
  if (m) { W('meshes.json', m[1]); s = s.replace(m[0], "export const MESHES = JSON.parse(blob('fw.meshes', new URL('./meshes.json', import.meta.url)));"); s = s.replace(/\nexport const PATCHES/, "\nexport const PATCHES"); s = s.replace(/^((?:\/\/[^\n]*\n)+)/, (h) => h + IMP); W('meshes.js', s); console.log('meshes', m[1].length); } }
// trees.js: TREE_CAPS, TREE_ITEM, TREE_ZONE
{ let s = R('trees.js'), o = {}, any = false;
  for (const k of ['TREE_CAPS', 'TREE_ITEM', 'TREE_ZONE']) { const m = s.match(new RegExp(`^export const ${k} = "([^"]*)";\\s*$`, 'm')); if (m) { any = true; o[k] = m[1]; s = s.replace(m[0], ''); } }
  if (any) { W('trees.json', JSON.stringify(o)); s = s.replace(/^((?:\/\/[^\n]*\n)+)/, (h) => h + IMP + "export const { TREE_CAPS, TREE_ITEM, TREE_ZONE } = JSON.parse(blob('fw.trees', new URL('./trees.json', import.meta.url)));\n"); W('trees.js', s); console.log('trees', JSON.stringify(o).length); } }
