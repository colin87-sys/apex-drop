// APEX DROP next — label card atlas for the big gantries (WS4).
//
// One 1024 x 1024 canvas texture, LABEL_ROWS rows: one per sport zone (sim ZONES order), the sky
// chasm drop and the personal-best record. Cards are street posters: deep plum card, white type
// with an ink edge and a zone-colour drop, zone-colour hazard-striped ends. Drawn once at start; the record row is redrawn only when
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
    this.draw(SLOT_CHASM, 'SKY CHASM DROP', 'FLARE WINGSUIT · RINGS AHEAD', '#c6ff2e');
    this.draw(SLOT_RECORD, 'PERSONAL BEST', 'RECORD FINISH LINE', '#ffd21f');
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
    // deep plum card, zone-colour hazard ends, sprayed white type with an ink edge and a
    // zone-colour drop (street poster, not a toy sign)
    g.fillStyle = '#2a1240';
    g.fillRect(0, y, W, h);
    const end = 70;
    for (const x0 of [0, W - end]) {
      g.save();
      g.beginPath();
      g.rect(x0, y, end, h);
      g.clip();
      g.fillStyle = color;
      g.fillRect(x0, y, end, h);
      g.fillStyle = '#07080c';
      for (let k = -2; k < 6; k++) {
        const xx = x0 + k * 34;
        g.beginPath();
        g.moveTo(xx, y + h);
        g.lineTo(xx + 17, y + h);
        g.lineTo(xx + 17 + h * 0.6, y);
        g.lineTo(xx + h * 0.6, y);
        g.closePath();
        g.fill();
      }
      g.restore();
    }
    g.fillStyle = '#07080c';
    g.fillRect(end, y, 6, h);
    g.fillRect(W - end - 6, y, 6, h);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const fit = (text, px, weight) => {
      let size = px;
      g.font = `italic ${weight} ${size}px Impact, "Arial Black", system-ui, sans-serif`;
      while (g.measureText(text).width > W - 190 && size > 12) {
        size -= 2;
        g.font = `italic ${weight} ${size}px Impact, "Arial Black", system-ui, sans-serif`;
      }
    };
    fit(title, Math.round(h * 0.52), 900);
    g.lineJoin = 'round';
    g.fillStyle = color;
    g.fillText(title, W / 2 + 5, y + h * 0.4 + 5);
    g.strokeStyle = '#07080c';
    g.lineWidth = 8;
    g.strokeText(title, W / 2, y + h * 0.4);
    g.fillStyle = '#ffffff';
    g.fillText(title, W / 2, y + h * 0.4);
    fit(subtitle, Math.round(h * 0.2), 800);
    g.fillStyle = color;
    g.fillText(subtitle, W / 2, y + h * 0.8);
  }

  setRecord(dist) {
    if (!this.texture) return;
    this.draw(SLOT_RECORD, `PERSONAL BEST · ${dist}M`, 'RECORD FINISH LINE', '#ffd21f');
    this.texture.needsUpdate = true;
  }
}
