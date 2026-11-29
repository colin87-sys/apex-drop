// APEX DROP — mounts a toy rider on a RiderRig (src/render/rider.js): the rider's procedural joints
// keep animating, the toy SkinnedMesh follows them, and the procedural body meshes are hidden.
import { loadToyPart, buildToyRider } from './toyRider.js';
import { toyPartsForOutfit } from './catalog.js';
import { getColourway } from '../../meta/customization.js';

/** Opt in with ?toy=1 (remembered) and out with ?toy=0 while the toy themes are being built. */
export function toyRidersEnabled() {
  try {
    const q = new URLSearchParams(globalThis.location?.search || '');
    if (q.has('toy')) {
      const on = q.get('toy') !== '0';
      globalThis.localStorage?.setItem('apexToyRiders', on ? '1' : '0');
      return on;
    }
    return globalThis.localStorage?.getItem('apexToyRiders') === '1';
  } catch {
    return false;
  }
}

export class ToyRiderController {
  constructor(rig, { outfit } = {}) {
    this.rig = rig;
    this.ready = false;
    this.rider = null;
    this._token = 0;
    this.joints = {
      hips: rig.hipsGroup, torso: rig.torso, head: rig.head,
      hipL: rig.leftHip, kneeL: rig.leftKnee, hipR: rig.rightHip, kneeR: rig.rightKnee,
      armL: rig.leftArm, elbowL: rig.leftElbow, armR: rig.rightArm, elbowR: rig.rightElbow,
    };
    this._procedural = [];
    const poles = new Set(rig.skiPoles || []);
    rig.hipsGroup.traverse((o) => {
      if (!o.isMesh) return;
      for (let p = o.parent; p; p = p.parent) if (poles.has(p)) return;
      this._procedural.push(o);
    });
    this._savedPositions = Object.fromEntries(Object.entries(this.joints).map(([k, j]) => [k, j.position.clone()]));
    if (outfit) this.setOutfit(outfit);
  }

  async setOutfit(outfit) {
    const token = ++this._token;
    const files = toyPartsForOutfit(outfit);
    try {
      const parts = await Promise.all(files.map((f) => loadToyPart(f)));
      if (token !== this._token) return false;
      const cw = outfit?.colourway ? getColourway(outfit.colourway) : null;
      this.rider?.dispose();
      this.rider = buildToyRider(parts, { joints: this.joints, root: this.rig.bodyGroup, colourway: cw, key: files.join('|') });
      for (const m of this._procedural) m.visible = false;
      this.ready = true;
      return true;
    } catch (err) {
      console.warn('toy rider failed to load', err);
      return false;
    }
  }

  setExpression(name) {
    this.rider?.setExpression(name);
  }

  dispose() {
    this._token++;
    this.rider?.dispose();
    this.rider = null;
    this.ready = false;
    for (const m of this._procedural) m.visible = true;
    for (const [k, p] of Object.entries(this._savedPositions)) this.joints[k].position.copy(p);
  }
}
