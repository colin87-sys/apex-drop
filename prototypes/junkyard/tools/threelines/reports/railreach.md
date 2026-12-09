# Rail reach pass: Three Lines

coin, 9 Dec: "run through basically every rail and just make sure that there's a way to launch onto it ... a small little hop, or airtime from a kicker that's close by, or even a crazy jump that has big airtime and you've just skipped the kicker that's immediately adjacent to it ... it should accept it as long as the trajectory is in rough accordance."

## What changed

**Engine (Three Lines only, `src/sim/rider.js`, params in `src/park/layout/threelines/index.js`)**

1. **Flight capture** (`PARAMS.play.flightCapture`, `flightCapture()`). A flight the rider chose (a pop off the lip, or a tap in the air) reads its ballistic path for up to 2 s and is caught by the rail it is roughly heading for, anywhere along it, either way along it, and is trued onto it sideways and in height. The reach across grows with the time still to fly (0.8 m plus 3 m per second), so a far rail can be steered to and a near one is caught only if the flight is already on it.
   - With intent (a tap in this air, or the thumb steering toward the rail): up to 2.5 m across, 3.5 m after a tap, plus 1.5 m while steering toward it. Height trued up to 3 m/s up or 5 m/s down, so a big air that would fly over a rail comes down onto it.
   - A pop alone (passive): 1.5 m across and only a small height change, so a pop meant for the snow beside a rail still lands on the snow. A pop flying straight along a rail (within 0.8 m and 20 degrees) is trued in height like intent, since it is meeting that rail.
   - No pop and no tap: unchanged (PR 236's narrow flight aim).
2. **A tap rides up a rail that rises out of the snow** the other way round from how it is stored (`PARAMS.rideIntoEither`), and a tap kept for a kicker's lip still hops onto such a rail for 0.5 s. Peak's thin bar on the ramp of ParkKickFeature08 (154) went from 0 to 95%.

**Layout (Peak Park only, `index.js`)**

3. **Snow feeders**: run-ups of snow along the rail's axis into one end, raising the snow only, for three rails nothing reached: the wall pipe go1280 (a 2 m wall that starts at the pipe's end), RailPlacer (2) go720 (1.7 m over its terrace) and the tanker go5724 (on a 3 m deck with no way up). Not in Shredders.
4. **Lift gate**: Peak's 12 m lift catch covered the tanker go5724 and its deck, so anyone who got near it was sent up the lift. The gate now spares a rider within 2.5 m of the tanker's line or its 10 m run-in; beside it the gate catches as before.

**Bot tools (`tools/threelines/`)**

- `railreach.mjs` (new): every rail, every approach, as below.
- `landsteal.mjs` (new): plain pops off every kicker, to check the wider capture takes no landings meant for the snow.
- `connect.mjs`: its taps on the snow were timed off the horizontal velocity, which the engine keeps at 0 while riding, so a tap "0.25 s before the rail" came 0.25 m before it. Fixed (timed off the speed), and a rider who lands beside a rail now taps to get on it. Both before and after numbers below use the fixed bot. `--rails2` added to all three.

## Still weak (rails 2 on)

