// Grey placeholders for the solids, bonk targets and hoop that get their real props in step 9.
import * as THREE from 'three';
import { lin } from './builder.js';
import { BONKS } from '../../park/layout.js';
import { SOLIDS, STAIR_SOLIDS } from '../../park/solids.js';
import { BONK_TARGETS, HOOP_ZONE } from '../../park/zones.js';
import { stairsGeometry } from '../../debug/greybox.js';

export function buildPlaceholders(pb, { skip = [] } = {}) {
  const concrete = { colour: lin('#9a9da6'), rust: 0.05, chip: 0.1, cap: 1 };
  for (const s of SOLIDS) {
    if (skip.includes(s.id)) continue;
    pb.box(s.px0, s.bottom - 0.3, -s.pz1, s.px1, s.top, -s.pz0, concrete);
  }
  for (const s of STAIR_SOLIDS) pb.add(stairsGeometry(s), concrete);
  for (const b of BONK_TARGETS) {
    if (skip.includes(b.id)) continue;
    const def = BONKS.find((d) => d.id === b.id);
    const g = new THREE.CylinderGeometry(b.r, b.r, def.height, 12);
    g.translate(b.x, b.y0 + def.height / 2, -b.z);
    pb.add(g, { ...concrete, colour: lin('#7f838d') });
  }
  const hoop = new THREE.TorusGeometry(HOOP_ZONE.innerR + 0.45, 0.45, 10, 28);
  hoop.translate(HOOP_ZONE.x, HOOP_ZONE.y, -HOOP_ZONE.z);
  pb.add(hoop, { colour: lin('#2a2c33'), cap: 1 });
}
