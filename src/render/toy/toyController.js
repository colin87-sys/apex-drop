// APEX DROP — mounts a toy rider on a RiderRig (src/render/rider.js): the rider's procedural joints
// keep animating, the toy SkinnedMesh follows them, and the procedural body meshes are hidden.
import { loadToyPart, buildToyRider } from './toyRider.js';
import { toyPartsForOutfit, toyBasePart, toyRidersEnabled } from './catalog.js';
import { getColourway } from '../../meta/customization.js';

export { toyRidersEnabled };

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
      chest: rig.chest, handL: rig.leftHand, handR: rig.rightHand, footL: rig.leftFoot, footR: rig.rightFoot,
      acc0: rig.acc0, acc1: rig.acc1, root: rig.animRoot,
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
      // a missing themed piece falls back to the base piece for that slot
      const parts = await Promise.all(files.map((f, i) => loadToyPart(f).catch(() => loadToyPart(toyBasePart(i)))));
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