- **Peak go9919, Battleship thin bar: 47%.** ParkKickFeature08 (148) sits on the rail's axis 5 m before its foot and throws the rider into the back of a 2.5 m spine (Rail shapes Spine 01 (2), go8107) that stands over the rail's first metres. A hop from the snow works about half the time. This needs a layout decision (turn or move that kicker, or the spine), not more snapping.
- **Peak go3450, Pipe 22 Single pipe (1): 25 to 60% depending on the run.** Its low end is buried and it climbs 3.7 m; the only way on is a land-and-turn after ParkKickFeature08 (130), 24 m back and 5 m to the side.
- **Maple cat42 Street 06 DFD donkey (1) and cat63 Mailbox 01: 0%.** Nothing points at them and every run-in from the snow stops short (uphill). Not changed here (Peak was the target); the same run-up feeder would work.
- **Petrov go627 Big Red Ledge (2): 33%**, best off ParkKickFeature08 (122) 35 m back. Not changed.
- Popping a kicker with a rail dead on its line now lands on that rail more often (Peak's Jump Takeoff 03 Small into the tanker: 6 to 15 of 16 plain pops). That is the "trajectory in rough accordance" rule doing what was asked, but it is a change a rider will notice.
- Not tested on a real phone. All numbers are bot rides.

## How it was measured

Every rail of each lane, every way a phone rider could get onto it, 20 bot tries per approach. Approaches: a hop from the snow at either end along the rail; and every kicker or rail whose exit points at some part of the rail (straight on, or a land-and-turn inside a 45 degree cone up to 40 m), either way along the rail, including long airs that skip the kicker next to it. The bot rider has the same phone errors as `connect.mjs` (speed 0.7 to 1.25x the line, 0.10 to 0.25 s lag, steering gain error, wander, aim and tap timing errors). A rail is **reachable** when its best approach connects in 50% of tries or more, **strong** at 60%.

**Before** is the combined branch with PR 236 merged; **after** is this branch. Both are measured with the same bot (this branch's `connect.mjs` and `railreach.mjs`), so the difference is the game, not the bot.

Tools: `node tools/threelines/railreach.mjs peak --rails2`, `node tools/threelines/landsteal.mjs peak --rails2`, `node tools/threelines/connect.mjs peak`.

## Summary

| lane | rails 2 | rails | reachable (50%+) | strong (60%+) | mean best approach | hop from the snow (pooled) | kicker to rail (pooled, every approach) |
|---|---|---|---|---|---|---|---|
| peak | on (combined build) | 87 | 79 → **86** | 79 → **86** | 89% → 96% | 65% → 77% | 47% → 53% |
| maple | on (combined build) | 25 | 23 → **23** | 22 → **22** | 86% → 89% | 69% → 78% | 59% → 63% |
| petrov | on (combined build) | 21 | 20 → **20** | 19 → **20** | 91% → 95% | 44% → 60% | 55% → 60% |
| peak | off (Three Lines link) | 87 | 79 → **83** | 77 → **82** | 85% → 93% | 63% → 75% | 41% → 48% |
| maple | off (Three Lines link) | 25 | 22 → **23** | 22 → **23** | 83% → 88% | 67% → 77% | 53% → 54% |
| petrov | off (Three Lines link) | 21 | 19 → **21** | 19 → **21** | 85% → 90% | 48% → 67% | 38% → 44% |

## Plain landings (does the wider catch steal landings?)

`landsteal.mjs`: every kicker ridden on its own axis with a pop at the lip, holding its heading in the air, never tapping or steering toward a rail (a rider who means to land). Share of those flights that end on a rail:

| lane | rails 2 on: before → after | rails 2 off: before → after |
|---|---|---|
| peak | 38% (673/1753) → 40% (699/1753) | 26% (464/1768) → 28% (493/1768) |
| maple | 44% (68/156) → 44% (68/156) | 28% (44/160) → 28% (44/160) |
| petrov | 32% (233/734) → 33% (239/734) | 20% (145/737) → 21% (154/737) |

No plain landing crashed before or after. The extra rail landings are flights whose line already runs within 1.5 m of a rail, or straight along one (Peak's Jump Takeoff 03 Small into the tanker 4.5 m past its lip: 6 → 15 of 16). A rail 2 m or more off a plain pop's line is not taken.

## Connections (PR 236's pair check, rails 2 off, 40 tries per pair)

| lane | K>R | R>R | K>K | R>K | marked line pairs | pairs under 60% |
|---|---|---|---|---|---|---|
| peak | 80% → 84% | 72% → 83% | 94% → 93% | 84% → 85% | 91% → 95% | 12 → 9 of 77 |
| maple | 89% → 90% | 88% → 86% | 100% → 100% | 100% → 100% | 92% → 92% | 1 → 1 of 11 |
| petrov | 71% → 85% | 57% → 75% | 78% → 77% | 89% → 90% | 85% → 88% | 12 → 9 of 49 |

## Every Peak Park rail (rails 2 on)

| rail | before | after | best way on (after) | every approach after: OK / tries with the approach used |
|---|---|---|---|---|
| **go9919 Rails 01 - Thin bar 10 - Battleship - Sm** | 42% | **47%** | hop | hop: 9/19; hop (other end): 0/0; K>R go1041: 1/4 |
| go5887 RailPlacer | 33% | **68%** | K>R (rev) go1094 | K>R (rev) go1094: 13/19; hop: 5/15; hop (other end): 2/20 |
| go8394 Rails 02 - Pipe 11 - Rainbow - Small (5) | 35% | **70%** | K>R (rev) go7760 | K>R (rev) go7760: 14/20; hop: 0/0; hop (other end): 0/20 |
| go9445 Rails 01 - Thin Bar 12 - Moustache | 100% | **75%** | hop | hop: 15/20; K>R go1073: 9/20; K>R go1039: 2/17; hop (other end): 0/0; K>R go1092: 0/19 |
| go8384 Rails 01 - Thin bar 01 - Flat - Short | 0% | **80%** | hop (other end) | hop (other end): 16/20; hop: 0/0 |
| go1282 Wall 04 - Pipe - Large single | 85% | **85%** | hop | hop: 17/20; K>R (rev) go7751: 11/13; K>R (rev) go7753: 16/20; hop (other end): 6/20 |
| go3276 Rails 02 - Pipe 23 - Pole Jam - Small (1 | 85% | **85%** | hop (other end) | hop (other end): 17/20; hop: 3/6 |
| go720 RailPlacer (2) | 5% | **85%** | hop (other end) | hop (other end): 17/20; K>R (rev) go1051: 1/16; hop: 0/8 |
| go790 RailPlacer (1) | 80% | **85%** | hop (other end) | hop (other end): 17/20; K>R (rev) go1051: 10/20; hop: 5/18 |
| go8399 Rails 02 - Pipe 11 - Rainbow - Small (6) | 35% | **85%** | K>R (rev) go7760 | K>R (rev) go7760: 17/20; hop (other end): 1/20; hop: 0/0 |
| go1280 Wall 04 - Pipe - Large single (2) | 60% | **90%** | hop | hop: 18/20; K>R go7767: 2/16; K>R go7754: 2/17; hop (other end): 0/0 |
| go1281 Wall 04 - Pipe - Large single (1) | 95% | **90%** | hop | hop: 18/20; K>R go1065: 17/19; hop (other end): 6/11 |
| go7714 Rails 01 - Thin bar 09 - Up down | 90% | **90%** | K>R go7767 | K>R go7767: 18/20; hop: 17/20; hop (other end): 0/0; K>R go7754: 0/17 |
| go7801 Rails 03 - Tanker 02 - Flat - Medium (2) | 95% | **90%** | hop | hop: 18/20; R>R go8160: 11/14; K>R go1035: 14/20; hop (other end): 0/0; K>R go1076: 0/3; K>R go1054: 0/18 |
| go7802 Rails 03 - Tanker 02 - Flat - Medium | 80% | **90%** | K>R go1103 | K>R go1103: 18/20; hop: 17/20; K>R go9934: 1/14; hop (other end): 1/20; K>R go1075: 3/4; R>R go9607: 0/20; K>R go1074: 0/18; K>R go1063: 0/15 |
| go9504 Rails 03 - Tanker 05 - Flat down - Small | 60% | **90%** | K>R (rev) go7769 | K>R (rev) go7769: 18/20; hop (other end): 7/20; hop: 0/0 |
| go9522 Wall 02 - Pipe - Small single | 90% | **94%** | K>R go1056 | K>R go1056: 17/18; hop: 18/20; hop (other end): 15/19 |
| go7736 Rails 02 - Pipe 23 - Pole Jam | 95% | **95%** | hop (other end) | hop (other end): 19/20; hop: 18/20; K>R (rev) go1059: 3/16; R>R go9526: 0/18 |
| go8161 Rails 02 - Pipe 03 - Flat - Long (2) | 95% | **95%** | hop | hop: 19/20; K>R go1107: 18/20; hop (other end): 13/15; K>R go1086: 0/13 |
| go8162 Rails 02 - Pipe 03 - Flat - Long (3) | 89% | **95%** | K>R go1050 | K>R go1050: 19/20; hop: 16/20; hop (other end): 3/15; K>R go7776: 2/19; R>R go5642: 3/6; K>R go1046: 0/19; K>R go1072: 0/18 |
| go9525 Wall 02 - Pipe - Small single (2) | 95% | **95%** | hop | hop: 19/20; K>R go1072: 16/19; K>R go7776: 5/17; K>R go1096: 3/16; hop (other end): 0/0; R>R go5642: 0/10 |
| go9723 Rails 02 - Pipe 09 - Up down | 95% | **95%** | K>R go1046 | K>R go1046: 19/20; hop: 13/20; hop (other end): 7/13; R>R go7800: 7/20; R>R go5642: 1/11; K>R go1045: 0/19 |
| go1449 Rails 01 - Thin bar 04 - Flat - Extra lo | 100% | **100%** | hop | hop: 20/20; K>R go1092: 20/20; hop (other end): 0/2; K>R go1039: 0/18; K>R go1073: 0/19 |
| go1450 Rails 01 - Thin bar 04 - Flat - Extra lo | 100% | **100%** | hop | hop: 20/20; K>R go1047: 20/20; hop (other end): 17/19; R>R (rev) go3274: 6/19; K>R go1066: 1/13 |
| go2276 Rails 01 - Thin bar 03 - Flat - Long (1) | 100% | **100%** | K>R go1044 | K>R go1044: 20/20; hop: 19/20; hop (other end): 15/16 |
| go2277 Rails 01 - Thin bar 03 - Flat - Long | 100% | **100%** | R>R go9607 | R>R go9607: 20/20; K>R go1063: 2/15; K>R go1103: 2/18; hop: 0/20; hop (other end): 0/20; K>R go1075: 3/3; K>R go1074: 0/20; K>R go1067: 0/19 |
| go2375 Rails 01 - Thin bar 09 - Up down - Small | 100% | **100%** | hop | hop: 20/20; K>R go1067: 20/20; hop (other end): 10/18; K>R go1063: 1/13; K>R go1095: 0/0 |
| go3120 Rails 02 - Pipe 11 - Rainbow | 100% | **100%** | hop | hop: 20/20; K>R go1045: 20/20; R>R go7800: 20/20; hop (other end): 0/18; K>R go1046: 0/18 |
| go3157 Rails 03 - Tanker 03 - Flat - Long (2) | 95% | **100%** | hop | hop: 20/20; K>R go1069: 19/20; hop (other end): 7/20; R>R (rev) go9654: 0/20 |
| go3158 Rails 03 - Tanker 03 - Flat - Long (1) | 100% | **100%** | hop | hop: 15/15; R>R go3157: 7/14; K>R go7754: 8/16; K>R go1069: 3/16; hop (other end): 0/0 |
| go3159 Rails 03 - Tanker 03 - Flat - Long | 100% | **100%** | hop | hop: 20/20; hop (other end): 12/16; K>R go1089: 0/19 |
| go3160 Rails 03 - Tanker 03 - Flat - Long (3) | 95% | **100%** | K>R go1088 | K>R go1088: 18/18; hop: 18/20; hop (other end): 0/0 |
| go3253 WoodenFeature_DoubleLongFlat (8) | 95% | **100%** | hop | hop: 20/20; K>R go1104: 17/20; hop (other end): 5/7; K>R go1060: 0/18 |
| go3274 Rails 02 - Pipe 23 - Pole Jam - Small | 92% | **100%** | hop | hop: 15/15; hop (other end): 20/20; R>R (rev) go1450: 1/20 |
| go3283 Rails 02 - Pipe 23 - Pole Jam - Small (2 | 85% | **100%** | hop (other end) | hop (other end): 20/20; hop: 0/0; R>R go3456: 0/19 |
| go3446 Rails 02 - Pipe 16 - Machete - Small | 95% | **100%** | hop | hop: 20/20; K>R go1084: 20/20; hop (other end): 0/3; K>R go1065: 0/20 |
| go3450 Rails 02 - Pipe 22 - Single pipe - Small | 79% | **100%** | K>R (rev) go1052 | K>R (rev) go1052: 20/20; K>R (rev) go1090: 15/19; hop: 0/0; hop (other end): 0/2 |
| go3456 Rails 02 - Pipe 22 - Single pipe - Small | 100% | **100%** | hop | hop: 20/20; hop (other end): 20/20; K>R (rev) go1083: 20/20; K>R (rev) go1067: 0/17 |
| go4859 Rails 02 - Pipe 22 - Single pipe | 100% | **100%** | hop (other end) | hop (other end): 20/20; K>R (rev) go9937: 20/20; hop: 0/0 |
| go5641 Rails 02 - Pipe 14 - C (1) | 85% | **100%** | hop | hop: 20/20; K>R go1032: 14/20; hop (other end): 0/0 |
| go5642 Rails 02 - Pipe 14 - C | 100% | **100%** | hop | hop: 20/20; K>R go1096: 20/20; hop (other end): 9/11 |
| go5724 Rails 03 - Tanker 04 - Flat - Extra long | 23% | **100%** | hop | hop: 17/17; hop (other end): 9/14 |
| go5888 Rails 03 - Tanker 06 - Donkey - Small | 100% | **100%** | hop (other end) | hop (other end): 20/20; K>R (rev) go1038: 19/19; K>R (rev) go1093: 2/18; hop: 1/1 |
| go6584 Rails 03 - Tanker 07 - DFD - Small | 100% | **100%** | K>R go1038 | K>R go1038: 20/20; hop: 4/20; K>R go1093: 3/15; hop (other end): 0/0; K>R go1085: 1/1; R>R go7799: 0/18; R>R go9524: 0/20; K>R go1097: 0/20 |
| go6612 Rails 02 - Pipe 16 - Machete | 95% | **100%** | hop | hop: 20/20; K>R go1063: 20/20; K>R go1074: 7/16; hop (other end): 7/20; K>R go1067: 5/17; R>R go9607: 0/20; K>R go1095: 0/0; K>R go1075: 0/2 |
| go7470 Rails 02 - Pipe 12 - Banana - Small | 100% | **100%** | hop (other end) | hop (other end): 20/20; K>R (rev) go1079: 20/20; hop: 0/0 |
| go7731 Rails 02 - Pipe 23 - Pole Jam (1) | 10% | **100%** | hop (other end) | hop (other end): 20/20; K>R (rev) go1098: 19/20; hop: 0/0 |
| go7798 Rails 03 - Tanker 02 - Flat - Medium (1) | 100% | **100%** | hop | hop: 7/7; K>R (rev) go7768: 20/20; hop (other end): 19/20 |
| go7799 Rails 03 - Tanker 02 - Flat - Medium (3) | 100% | **100%** | R>R go9524 | R>R go9524: 20/20; K>R go1093: 18/18; K>R go1038: 1/20; hop: 0/20; hop (other end): 0/0; K>R go1097: 0/18 |
| go7800 Rails 03 - Tanker 02 - Flat - Medium (1) | 100% | **100%** | hop | hop: 19/19; hop (other end): 3/9; K>R go7751: 0/20; K>R go7753: 0/0 |
| go7948 WoodenFeature_FallenTree (2) | 80% | **100%** | hop | hop: 20/20; K>R go7759: 20/20; K>R go7773: 1/20; hop (other end): 0/0 |
| go8136 Rails 01 - Thin bar 07 - Down flat | 100% | **100%** | hop | hop: 20/20; K>R go1066: 20/20; R>R go9522: 12/13; hop (other end): 3/4; K>R go1047: 0/13; R>R (rev) go3274: 0/20 |
| go8158 Rails 02 - Pipe 03 - Flat - Long | 80% | **100%** | hop | hop: 20/20; K>R go7757: 17/20; hop (other end): 5/8; K>R go7770: 0/17; K>R go7749: 0/8 |
| go8159 Rails 02 - Pipe 03 - Flat - Long (1) | 94% | **100%** | R>R go8158 | R>R go8158: 19/19; hop (other end): 5/7; hop: 9/20; K>R go7757: 2/20; K>R go7775: 1/1; K>R go1053: 0/20; R>R go9658: 0/20; K>R go7766: 0/6 |
| go8160 Rails 02 - Pipe 03 - Flat - Long (4) | 100% | **100%** | hop | hop: 20/20; K>R go1035: 13/18; hop (other end): 0/0; K>R go1076: 5/5 |
| go8216 Rails 01 - Thin bar 11 - Rainbow | 100% | **100%** | hop | hop: 20/20; K>R go1097: 20/20; K>R go1093: 1/14; hop (other end): 0/0 |
| go8359 WoodenFeature_FlatDown (2) | 100% | **100%** | hop | hop: 20/20; R>R go8360: 20/20; K>R go1060: 18/20; hop (other end): 6/10; K>R go1104: 0/20 |
| go8360 WoodenFeature_FlatDown (1) | 95% | **100%** | hop | hop: 20/20; K>R go1060: 20/20; hop (other end): 1/5; K>R go1104: 0/16 |
| go8395 Rails 02 - Pipe 11 - Rainbow - Small (3) | 100% | **100%** | K>R go1052 | K>R go1052: 20/20; K>R go1090: 7/8; K>R go1049: 4/16; hop: 0/9; hop (other end): 0/0 |
| go8397 Rails 02 - Pipe 11 - Rainbow - Small (1) | 100% | **100%** | K>R (rev) go1090 | K>R (rev) go1090: 20/20; R>R go3450: 19/19; hop (other end): 18/20; K>R (rev) go1052: 4/16; hop: 0/5 |
| go8400 Rails 02 - Pipe 11 - Rainbow - Small (2) | 100% | **100%** | hop | hop: 9/9; hop (other end): 20/20; K>R (rev) go1048: 20/20; R>R go9583: 10/20 |
| go8401 Rails 02 - Pipe 11 - Rainbow - Small (4) | 100% | **100%** | hop | hop: 20/20; K>R go1049: 20/20; K>R go1052: 16/18; hop (other end): 0/0; K>R go1090: 3/6 |
| go9127 Rails 01 - Thin bar 08 - DFD | 100% | **100%** | hop | hop: 20/20; K>R go1086: 20/20; K>R go1088: 1/18; hop (other end): 1/3; K>R go1107: 0/12 |
| go9195 Rails 01 - Thin bar 06 - Flat down | 100% | **100%** | hop | hop: 20/20; K>R go1105: 20/20; hop (other end): 3/3 |
| go9202 Rails 02 - Pipe 01 - Flat - Short | 100% | **100%** | K>R go1036 | K>R go1036: 20/20; hop: 15/20; hop (other end): 12/20 |
| go9203 Rails 02 - Pipe 01 - Flat - Short (1) | 100% | **100%** | R>R go9202 | R>R go9202: 10/10; K>R go1108: 14/14; K>R go1036: 19/20; hop: 18/20; K>R go7765: 12/15; hop (other end): 3/3 |
| go9204 Rails 02 - Pipe 01 - Flat - Short (2) | 100% | **100%** | R>R go9203 | R>R go9203: 19/19; R>R go9202: 10/10; hop: 18/20; K>R go1036: 18/20; K>R go1108: 11/14; hop (other end): 0/0 |
| go9398 Rails 02 - Pipe 18 - Step down - Small | 100% | **100%** | hop | hop: 20/20; R>R go3157: 15/16; K>R go1081: 15/20; K>R go1034: 1/18; hop (other end): 0/0 |
| go9399 Rails 02 - Pipe 18 - Step down - Small ( | 100% | **100%** | hop (other end) | hop (other end): 20/20; K>R (rev) go1070: 20/20; hop: 17/18; K>R (rev) go1089: 0/19 |
| go9430 Rails 02 - Pipe 10 - Battleship - Small | 100% | **100%** | hop | hop: 9/9; K>R (rev) go1089: 20/20; hop (other end): 19/20; K>R (rev) go1070: 1/18 |
| go9523 Wall 02 - Pipe - Small single (5) | 95% | **100%** | K>R go1054 | K>R go1054: 19/19; hop: 18/20; K>R go1076: 7/19; K>R go1035: 1/18; hop (other end): 0/0; R>R go8160: 0/12 |
| go9524 Wall 02 - Pipe - Small single (1) | 100% | **100%** | hop | hop: 20/20; K>R go1093: 18/18; hop (other end): 3/9 |
| go9526 Wall 02 - Pipe - Small single (3) | 100% | **100%** | K>R (rev) go1068 | K>R (rev) go1068: 20/20; hop (other end): 17/20; R>R (rev) go9655: 16/19; K>R (rev) go1059: 4/16; hop: 0/0 |
| go9583 Rails 02 - Pipe 14 - C - Small | 100% | **100%** | hop | hop: 7/7; hop (other end): 17/20; K>R (rev) go1048: 0/19 |
| go9603 Rails 02 - Pipe 17 - Round donkey - Smal | 100% | **100%** | hop (other end) | hop (other end): 14/14; K>R (rev) go1090: 2/14; K>R (rev) go1052: 1/17; hop: 0/0 |
| go9606 Rails 01 - Thin bar 02 - Flat - Medium | 100% | **100%** | hop | hop: 20/20; K>R go1055: 20/20; K>R go1071: 6/17; hop (other end): 0/10 |
| go9607 Rails 01 - Thin bar 02 - Flat - Medium ( | 95% | **100%** | K>R go1074 | K>R go1074: 20/20; hop: 19/20; hop (other end): 5/13; K>R go1063: 0/19 |
| go9654 Rails 02 - Pipe 02 - Flat - Medium (2) | 95% | **100%** | K>R (rev) go1034 | K>R (rev) go1034: 20/20; hop (other end): 19/20; K>R (rev) go1069: 1/13; hop: 0/0 |
| go9655 Rails 02 - Pipe 02 - Flat - Medium (3) | 100% | **100%** | hop | hop: 20/20; K>R go1059: 18/18; hop (other end): 4/7; R>R (rev) go9526: 0/19 |
| go9656 Rails 02 - Pipe 02 - Flat - Medium (5) | 100% | **100%** | R>R go9204 | R>R go9204: 20/20; R>R go9203: 19/19; R>R go9202: 7/7; K>R go1108: 15/15; K>R go1036: 14/14; hop: 19/20; hop (other end): 0/0 |
| go9657 Rails 02 - Pipe 02 - Flat - Medium (1) | 100% | **100%** | K>R go7748 | K>R go7748: 20/20; hop: 13/20; hop (other end): 0/4; K>R go7770: 0/20; K>R go7757: 0/19; K>R go1053: 0/20 |
| go9658 Rails 02 - Pipe 02 - Flat - Medium | 100% | **100%** | hop | hop: 20/20; K>R go7770: 20/20; K>R go7749: 7/11; K>R go7757: 1/20; hop (other end): 3/4; K>R go7748: 0/20; K>R (rev) go1053: 0/17 |
| go9671 Wall 03 - Pipe - Large double | 95% | **100%** | hop | hop: 20/20; K>R go7762: 15/16; K>R go7754: 15/19; R>R go1280: 2/12; K>R go7767: 1/16; hop (other end): 0/1; K>R go7756: 6/6; R>R go3158: 0/20 |
| go9675 Rails 02 - Pipe 04 - Flat - Extra long | 95% | **100%** | K>R go1061 | K>R go1061: 20/20; hop: 18/20; K>R go1034: 1/18; hop (other end): 0/0; K>R go1081: 0/13; R>R go3157: 0/16 |
| go9721 Rails 02 - Pipe 09 - Up down (1) | 100% | **100%** | hop | hop: 13/13; K>R (rev) go7747: 20/20; hop (other end): 4/20; K>R (rev) go7755: 0/0; K>R (rev) go7761: 0/0 |
| go9722 Rails 02 - Pipe 09 - Up down (2) | 100% | **100%** | hop | hop: 20/20; K>R go1039: 19/19; K>R go1092: 2/18; hop (other end): 0/0; K>R go1073: 0/19 |
| go9747 Rails 02 - Pipe 05 - Flat down | 100% | **100%** | hop (other end) | hop (other end): 20/20; R>R (rev) go6612: 18/20; hop: 0/0; R>R (rev) go2277: 2/5; R>R (rev) go7802: 0/18 |

## Maple: rails under 60% (rails 2 on)

| rail | before | after | best way on |
|---|---|---|---|
| cat42 Rails 04 - Street 06 - DFD donkey (1) | 0% | 0% | hop |
| cat63 Rails 05 - Mailbox 01 - Flat - Short (5) | 0% | 0% | hop |
| cat138 Rails 04 - Street 02 - Flat - Medium | 56% | 56% | hop |

## Petrov: rails under 60% (rails 2 on)

| rail | before | after | best way on |
|---|---|---|---|
| go627 Big Red Ledge (2) | 15% | 33% | K>R go2191 |
| go209 RoofRail | 55% | 80% | K>R go2161 |
