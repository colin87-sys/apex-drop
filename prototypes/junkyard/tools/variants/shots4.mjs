// Move variants, slice 4: the stills of the air body and the landings (tools/variants/shots.mjs runs them).
// Each is the scenario at `at` s from its window's start, the sub-branch forced with the library limited to its own
// move (`own`: no other move's seeded pick is in the picture); id 'main' is every main branch.
const M = (name, scenario, at) => ({ id: 'main', name, scenario, at });
const S = (id, scenario, at, name = id) => ({ id, name, scenario, at, own: true });
export const SHOTS4 = [
  M('pop.tall', 'flowPop', 0.76), S('pop.ollie', 'flowPop', 0.70), S('pop.float', 'flowPop', 0.76), S('pop.punch', 'flowPop', 0.84),
  M('windup.std', 'windSpin', 0.95), S('windup.full', 'windSpin', 0.95), S('windup.lazy', 'windSpin', 0.95),
  M('set.std', 'flipStomp', 0.22), S('set.throw', 'flipStomp', 0.22), S('set.quiet', 'flipStomp', 0.22),
  M('set.std-front', 's4Front', 0.22), S('set.throw', 's4Front', 0.22, 'set.throw-front'),
  M('air.idle', 'plain', 1.13), S('air.quiet', 'plain', 1.13), S('air.windmill', 'plain', 1.54), S('air.poke', 'plain', 1.13),
  M('spin.wrap-early', 'spinClean', 0.30), S('spin.counter', 'spinClean', 0.30), M('spin.wrap-early-right', 's4SpinRight', 0.30), S('spin.counter', 's4SpinRight', 0.30, 'spin.counter-right'),
  M('flip.ball', 'flipStomp', 0.70), S('flip.tuck', 'flipStomp', 0.70), S('flip.layout', 'flipStomp', 0.70), M('flip.ball-late', 'flipStomp', 1.15), S('flip.spot', 'flipStomp', 1.15),
  M('cork.ball', 'corkPlain', 0.80), S('cork.dip', 'corkPlain', 0.80), S('cork.dip', 'rodeoPlain', 0.80, 'cork.dip-rodeo'), S('cork.tight', 'corkPlain', 0.80),
  M('cork.ball-late', 'corkPlain', 1.70), S('cork.open', 'corkPlain', 1.70),
  M('shifty.std', 's4Shifty', 1.30), S('shifty.bone', 's4Shifty', 1.30), M('shifty.std-late', 's4Shifty', 1.72), S('shifty.slow', 's4Shifty', 1.72),
  M('reach.direct', 'tapGrabIndy', 1.12), S('reach.boardup', 'tapGrabIndy', 1.12), S('reach.snap', 'tapGrabIndy', 1.12),
  M('release.ease', 's4Release', 1.35), S('release.fling', 's4Release', 1.35), M('release.ease-late', 's4ReleaseLate', 2.0), S('release.set', 's4ReleaseLate', 2.0),
  M('prep.reach', 'plain', 2.02), S('prep.contracted', 'plain', 2.02), M('prep.reach-spin', 'spinClean', 2.05), S('prep.spot', 'spinClean', 2.05),
  M('prep.reach-late', 's4LateSpin', 1.97), S('prep.flail', 's4LateSpin', 1.97),
  M('stomp.up', 'plainStomp', 2.75), S('stomp.open', 'plainStomp', 2.75), S('stomp.low', 'plainStomp', 2.75),
  M('sloppy.drag', 'flowLandSketchy', 2.95), S('sloppy.back', 'flowLandSketchy', 2.95), S('sloppy.hands', 'flowLandSketchy', 2.95),
];
