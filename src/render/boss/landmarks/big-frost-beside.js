// Boss landmark: big-frost-beside (called with `this` = the BossScenery, like a method)

export default function big_frost_beside(g, b, L) {
  const p = this.terrain.toWorld(b.zones.PRO.s0, -24, 0);
  this._frost(g, p, 2.8);
}
