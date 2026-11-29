// APEX DROP next — label card atlas for the big gantries (WS4).
//
// One 1024 x 1024 canvas texture, LABEL_ROWS rows: one per sport zone (sim ZONES order), the sky
// chasm drop and the personal-best record. Cards are toy-style: cream card, bold ink type, the
// zone colour as two chunky end blocks. Drawn once at start; the record row is redrawn only when
// the best distance changes (once per run, never per frame). Lane gantries use icons instead.

import * as THREE from 'three';
import { ZONES } from '../../../sim/constants.js';
import { LABEL_ROWS } from './features.js';

export const SLOT_CHASM = ZONES.length;
export const SLOT_RECORD = ZONES.length + 1;

export class LabelAtlas {
  constructor() {
    this.texture = null;
    if (typeof document === 'undefined') return;
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 1024;
    this.canvas = c;
    this.ctx = c.getContext('2d');
    this.rowH = c.height / LABEL_ROWS;
    for (let i = 0; i < ZONES.length; i++) this.draw(i, ZONES[i].name, ZONES[i].subtitle, ZONES[i].color);
    this.draw(SLOT_CHASM, 'SKY CHASM DROP', 'FLARE WINGSUIT · RINGS AHEAD', '#10e88a');
    this.draw(SLOT_RECORD, 'PERSONAL BEST', 'RECORD FINISH LINE', '#f2b330');
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture = t;
  }

  slotForZone(zoneId) {
    const i = ZONES.findIndex((z) => z.id === zoneId);
    return i < 0 ? 0 : i;
  }

  draw(slot, title, subtitle, color) {
    const g = this.ctx;
    if (!g) return;
    const W = this.canvas.width;
    const h = this.rowH;
    const y = slot * h;
    g.clearRect(0, y, W, h);
    g.fillStyle = '#f1e9dc';
    g.fillRect(0, y, W, h);
    g.fillStyle = color;
    g.fillRect(0, y, 54, h);
    g.fillRect(W - 54, y, 54, h);
    g.fillStyle = '#07080c';
    g.fillRect(54, y, 6, h);
    g.fillRect(W - 60, y, 6, h);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const fit = (text, px, weight) => {
      let size = px;
      g.font = `${weight} ${size}px system-ui, "Segoe UI", Arial, sans-serif`;
      while (g.measureText(text).width > W - 150 && size > 12) {
        size -= 2;
        g.font = `${weight} ${size}px system-ui, "Segoe UI", Arial, sans-serif`;
      }
    };
    g.fillStyle = '#07080c';
    fit(title, Math.round(h * 0.5), 900);
    g.fillText(title, W / 2, y + h * 0.4);
    g.fillStyle = '#3a3550';
    fit(subtitle, Math.round(h * 0.22), 800);
    g.fillText(subtitle, W / 2, y + h * 0.78);
  }

  setRecord(dist) {
    if (!this.texture) return;
    this.draw(SLOT_RECORD, `PERSONAL BEST · ${dist}M`, 'RECORD FINISH LINE', '#f2b330');
    this.texture.needsUpdate = true;
  }
}
