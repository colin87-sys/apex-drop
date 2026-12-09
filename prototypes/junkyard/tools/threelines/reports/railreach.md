# Rail reach: Three Lines

## Second pass: every rail at or near 100% (coin, 9 Dec)

> "Every rail should be 100% success or close to. Make sure if any kicker or snow platform is too low I allow some modification in order for it to launch or allow it to flow to the rail."

### Result (rails 2 on, as in the playable build; 20 bot tries per approach; best approach per rail)

Before and after are measured with the same, fixed bot (see "Bot fixes" below), so the PR 239 numbers here differ from the first pass's.

| Line | Rails | 90%+ (combined branch → PR 239 → now) | 60%+ | Mean best | At 100% |
|---|---|---|---|---|---|
| Peak | 87 | 73 → 83 → **84** | 81 → 86 → **87** | 91% → 98% → **99%** | 46 → 72 → **78** |
| Maple | 25 | 21 → 25 → **25** | 24 → 25 → 25 | 94% → 99% → 99% | 17 → 20 → 20 |
| Petrov | 21 | 16 → 17 → **17** | 19 → 21 → 21 | 89% → 93% → 93% | 12 → 15 → 14 |

Rails still under 90% (combined → PR 239 → now):

| Rail | Best now | Why |
|---|---|---|
| Peak go5887 RailPlacer | 5 → 78 → 78% (K>R off ParkKickFeature08 (119)) | It sits on a billboard's bottom ledge 12.7 m above the snow, with the billboard panel 0.4 m over it. Only a kicker can reach it; the misses are pops timed too late. |
| Peak go720 RailPlacer (2) | 0 → 85 → 85% (hop up its far end) | On a terrace above a 7 m bank. Both ends are reached up a steep climb, and an invisible support block from the pack sits under the rail's end. |
| Peak go790 RailPlacer (1) | 80 → 85 → 85% (hop up its far end) | Same terrace, same support block. |
| Petrov go8703 R8 Pipe P1 | 41 → 65 → 65% | A pipe that climbs 6 m in 10 m; reached by landing off a kicker and turning to its low end. |
| Petrov go627 Big Red Ledge (2) | 65 → 65 → 65% | The stairs handrail go397 crosses 2.7 m in front of its start and takes a third of the hops. |
| Petrov go467 Rail 01 | 67 → 65 → 73% | Its kickers throw riders wide; a hop from the snow catches other rails first. |
| Petrov go2882 R8 Pipe P1 (1) | 76 → 76 → 76% | As go8703. |

Plain pops off every kicker that end on a rail (no tap, no steer): Peak 699 → 714 of about 1760 (40% → 41%) with rails 2 on, 493 → 508 of 1780 (28% → 29%) with rails 2 off. Maple and Petrov are unchanged. No crashes.

### What changed in this pass

**Layout (Peak only)**
- **Battleship bar go9919 (47% → 100%).** ParkKickFeature08 (148) sat on the bar's axis with its lip 1.2 m below the bar's foot and a 1.7 m step up to the deck 1 m past it, so every pop hit the step. A snow run-up now climbs over that kicker from 17 m out to the deck's height (FEEDERS, 3.4 m each side); the kicker is under the snow and the rider rolls onto the deck and the bar. This is the "raise the low kicker so it flows to the rail" fix.

**Engine (Three Lines only, `PARAMS.play`)**
- **Hop at a buried end** (`hopAboveGround`): a hop aims at the first point of the rail that stands 0.15 m clear of the ground, not at its buried foot.
- **A tap takes the rail under the board first** (`rideIntoFirst`, `rideIntoSide`): riding into a low rail that rises out of the snow, a tap takes it before an entry more than 4 m ahead, and waits for it while the tap is held for a kicker's lip. A tap rides into such a rail up to 1.1 m across, up from 0.7 m. Peak's thin bar up the ramp of ParkKickFeature08 (154) now leads into the Moustache bar go9445 (75% → 95 to 100%).
- **A rail under an object** (`underRail`): an object whose underside is within 2 m over the rail a rider is coming down onto no longer knocks them off on the way in (Peak's billboard over RailPlacer go5887).

**Bot fixes (tools only)**
- The hop bot called a rider "stopped" when it read the horizontal velocity, which the engine keeps at 0 on the snow, so any run-in longer than 2 s failed. That alone made Maple's street rails look 0% reachable; they are 95 to 100%.
- Twin rails side by side (Peak's Pipe 11 Rainbow pair, 1.6 m apart) count as one feature: landing on either is getting on it.
- A rail that stands above a kicker's lip is never "rolled into"; the bot pops for it, as anyone would.
- No hop up a wall: an end more than 2.5 m above the snow before it is not a hop approach (the engine allowed a 13 m hop onto the billboard rail).
- Rails ridden either way feed other rails too, and a hop run-in starts after any other rail lying across it.

Not tested on a real phone. All numbers are bot rides.

---

## First pass (PR 239)

coin, 9 Dec: "run through basically every rail and just make sure that there's a way to launch onto it ... a small little hop, or airtime from a kicker that's close by, or even a crazy jump that has big airtime and you've just skipped the kicker that's immediately adjacent to it ... it should accept it as long as the trajectory is in rough accordance."

### What changed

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

### Still weak (rails 2 on)

- **Peak go9919, Battleship thin bar: 47%.** ParkKickFeature08 (148) sits on the rail's axis 5 m before its foot and throws the rider into the back of a 2.5 m spine (Rail shapes Spine 01 (2), go8107) that stands over the rail's first metres. A hop from the snow works about half the time. This needs a layout decision (turn or move that kicker, or the spine), not more snapping.
- **Peak go3450, Pipe 22 Single pipe (1): 25 to 60% depending on the run.** Its low end is buried and it climbs 3.7 m; the only way on is a land-and-turn after ParkKickFeature08 (130), 24 m back and 5 m to the side.
- **Maple cat42 Street 06 DFD donkey (1) and cat63 Mailbox 01: 0%.** Nothing points at them and every run-in from the snow stops short (uphill). Not changed here (Peak was the target); the same run-up feeder would work.
- **Petrov go627 Big Red Ledge (2): 33%**, best off ParkKickFeature08 (122) 35 m back. Not changed.
- Popping a kicker with a rail dead on its line now lands on that rail more often (Peak's Jump Takeoff 03 Small into the tanker: 6 to 15 of 16 plain pops). That is the "trajectory in rough accordance" rule doing what was asked, but it is a change a rider will notice.
- Not tested on a real phone. All numbers are bot rides.

### How it was measured

Every rail of each lane, every way a phone rider could get onto it, 20 bot tries per approach. Approaches: a hop from the snow at either end along the rail; and every kicker or rail whose exit points at some part of the rail (straight on, or a land-and-turn inside a 45 degree cone up to 40 m), either way along the rail, including long airs that skip the kicker next to it. The bot rider has the same phone errors as `connect.mjs` (speed 0.7 to 1.25x the line, 0.10 to 0.25 s lag, steering gain error, wander, aim and tap timing errors). A rail is **reachable** when its best approach connects in 50% of tries or more, **strong** at 60%.

**Before** is the combined branch with PR 236 merged; **after** is this branch. Both are measured with the same bot (this branch's `connect.mjs` and `railreach.mjs`), so the difference is the game, not the bot.

Tools: `node tools/threelines/railreach.mjs peak --rails2`, `node tools/threelines/landsteal.mjs peak --rails2`, `node tools/threelines/connect.mjs peak`.

### Summary

| lane | rails 2 | rails | reachable (50%+) | strong (60%+) | mean best approach | hop from the snow (pooled) | kicker to rail (pooled, every approach) |
|---|---|---|---|---|---|---|---|
| peak | on (combined build) | 87 | 79 → **86** | 79 → **86** | 89% → 96% | 65% → 77% | 47% → 53% |
| maple | on (combined build) | 25 | 23 → **23** | 22 → **22** | 86% → 89% | 69% → 78% | 59% → 63% |
| petrov | on (combined build) | 21 | 20 → **20** | 19 → **20** | 91% → 95% | 44% → 60% | 55% → 60% |
| peak | off (Three Lines link) | 87 | 79 → **83** | 77 → **82** | 85% → 93% | 63% → 75% | 41% → 48% |
| maple | off (Three Lines link) | 25 | 22 → **23** | 22 → **23** | 83% → 88% | 67% → 77% | 53% → 54% |
| petrov | off (Three Lines link) | 21 | 19 → **21** | 19 → **21** | 85% → 90% | 48% → 67% | 38% → 44% |

### Plain landings (does the wider catch steal landings?)

`landsteal.mjs`: every kicker ridden on its own axis with a pop at the lip, holding its heading in the air, never tapping or steering toward a rail (a rider who means to land). Share of those flights that end on a rail:

| lane | rails 2 on: before → after | rails 2 off: before → after |
|---|---|---|
| peak | 38% (673/1753) → 40% (699/1753) | 26% (464/1768) → 28% (493/1768) |
| maple | 44% (68/156) → 44% (68/156) | 28% (44/160) → 28% (44/160) |
| petrov | 32% (233/734) → 33% (239/734) | 20% (145/737) → 21% (154/737) |

No plain landing crashed before or after. The extra rail landings are flights whose line already runs within 1.5 m of a rail, or straight along one (Peak's Jump Takeoff 03 Small into the tanker 4.5 m past its lip: 6 → 15 of 16). A rail 2 m or more off a plain pop's line is not taken.

### Connections (PR 236's pair check, rails 2 off, 40 tries per pair)

| lane | K>R | R>R | K>K | R>K | marked line pairs | pairs under 60% |
|---|---|---|---|---|---|---|
| peak | 80% → 84% | 72% → 83% | 94% → 93% | 84% → 85% | 91% → 95% | 12 → 9 of 77 |
| maple | 89% → 90% | 88% → 86% | 100% → 100% | 100% → 100% | 92% → 92% | 1 → 1 of 11 |
| petrov | 71% → 85% | 57% → 75% | 78% → 77% | 89% → 90% | 85% → 88% | 12 → 9 of 49 |

### Every Peak Park rail (rails 2 on)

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

### Maple: rails under 60% (rails 2 on)

| rail | before | after | best way on |
|---|---|---|---|
| cat42 Rails 04 - Street 06 - DFD donkey (1) | 0% | 0% | hop |
| cat63 Rails 05 - Mailbox 01 - Flat - Short (5) | 0% | 0% | hop |
| cat138 Rails 04 - Street 02 - Flat - Medium | 56% | 56% | hop |

### Petrov: rails under 60% (rails 2 on)

| rail | before | after | best way on |
|---|---|---|---|
| go627 Big Red Ledge (2) | 15% | 33% | K>R go2191 |
| go209 RoofRail | 55% | 80% | K>R go2161 |

---

## Every rail, second pass (rails 2 on)

### peak: 87 rails, 87 reachable (best way on 50 % or more), 87 at 60 % or more

| rail | best way on | best | every approach (OK / A used, why not) |
|---|---|---|---|
| go5887 RailPlacer | K>R (rev) go1094 | 78% | K>R (rev) go1094 3.9/3.4m: 14/18 (over 4, noA 2); hop: 0/0 (stop 20); hop (other end): 0/0 (stop 20) |
| go720 RailPlacer (2) | hop (other end) | 85% | hop (other end): 17/20 (wide 2, miss 1); hop: 0/8 (stop 11, wide 8); K>R (rev) go1051 17.4/16.9m: 0/19 (wide 19, noA 1) |
| go790 RailPlacer (1) | hop (other end) | 85% | hop (other end): 17/20 (wide 2, miss 1); K>R (rev) go1051 16.1/6.9m: 14/18 (wide 3, noA 2); hop: 5/18 (wide 11, stop 2) |
| go7801 Rails 03 - Tanker 02 - Flat - Medi | hop | 90% | hop: 18/20 (wide 2); R (rev)>R go9583 46.7/0.8m: 6/7 (noA 13, over 1); K>R go1035 23.9/0.4m: 15/20 (over 5); R>R go8160 3/2m: 7/15 (over 6, noA 5); hop (other end): 0/20 (miss 18, wide 2); K>R go1076 23.4/3.2m: 0/3 (noA 17, over 3); K>R go1054 13.6/13.1m: 0/17 (wide 17, noA 3) |
| go3160 Rails 03 - Tanker 03 - Flat - Long | K>R go1088 | 94% | K>R go1088 5.5/1.8m: 17/18 (noA 2, over 1); hop: 18/20 (wide 2); hop (other end): 16/20 (miss 4) |
| go1280 Wall 04 - Pipe - Large single (2) | hop | 95% | hop: 19/20 (miss 1); K>R go7754 17/6.5m: 1/19 (over 16, wide 2); hop (other end): 0/0 (stop 20); R (rev)>R (rev) go9671 10.4/8.8m: 0/6 (noA 14, stop 5); K>R go7767 16.7/15.5m: 0/20 (wide 18, over 2) |
| go3283 Rails 02 - Pipe 23 - Pole Jam - Sm | hop (other end) | 95% | hop (other end): 19/20 (wide 1); R>R go3456 18.5/18.2m: 3/20 (over 9, wide 8); hop: 5/5 (respawn 8, stop 7); R (rev)>R go2375 8.5/5.5m: 0/12 (over 12, noA 8); R (rev)>R go6612 13.9/4.2m: 0/4 (noA 16, over 4); R (rev)>R go2277 25.2/13.8m: 0/0 (noA 20); R (rev)>R go7802 26.9/25m: 0/0 (noA 20) |
| go7731 Rails 02 - Pipe 23 - Pole Jam (1) | hop (other end) | 95% | hop (other end): 19/20 (wide 1); K>R (rev) go1098 2.1/0.2m: 19/20 (over 1); hop: 0/0 (stop 20) |
| go8395 Rails 02 - Pipe 11 - Rainbow - Sma | K>R go1052 | 95% | K>R go1052 32.5/0.4m: 19/20 (wide 1); K>R go1090 35.3/4.9m: 11/12 (noA 8, over 1); R (rev)>R go8397 16.1/5m: 16/20 (over 4); K>R go1049 7.4/7.4m: 7/17 (wide 5, over 5); R (rev)>R go3450 6.1/5m: 2/7 (noA 13, wide 5); hop (other end): 3/20 (miss 17); hop: 0/0 (stop 20) |
| go7798 Rails 03 - Tanker 02 - Flat - Medi | hop (other end) | 100% | hop (other end): 20/20; K>R (rev) go7768 4.5/0.2m: 20/20; hop: 19/20 (wide 1) |
| go9504 Rails 03 - Tanker 05 - Flat down - | hop | 100% | hop: 20/20; K>R (rev) go7769 6.1/0m: 20/20; hop (other end): 14/20 (miss 6) |
| go7948 WoodenFeature_FallenTree (2) | hop | 100% | hop: 20/20; K>R go7759 3.6/0.2m: 20/20; K>R go7773 17/16.9m: 3/20 (wide 10, over 7); hop (other end): 0/0 (stop 20) |
| go8158 Rails 02 - Pipe 03 - Flat - Long | hop | 100% | hop: 20/20; R (rev)>R (rev) go8159 4.1/0.1m: 10/10 (noA 10); hop (other end): 16/20 (miss 4); K>R go7757 6.3/0m: 15/20 (over 4, wide 1); R (rev)>R go9657 8.6/5.2m: 0/0 (noA 20); K>R go7770 8.8/7.3m: 0/16 (wide 16, noA 4); K>R go7749 15.5/14.3m: 0/14 (wide 14, noA 6) |
| go8159 Rails 02 - Pipe 03 - Flat - Long ( | R>R go8158 | 100% | R>R go8158 4.1/0.1m: 18/18 (noA 2); hop: 9/20 (miss 7, other 4); hop (other end): 9/20 (miss 11); K>R go7757 25.6/0m: 4/20 (over 16); K>R go7775 8.6/3.6m: 2/2 (noA 18); K>R go1053 11.4/3.9m: 0/20 (over 17, wide 3); R>R go9658 7.4/7.2m: 0/19 (wide 19, noA 1); K>R go7766 12/11.4m: 0/2 (noA 18, wide 2) |
| go9657 Rails 02 - Pipe 02 - Flat - Medium | K>R go7748 | 100% | K>R go7748 10.9/0.3m: 20/20; hop: 0/0 (stop 20); hop (other end): 0/0 (stop 20); K>R go7770 5.2/3.5m: 0/17 (over 11, wide 6); K>R go7757 10.2/8.7m: 0/20 (wide 20); R (rev)>R go8159 15.4/9.8m: 0/4 (noA 16, wide 2); K>R go1053 22/21.9m: 0/18 (wide 17, noA 2) |
| go9658 Rails 02 - Pipe 02 - Flat - Medium | hop | 100% | hop: 20/20; K>R go7770 6.3/0.2m: 20/20; K>R go7749 9.9/7.2m: 9/11 (noA 9, over 1); K>R go7757 11.4/7.2m: 1/20 (wide 19); K>R (rev) go1053 14.4/14.2m: 1/20 (wide 14, over 4); hop (other end): 0/0 (stop 20); K>R go7748 9.5/5.9m: 0/20 (over 11, wide 8); R (rev)>R (rev) go8159 7.5/7.2m: 0/7 (noA 13, wide 6) |
| go4859 Rails 02 - Pipe 22 - Single pipe | hop (other end) | 100% | hop (other end): 20/20; K>R (rev) go9937 2.7/0m: 20/20; hop: 0/0 (stop 20) |
| go2276 Rails 01 - Thin bar 03 - Flat - Lo | K>R go1044 | 100% | K>R go1044 3.8/0.2m: 20/20; hop: 19/20 (wide 1); hop (other end): 14/20 (wide 4, miss 2) |
| go3274 Rails 02 - Pipe 23 - Pole Jam - Sm | hop (other end) | 100% | hop (other end): 20/20; hop: 0/0 (stop 20); R (rev)>R go8161 10.6/9m: 0/18 (wide 15, over 3); R>R (rev) go1450 35.7/7.1m: 0/20 (over 20) |
| go9606 Rails 01 - Thin bar 02 - Flat - Me | hop | 100% | hop: 20/20; K>R go1055 4.9/0.2m: 20/20; K>R go1071 11.3/9.6m: 4/15 (wide 7, noA 5); hop (other end): 0/0 (stop 20) |
| go3276 Rails 02 - Pipe 23 - Pole Jam - Sm | hop (other end) | 100% | hop (other end): 20/20; hop: 6/7 (respawn 8, stop 5); R (rev)>R go9607 8.3/5.6m: 0/5 (noA 15, over 5); R (rev)>R go6612 13.9/4m: 0/1 (noA 19, over 1); R (rev)>R go2277 25.2/5.6m: 0/1 (noA 19, stop 1); R (rev)>R go7802 26.9/16.8m: 0/0 (noA 20) |
| go9607 Rails 01 - Thin bar 02 - Flat - Me | K>R go1074 | 100% | K>R go1074 4.7/0.2m: 20/20; hop: 19/20 (wide 1); R (rev)>R go3276 8/6m: 12/16 (noA 4, wide 3); hop (other end): 0/0 (stop 20); R (rev)>R (rev) go2277 5.1/0m: 0/0 (noA 20); K>R go1063 10/9.7m: 0/14 (wide 14, noA 6); R (rev)>R (rev) go7802 11.5/11.1m: 0/0 (noA 20); R (rev)>R go3283 13.7/13.1m: 0/20 (wide 20) |
| go6612 Rails 02 - Pipe 16 - Machete | hop | 100% | hop: 20/20; K>R go1063 7.4/0.1m: 20/20; R (rev)>R go3276 14.1/3.2m: 17/17 (noA 3); R (rev)>R go3283 14.1/3.5m: 19/19 (noA 1); K>R go1067 11.2/9.9m: 9/20 (wide 11); hop (other end): 7/20 (miss 13); K>R go1074 10.3/9.4m: 4/15 (wide 9, noA 5); R>R go9607 10.8/9.5m: 0/20 (wide 20) |
| go7802 Rails 03 - Tanker 02 - Flat - Medi | K>R go1103 | 100% | K>R go1103 11.5/0.8m: 20/20; hop: 17/20 (miss 3); K>R go1075 11/7m: 2/8 (noA 12, over 4); K>R go9934 49.5/4.7m: 2/11 (noA 9, wide 6); hop (other end): 0/0 (stop 20); R>R go9607 11.2/11.1m: 0/20 (wide 20); K>R go1074 23.3/11.3m: 0/17 (wide 14, over 3); R (rev)>R go3276 26/18.1m: 0/19 (wide 18, over 1) |
| go2277 Rails 01 - Thin bar 03 - Flat - Lo | R>R go9607 | 100% | R>R go9607 5.1/0m: 20/20; hop: 6/20 (other 9, wide 3); R (rev)>R go3276 24.8/6.9m: 6/20 (over 12, wide 2); K>R go1063 18.6/9.7m: 1/15 (wide 10, noA 5); hop (other end): 0/0 (stop 20); K>R go1075 9.2/4.1m: 1/1 (noA 19); K>R go1074 21.6/0.2m: 0/20 (over 20); K>R go1103 11.3/10.4m: 0/16 (over 9, wide 7) |
| go9747 Rails 02 - Pipe 05 - Flat down | hop (other end) | 100% | hop (other end): 20/20; R>R (rev) go6612 40.5/3.8m: 19/20 (over 1); R>R (rev) go7802 49.8/14.6m: 1/17 (over 16, noA 3); hop: 0/0 (stop 20); R>R (rev) go2277 38.9/6m: 3/6 (noA 14, over 3) |
| go9655 Rails 02 - Pipe 02 - Flat - Medium | hop | 100% | hop: 20/20; K>R go1059 3.4/1.4m: 16/16 (noA 4); hop (other end): 16/20 (miss 4); R>R (rev) go9526 26.4/12.3m: 0/20 (over 20) |
| go1281 Wall 04 - Pipe - Large single (1) | K>R go1065 | 100% | K>R go1065 6.5/2.3m: 19/19 (noA 1); hop: 0/0 (stop 20); hop (other end): 0/0 (stop 20) |
| go1282 Wall 04 - Pipe - Large single | K>R (rev) go7753 | 100% | K>R (rev) go7753 9.7/0.4m: 20/20; hop: 19/20 (wide 1); K>R (rev) go7751 11.8/9.7m: 14/15 (noA 5, over 1); R (rev)>R go9723 48.4/10.4m: 4/7 (noA 13, over 3); R (rev)>R go9525 45.1/8.1m: 3/20 (wide 12, over 5); hop (other end): 0/0 (stop 20) |
| go1449 Rails 01 - Thin bar 04 - Flat - Ex | hop | 100% | hop: 20/20; K>R go1092 5.7/0.2m: 20/20; hop (other end): 0/0 (stop 20); K>R go1039 13.7/9.4m: 0/15 (wide 13, noA 5); K>R go1073 20/19.4m: 0/20 (wide 20); R (rev)>R go8384 20.6/19.1m: 0/20 (wide 20) |
| go1450 Rails 01 - Thin bar 04 - Flat - Ex | hop | 100% | hop: 20/20; K>R go1047 3.1/0.1m: 19/20 (wide 1); hop (other end): 17/20 (miss 3); R>R (rev) go3274 36.1/4.8m: 13/20 (over 7); K>R go1066 14.2/12.6m: 0/14 (over 7, wide 7) |
| go2375 Rails 01 - Thin bar 09 - Up down - | hop | 100% | hop: 20/20; K>R go1067 5.8/0.1m: 19/20 (wide 1); R (rev)>R go3283 8.2/5.9m: 18/20 (over 1, wide 1); hop (other end): 14/20 (miss 5, wide 1); K>R go1095 3.1/3.7m: 0/0 (noA 20); K>R go1063 10.2/9.7m: 0/16 (wide 16, noA 4); R (rev)>R go3276 14.1/13m: 0/20 (wide 20) |
| go3120 Rails 02 - Pipe 11 - Rainbow | hop | 100% | hop: 20/20; K>R go1045 4.6/0.2m: 20/20; R>R go7800 41.2/1.8m: 19/20 (over 1); hop (other end): 0/20 (miss 20); K>R go1046 9.6/8.9m: 0/18 (wide 11, over 7) |
| go3157 Rails 03 - Tanker 03 - Flat - Long | hop | 100% | hop: 20/20; K>R go1069 5.3/1.1m: 19/20 (over 1); R (rev)>R (rev) go3158 12.9/9.9m: 2/18 (over 15, noA 2); hop (other end): 0/0 (stop 20); R (rev)>R (rev) go9398 31.4/2m: 0/12 (over 12, noA 8); R (rev)>R (rev) go9675 31.5/12m: 0/0 (noA 20); R>R (rev) go9654 19.4/19.2m: 0/20 (over 19, wide 1) |
| go3158 Rails 03 - Tanker 03 - Flat - Long | hop | 100% | hop: 20/20; hop (other end): 18/20 (miss 1, wide 1); R (rev)>R (rev) go9398 17.1/13.7m: 7/10 (noA 10, over 3); K>R go7754 23.7/18.9m: 8/16 (over 7, noA 4); R>R go3157 12.9/9.9m: 6/16 (over 8, noA 4); K>R go1069 34/8.8m: 7/19 (wide 10, over 2) |
| go3159 Rails 03 - Tanker 03 - Flat - Long | hop | 100% | hop: 20/20; hop (other end): 0/0 (stop 20); K>R go1089 14/13.3m: 0/18 (wide 18, noA 2) |
| go3253 WoodenFeature_DoubleLongFlat (8) | hop | 100% | hop: 20/20; K>R go1104 6.6/0.2m: 20/20; hop (other end): 14/20 (wide 4, miss 2); R (rev)>R (rev) go8359 10/8.6m: 0/2 (noA 18, wide 2); K>R go1060 14.2/8.8m: 0/18 (wide 13, over 5) |
| go3446 Rails 02 - Pipe 16 - Machete - Sma | hop | 100% | hop: 20/20; K>R go1084 6.1/0.2m: 20/20; K>R go1065 16.8/14.8m: 1/19 (over 9, wide 9); hop (other end): 0/0 (stop 20) |
| go3450 Rails 02 - Pipe 22 - Single pipe - | R (rev)>R (rev) go8397 | 100% | R (rev)>R (rev) go8397 7.9/0.1m: 20/20; K>R (rev) go1090 27.1/0m: 20/20; K>R (rev) go1052 24.3/5.4m: 13/18 (over 4, noA 2); hop (other end): 6/20 (miss 14); hop: 0/0 (stop 20) |
| go3456 Rails 02 - Pipe 22 - Single pipe - | hop (other end) | 100% | hop (other end): 20/20; K>R (rev) go1083 2/0.1m: 20/20; hop: 0/0 (stop 20); K>R (rev) go1067 14.8/14.5m: 0/13 (wide 13, noA 7) |
| go5641 Rails 02 - Pipe 14 - C (1) | hop | 100% | hop: 20/20; K>R go1032 9.5/0.8m: 16/20 (over 4); hop (other end): 0/0 (stop 20) |
| go5642 Rails 02 - Pipe 14 - C | hop | 100% | hop: 20/20; K>R go1096 7.6/0.1m: 20/20; hop (other end): 15/20 (miss 2, other 2); R (rev)>R (rev) go9525 10.6/3.1m: 1/14 (over 13, noA 6); R (rev)>R (rev) go8162 22.9/10.3m: 0/3 (noA 17, over 3) |
| go5724 Rails 03 - Tanker 04 - Flat - Extr | hop | 100% | hop: 20/20; hop (other end): 7/20 (wide 13) |
| go5888 Rails 03 - Tanker 06 - Donkey - Sm | hop (other end) | 100% | hop (other end): 20/20; R (rev)>R go6584 2.4/0m: 19/19 (noA 1); K>R (rev) go1038 3.8/0.1m: 17/17 (noA 3); hop: 12/20 (other 7, miss 1); K>R (rev) go1093 15.9/9.3m: 0/19 (over 12, wide 7) |
| go6584 Rails 03 - Tanker 07 - DFD - Small | R (rev)>R go5888 | 100% | R (rev)>R go5888 2.8/0m: 19/19 (noA 1); K>R go1038 20.3/0.1m: 19/19 (noA 1); hop (other end): 18/20 (miss 1, wide 1); K>R go1093 32.4/9.3m: 8/17 (over 5, wide 4); hop: 8/20 (other 12); K>R go1085 3.9/1.2m: 3/3 (noA 17); R>R go7799 10.7/9.7m: 0/20 (over 13, wide 7); R>R go9524 13.1/9.7m: 0/20 (over 14, wide 6) |
| go7470 Rails 02 - Pipe 12 - Banana - Smal | hop (other end) | 100% | hop (other end): 20/20; K>R (rev) go1079 5.4/0.1m: 20/20; hop: 0/0 (stop 20) |
| go7714 Rails 01 - Thin bar 09 - Up down | K>R go7767 | 100% | K>R go7767 6.4/0.2m: 20/20; hop: 19/20 (miss 1); hop (other end): 0/0 (stop 20); K>R go7754 23.6/22.2m: 0/15 (over 14, noA 5) |
| go7736 Rails 02 - Pipe 23 - Pole Jam | hop (other end) | 100% | hop (other end): 20/20; K>R (rev) go1059 10.6/5.9m: 4/18 (wide 11, over 3); hop: 0/0 (stop 20); R>R go9526 26.8/3.2m: 0/20 (over 20) |
| go7799 Rails 03 - Tanker 02 - Flat - Medi | R>R go9524 | 100% | R>R go9524 2.5/0m: 20/20; K>R go1093 19.4/0.4m: 18/18 (noA 2); hop: 3/20 (other 15, wide 2); hop (other end): 0/0 (stop 20); K>R go1038 9.7/9.6m: 0/19 (wide 18, noA 1); K>R go1097 10.3/10.2m: 0/16 (wide 12, noA 4) |
| go7800 Rails 03 - Tanker 02 - Flat - Medi | hop | 100% | hop: 20/20; hop (other end): 0/0 (stop 20); R (rev)>R go1282 21/5.4m: 0/2 (noA 18, wide 2); R (rev)>R (rev) go3120 41.2/1.7m: 0/0 (noA 20); K>R go7751 46.3/0.2m: 0/20 (over 18, wide 2); K>R go7753 46.6/5.8m: 0/0 (noA 20); R (rev)>R (rev) go9723 39/10.5m: 0/8 (noA 12, over 8) |
| go8136 Rails 01 - Thin bar 07 - Down flat | hop | 100% | hop: 20/20; K>R go1066 5.2/0.2m: 20/20; R>R go9522 29.4/25.3m: 8/9 (noA 11, wide 1); hop (other end): 14/20 (miss 5, wide 1); R>R (rev) go3274 44.3/5.9m: 1/20 (over 19); K>R go1047 13.3/12.9m: 0/14 (wide 12, noA 6) |
| go8160 Rails 02 - Pipe 03 - Flat - Long ( | hop | 100% | hop: 20/20; K>R go1035 5.6/1.9m: 19/19 (noA 1); hop (other end): 17/20 (miss 3); R (rev)>R go9583 30/6.5m: 1/7 (noA 13, over 3); R (rev)>R (rev) go7801 3/2m: 0/0 (noA 20); K>R go1076 5.2/1.7m: 6/6 (noA 14); R (rev)>R (rev) go9523 12.7/12.6m: 0/6 (noA 14, over 3) |
| go8161 Rails 02 - Pipe 03 - Flat - Long ( | hop (other end) | 100% | hop (other end): 20/20; hop: 19/20 (miss 1); K>R go1107 8.5/0.1m: 16/20 (over 4); K>R go1086 12.9/12.7m: 0/14 (wide 12, noA 6) |
| go8162 Rails 02 - Pipe 03 - Flat - Long ( | K>R go1050 | 100% | K>R go1050 3.9/2.7m: 19/19 (noA 1); hop: 16/20 (miss 4); R>R go5642 24.9/3m: 8/11 (noA 9, over 3); K>R go7776 49.4/4.2m: 1/18 (over 16, noA 2); hop (other end): 0/0 (stop 20); K>R go1046 14.7/14.5m: 0/19 (wide 17, over 2); K>R go1072 17/15.8m: 0/16 (wide 15, noA 4) |
| go8216 Rails 01 - Thin bar 11 - Rainbow | hop | 100% | hop: 20/20; K>R go1097 3.9/0.3m: 20/20; hop (other end): 16/20 (miss 4); K>R go1093 16.6/10.4m: 0/13 (wide 11, noA 7) |
| go8359 WoodenFeature_FlatDown (2) | hop | 100% | hop: 20/20; R>R go8360 8.1/0.1m: 20/20; K>R go1060 28.5/0.1m: 18/20 (over 2); hop (other end): 13/20 (miss 7); K>R go1104 20.9/8.5m: 0/18 (over 10, wide 8) |
| go8360 WoodenFeature_FlatDown (1) | hop | 100% | hop: 20/20; K>R go1060 12.7/0.1m: 20/20; hop (other end): 0/20 (other 18, miss 2); R (rev)>R (rev) go8359 8.1/0.1m: 2/2 (noA 18); K>R go1104 9/8.5m: 0/16 (wide 16, noA 4) |
| go8384 Rails 01 - Thin bar 01 - Flat - Sh | hop | 100% | hop: 20/20; hop (other end): 19/20 (other 1); R (rev)>R go9445 4.6/0m: 0/0 (noA 20) |
| go8394 Rails 02 - Pipe 11 - Rainbow - Sma | K>R (rev) go7760 | 100% | K>R (rev) go7760 9.1/0.8m: 20/20; hop: 0/0 (stop 20); hop (other end): 0/0 (stop 20) |
| go8397 Rails 02 - Pipe 11 - Rainbow - Sma | hop | 100% | hop: 20/20; hop (other end): 20/20; K>R (rev) go1090 4/0.1m: 20/20; R>R go3450 7.9/0.1m: 20/20; K>R (rev) go1052 5.7/5.5m: 6/14 (wide 7, noA 6); R (rev)>R go8395 16.1/5.1m: 0/3 (noA 17, over 3); R (rev)>R go8401 14.4/13.2m: 0/0 (noA 20) |
| go8399 Rails 02 - Pipe 11 - Rainbow - Sma | K>R (rev) go7760 | 100% | K>R (rev) go7760 9.1/0.8m: 20/20; hop: 0/0 (stop 20); hop (other end): 0/0 (stop 20) |
| go8400 Rails 02 - Pipe 11 - Rainbow - Sma | hop | 100% | hop: 20/20; hop (other end): 20/20; K>R (rev) go1048 3.5/0.1m: 20/20; R>R go9583 16.7/13.9m: 7/20 (over 11, wide 2) |
| go8401 Rails 02 - Pipe 11 - Rainbow - Sma | hop | 100% | hop: 20/20; K>R go1049 4.6/0.2m: 20/20; K>R go1052 30.1/6.8m: 14/17 (noA 3, over 3); K>R go1090 32.9/12.2m: 1/9 (noA 11, over 7); R (rev)>R go8397 13.7/12.3m: 1/20 (over 18, wide 1); hop (other end): 0/0 (stop 20) |
| go9127 Rails 01 - Thin bar 08 - DFD | hop | 100% | hop: 20/20; K>R go1086 5.1/0.1m: 20/20; hop (other end): 16/20 (miss 4); K>R go1088 18.5/15.9m: 2/18 (over 16, noA 2); K>R go1107 13.8/12.9m: 0/15 (over 13, noA 5) |
| go9195 Rails 01 - Thin bar 06 - Flat down | hop | 100% | hop: 20/20; K>R go1105 4.7/0.1m: 20/20; hop (other end): 17/20 (miss 3) |
| go9202 Rails 02 - Pipe 01 - Flat - Short | hop | 100% | hop: 20/20; R (rev)>R (rev) go9203 2/0.5m: 16/16 (noA 4); K>R go1036 5.8/1.1m: 20/20; hop (other end): 10/20 (other 9, wide 1); R (rev)>R (rev) go9204 9.3/2.6m: 1/12 (over 11, noA 8); R (rev)>R (rev) go9656 17.8/4.2m: 0/15 (over 15, noA 5) |
| go9203 Rails 02 - Pipe 01 - Flat - Short  | R>R go9202 | 100% | R>R go9202 2.1/0.2m: 9/9 (noA 11); R (rev)>R (rev) go9204 2.6/0.7m: 13/13 (noA 7); K>R go1108 4/3.1m: 15/15 (noA 5); hop (other end): 19/20 (wide 1); K>R go1036 14.3/1m: 19/20 (over 1); K>R go7765 27.8/26.3m: 12/15 (noA 5, over 2); hop: 15/20 (other 5); R (rev)>R (rev) go9656 9.9/1.2m: 1/17 (over 16, noA 3) |
| go9204 Rails 02 - Pipe 01 - Flat - Short  | R (rev)>R (rev) go9656 | 100% | R (rev)>R (rev) go9656 2.3/0.2m: 19/19 (noA 1); R>R go9203 2.6/0.3m: 19/19 (noA 1); R>R go9202 9.5/1.9m: 8/8 (noA 12); K>R go1108 12.4/2.9m: 17/17 (noA 3); K>R go1036 22.4/2.8m: 15/16 (noA 4, over 1); hop: 18/20 (other 2); hop (other end): 15/20 (miss 3, wide 2) |
| go9398 Rails 02 - Pipe 18 - Step down - S | hop | 100% | hop: 20/20; R>R go3157 30.2/8.8m: 17/18 (noA 2, wide 1); K>R go1081 4.1/0.1m: 18/20 (over 2); hop (other end): 13/20 (miss 7); K>R go1034 22.8/17.6m: 0/16 (wide 16, noA 4) |
| go9399 Rails 02 - Pipe 18 - Step down - S | hop | 100% | hop: 20/20; hop (other end): 20/20; K>R (rev) go1070 4.2/0.1m: 20/20; K>R (rev) go1089 6.8/6.6m: 1/17 (wide 16, noA 3) |
| go9430 Rails 02 - Pipe 10 - Battleship -  | hop | 100% | hop: 20/20; hop (other end): 20/20; K>R (rev) go1089 4.4/0.2m: 20/20; K>R (rev) go1070 9/6.3m: 1/20 (wide 13, over 6); R (rev)>R (rev) go9399 7.8/6.5m: 0/20 (wide 20) |
| go9445 Rails 01 - Thin Bar 12 - Moustache | R (rev)>R go8384 | 100% | R (rev)>R go8384 4.6/0m: 20/20; hop: 19/20 (other 1); K>R go1073 6.2/0.3m: 10/20 (over 10); K>R go1039 13.2/9.7m: 1/19 (wide 12, over 6); hop (other end): 0/0 (stop 20); K>R go1092 19.5/18.8m: 0/19 (wide 19, noA 1) |
| go9522 Wall 02 - Pipe - Small single | K>R go1056 | 100% | K>R go1056 5.5/1.9m: 20/20; hop (other end): 17/20 (wide 3); hop: 16/20 (wide 4); R (rev)>R (rev) go8136 36.4/13.5m: 7/13 (noA 7, over 5) |
| go9523 Wall 02 - Pipe - Small single (5) | hop | 100% | hop: 20/20; K>R go1054 6.8/1.3m: 18/19 (noA 1, over 1); K>R go1076 23.8/11.2m: 9/18 (over 8, noA 2); hop (other end): 0/0 (stop 20); R>R go8160 13/12.3m: 0/11 (wide 11, noA 9); K>R go1035 24.2/14.8m: 0/16 (wide 16, noA 4) |
| go9524 Wall 02 - Pipe - Small single (1) | hop | 100% | hop: 20/20; K>R go1093 4.4/0.4m: 17/17 (noA 3); hop (other end): 4/20 (other 9, miss 5); R (rev)>R (rev) go7799 3.1/0m: 0/2 (noA 18, over 1); R (rev)>R (rev) go6584 13.1/9.7m: 0/20 (wide 20) |
| go9525 Wall 02 - Pipe - Small single (2) | hop | 100% | hop: 20/20; K>R go1072 4.3/4.1m: 14/15 (noA 5, wide 1); hop (other end): 18/20 (miss 2); K>R go7776 35.2/0.1m: 8/17 (over 8, noA 3); K>R go1096 32/15m: 5/18 (over 7, wide 6); R>R go5642 9.2/6.2m: 0/10 (noA 10, wide 8) |
| go9526 Wall 02 - Pipe - Small single (3) | hop | 100% | hop: 20/20; K>R (rev) go1068 2.7/2m: 18/19 (noA 1, over 1); K>R (rev) go1059 42.8/8.3m: 16/19 (over 2, noA 1); hop (other end): 16/20 (wide 3, miss 1); R>R (rev) go9655 28.1/7.6m: 14/20 (over 4, wide 2); R (rev)>R (rev) go7736 22.6/14.7m: 7/19 (over 12, noA 1) |
| go9583 Rails 02 - Pipe 14 - C - Small | hop | 100% | hop: 20/20; hop (other end): 14/20 (miss 5, wide 1); R (rev)>R (rev) go8400 17.3/13.1m: 0/20 (over 20); R (rev)>R go8160 26.7/15.1m: 0/0 (noA 20); K>R (rev) go1048 36.2/13m: 0/18 (over 18, noA 2); R (rev)>R go7801 44.9/13.1m: 0/0 (noA 20) |
| go9603 Rails 02 - Pipe 17 - Round donkey  | hop (other end) | 100% | hop (other end): 20/20; hop: 12/18 (wide 6, respawn 1); K>R (rev) go1090 22.3/21.2m: 1/16 (wide 8, over 7); K>R (rev) go1052 26.3/25.4m: 1/19 (wide 14, over 4) |
| go9654 Rails 02 - Pipe 02 - Flat - Medium | hop | 100% | hop: 20/20; K>R (rev) go1034 4.6/0.7m: 20/20; hop (other end): 19/20 (wide 1); K>R (rev) go1069 30.5/23.4m: 2/15 (wide 13, noA 5); R (rev)>R go9675 4.1/3.8m: 0/0 (noA 20) |
| go9656 Rails 02 - Pipe 02 - Flat - Medium | R>R go9204 | 100% | R>R go9204 2.6/0.1m: 20/20; R>R go9203 9.7/2.1m: 19/19 (noA 1); R>R go9202 17.3/5.9m: 10/10 (noA 10); K>R go1108 20.9/5m: 14/14 (noA 6); K>R go1036 30.3/6.7m: 17/18 (noA 2, over 1); hop (other end): 15/20 (miss 5); hop: 10/20 (other 10) |
| go9671 Wall 03 - Pipe - Large double | hop | 100% | hop: 20/20; K>R go7762 14/1.7m: 18/18 (noA 2); K>R go7754 38.5/2.3m: 16/17 (noA 3, wide 1); K>R go7767 27.1/24.3m: 4/18 (wide 9, over 5); R>R go1280 9.8/8.8m: 1/17 (over 14, noA 3); hop (other end): 0/0 (stop 20); K>R go7756 6.3/3.9m: 6/6 (noA 14); R>R go3158 12.3/12.1m: 0/20 (wide 20) |
| go9675 Rails 02 - Pipe 04 - Flat - Extra  | K>R go1061 | 100% | K>R go1061 4.9/0.8m: 20/20; R (rev)>R go9654 4.7/3m: 20/20; hop: 18/20 (miss 2); R>R go3157 25.5/22.1m: 1/19 (over 18, noA 1); hop (other end): 0/0 (stop 20); K>R go1034 20.5/3.7m: 0/14 (over 14, noA 6); K>R go1081 14.8/13.9m: 0/12 (over 9, noA 8) |
| go9721 Rails 02 - Pipe 09 - Up down (1) | K>R (rev) go7747 | 100% | K>R (rev) go7747 9/0.2m: 20/20; hop: 19/20 (miss 1); hop (other end): 11/20 (miss 8, wide 1); K>R (rev) go7755 9/8.9m: 0/0 (noA 20); K>R (rev) go7761 10.8/9.2m: 0/0 (noA 20) |
| go9722 Rails 02 - Pipe 09 - Up down (2) | hop | 100% | hop: 20/20; K>R go1039 4.2/0.1m: 18/18 (noA 2); hop (other end): 5/20 (miss 13, wide 2); K>R go1092 9.1/9m: 2/18 (wide 16, noA 2); K>R go1073 10.2/10.1m: 0/19 (wide 19, noA 1) |
| go9723 Rails 02 - Pipe 09 - Up down | K>R go1046 | 100% | K>R go1046 5.6/0.2m: 20/20; hop: 13/20 (miss 7); R>R go5642 26.1/17.9m: 4/7 (noA 13, over 2); R>R go7800 39/10.5m: 4/19 (over 15, noA 1); hop (other end): 0/0 (stop 20); K>R go1045 9.8/8.5m: 0/20 (wide 13, over 7) |
| go9919 Rails 01 - Thin bar 10 - Battleshi | hop | 100% | hop: 20/20; K>R go1041 5.3/0.1m: 18/20 (over 2); hop (other end): 0/0 (stop 20) |

### maple: 25 rails, 25 reachable (best way on 50 % or more), 25 at 60 % or more

| rail | best way on | best | every approach (OK / A used, why not) |
|---|---|---|---|
| cat149 Rails 05 - Mailbox 06 - C - small  | hop | 95% | hop: 19/20 (wide 1); hop (other end): 18/20 (wide 1, miss 1); R (rev)>R (rev) cat113 34.7/14.9m: 3/19 (over 16, noA 1); K>R (rev) cat25 49.3/15m: 1/15 (over 14, noA 5); R>R (rev) cat123 49.7/5.5m: 0/20 (over 19, wide 1) |
| cat49 Rails 05 - Mailbox 06 - C | hop | 95% | hop: 19/20 (wide 1); hop (other end): 17/20 (miss 2, wide 1); R (rev)>R (rev) cat156 10/2.9m: 2/17 (over 15, noA 3); R>R (rev) cat64 43.2/13.7m: 1/20 (over 19) |
| cat54 Rails 02 - Pipe 22 - Single pipe - | hop (other end) | 95% | hop (other end): 19/20 (wide 1); hop: 0/0 (stop 20); R (rev)>R cat62 34.8/0m: 0/10 (noA 10, over 10); R (rev)>R cat133 41.2/0m: 0/20 (over 20); R (rev)>R cat70 15/14.5m: 0/7 (noA 13, over 7); R (rev)>R cat44 28.3/10.4m: 0/19 (over 19, noA 1); R (rev)>R cat72 34.5/8.8m: 0/16 (over 16, noA 4) |
| cat70 Rails 02 - Pipe 12 - Banana | hop (other end) | 95% | hop (other end): 19/20 (wide 1); hop: 16/20 (wide 4); R (rev)>R (rev) cat72 7/5.7m: 0/19 (over 19, noA 1); R (rev)>R (rev) cat62 14.5/14.5m: 0/12 (over 10, noA 8); R (rev)>R cat54 14.8/14.5m: 0/9 (noA 11, over 6); R (rev)>R (rev) cat133 15.5/14.5m: 0/19 (over 18, wide 1) |
| cat133 Rails 04 - Street 02 - Flat - Medi | hop (other end) | 95% | hop (other end): 19/20 (wide 1); R (rev)>R cat54 41.2/0m: 11/12 (noA 8, over 1); R>R cat62 2.1/0m: 12/19 (over 7, noA 1); R>R cat70 14.8/14.5m: 1/12 (wide 10, noA 8); hop: 0/20 (other 20) |
| cat138 Rails 04 - Street 02 - Flat - Medi | hop | 100% | hop: 20/20; hop (other end): 19/20 (wide 1); R (rev)>R (rev) cat134 10.9/7m: 0/20 (over 14, wide 6) |
| cat136 Rails 04 - Street 02 - Flat - Medi | hop | 100% | hop: 20/20; R (rev)>R (rev) cat134 2.3/0m: 20/20; R>R cat138 5.9/3.5m: 19/19 (noA 1); hop (other end): 5/20 (other 15) |
| cat134 Rails 04 - Street 02 - Flat - Medi | hop (other end) | 100% | hop (other end): 20/20; R>R cat136 2.3/0m: 20/20; hop: 0/20 (other 20) |
| cat41 Rails 04 - Street 06 - DFD donkey  | hop | 100% | hop: 20/20; hop (other end): 17/20 (miss 2, wide 1) |
| cat42 Rails 04 - Street 06 - DFD donkey  | hop | 100% | hop: 20/20; hop (other end): 18/20 (miss 2) |
| cat108 Rails 04 - Street 04 - Rooftop | hop | 100% | hop: 20/20; R (rev)>R cat138 5.9/4.9m: 20/20; hop (other end): 19/20 (miss 1) |
| cat123 Rails 05 - Mailbox 02 - Flat - Lon | hop (other end) | 100% | hop (other end): 20/20; R>R cat58 3/0m: 16/16 (noA 4); K>R cat24 20.5/0.1m: 19/20 (over 1); K>R cat33 2.6/3.2m: 16/17 (noA 3, wide 1); hop: 11/20 (other 9); R>R (rev) cat149 48/14.1m: 7/20 (over 13) |
| cat58 Rails 05 - Mailbox 03 - DFD - smal | R (rev)>R (rev) cat123 | 100% | R (rev)>R (rev) cat123 2.4/0m: 16/16 (noA 4); K>R cat24 4.6/0.1m: 20/20; hop: 19/20 (wide 1); hop (other end): 12/20 (other 8) |
| cat155 Rails 05 - Mailbox 02 - Flat - Lon | hop | 100% | hop: 20/20; K>R cat104 11.1/0.1m: 20/20; hop (other end): 19/20 (miss 1); K>R cat186 25.2/24.9m: 6/9 (noA 11, over 2) |
| cat156 Rails 05 - Mailbox 02 - Flat - Lon | hop | 100% | hop: 20/20; hop (other end): 19/20 (wide 1); R>R cat49 9.8/3.5m: 8/15 (noA 5, wide 5) |
| cat77 Rails 01 - Thin bar 03 - Flat - Lo | hop | 100% | hop: 20/20; K>R cat32 4.1/1.3m: 20/20; R>R (rev) cat113 13.7/12.2m: 17/20 (over 3); R>R (rev) cat127 5.5/4.5m: 7/11 (noA 9, over 3); hop (other end): 6/20 (wide 11, miss 2) |
| cat132 Rails 02 - Pipe 19 - Elbow - Small | hop | 100% | hop: 20/20; hop (other end): 20/20; R>R (rev) cat149 46.1/0.5m: 5/20 (over 15); K>R cat24 20.1/15.8m: 3/20 (wide 12, over 5); K>R cat32 25.1/23m: 1/18 (wide 15, noA 2); R>R (rev) cat113 12.8/12.5m: 0/19 (over 16, wide 3); R>R cat58 13.1/12.7m: 0/15 (wide 15, noA 5) |
| cat137 Rails 04 - Street 02 - Flat - Medi | hop | 100% | hop: 20/20; hop (other end): 0/0 (stop 20); K>R cat24 19.3/14.3m: 0/15 (wide 11, noA 5) |
| cat127 Wall 04 - Pipe - Large single (1) | R>R (rev) cat77 | 100% | R>R (rev) cat77 3/3.3m: 20/20; K>R (rev) cat34 6.1/0.2m: 19/20 (over 1); K>R (rev) cat32 21.4/1.9m: 7/18 (over 8, wide 3); hop: 0/0 (stop 20); hop (other end): 0/0 (stop 20) |
| cat113 Rails 02 - Pipe 02 - Flat - Medium | hop | 100% | hop: 20/20; hop (other end): 20/20; K>R (rev) cat25 3.6/0m: 20/20; K>R (rev) cat32 32/12.1m: 11/17 (over 5, noA 3); R>R cat149 36/11.5m: 7/20 (over 13); R>R (rev) cat132 9.3/7.6m: 0/20 (wide 20); K>R (rev) cat34 14.7/12.1m: 0/18 (wide 11, over 7); R>R (rev) cat77 15.1/14.4m: 0/20 (wide 20) |
| cat72 Rails 04 - Street 03 - Flat - Long | hop | 100% | hop: 20/20; R (rev)>R cat54 34.5/8.8m: 9/9 (noA 11); hop (other end): 18/20 (wide 2); R>R cat70 6.8/5.7m: 0/8 (noA 12, wide 6) |
| cat62 Boxes 01 - FBox 01 - Flat - Short  | hop | 100% | hop: 20/20; R (rev)>R (rev) cat133 2/0m: 16/16 (noA 4); R (rev)>R cat54 34.8/0m: 12/12 (noA 8); hop (other end): 2/20 (miss 9, other 8) |
| cat44 Rails 05 - Mailbox 07 - Banana - S | hop (other end) | 100% | hop (other end): 20/20; hop: 12/20 (wide 7, miss 1); R (rev)>R cat54 28.3/10.3m: 1/9 (noA 11, over 8) |
| cat64 Rails 05 - Mailbox 01 - Flat - Sho | hop (other end) | 100% | hop (other end): 20/20; R>R cat63 2.3/0m: 20/20; hop: 15/20 (other 5) |
| cat63 Rails 05 - Mailbox 01 - Flat - Sho | hop | 100% | hop: 20/20; R (rev)>R (rev) cat64 2.3/0m: 19/19 (noA 1); hop (other end): 9/20 (other 11) |

### petrov: 21 rails, 21 reachable (best way on 50 % or more), 21 at 60 % or more

| rail | best way on | best | every approach (OK / A used, why not) |
|---|---|---|---|
| go8703 R8 - Pipe - P1 | K>R (rev) go2203 | 65% | K>R (rev) go2203 27.3/8.8m: 11/17 (over 6, noA 3); K>R (rev) go2143 23.6/11m: 12/19 (over 7, noA 1); hop (other end): 11/20 (wide 6, other 2); K>R (rev) go2136 20.3/19.5m: 6/17 (over 10, noA 3); K>R (rev) go2181 24/23.7m: 2/10 (noA 10, wide 6); R>R (rev) go625 31.8/13.6m: 1/20 (over 18, wide 1); hop: 0/0 (stop 20); R (rev)>R (rev) go2882 47.2/14.2m: 0/20 (over 18, wide 2) |
| go627 Big Red Ledge (2) | hop | 65% | hop: 13/20 (other 7); K>R go2191 34.7/5.5m: 8/17 (over 4, wide 4); K>R go2199 16.2/11.3m: 6/18 (over 9, wide 3); hop (other end): 4/20 (wide 14, miss 1); R>R go1642 8.2/7.7m: 2/19 (wide 17, noA 1); K>R go2090 13.7/2.6m: 0/18 (over 18, noA 2); K>R go2160 21.4/7.6m: 0/11 (wide 10, noA 9); R>R go625 28.7/4.8m: 0/20 (over 19, stop 1) |
| go467 Rail 01 | K>R go2160 | 73% | K>R go2160 3.3/0.4m: 8/11 (noA 9, wide 3); hop: 13/20 (wide 4, other 3); K>R go2191 14.7/1.7m: 12/20 (wide 6, over 2); K>R go2194 22.2/18.3m: 6/12 (noA 8, over 4); hop (other end): 8/20 (other 7, wide 5); K>R go2199 5.2/3.6m: 7/20 (over 12, wide 1); K>R go2074 13.7/13m: 4/12 (noA 8, wide 6); R (rev)>R (rev) go627 17/1.5m: 0/1 (noA 19, wide 1) |
| go2882 R8 - Pipe - P1 (1) | K>R (rev) go2163 | 76% | K>R (rev) go2163 36.5/1.5m: 13/17 (over 4, noA 3); hop (other end): 14/20 (wide 4, miss 2); R (rev)>R go351 43.7/10.8m: 1/19 (over 13, stop 5); hop: 0/0 (stop 20); R (rev)>R go397 40.7/4.5m: 0/9 (noA 11, over 9); R (rev)>R go8693 30.8/10.8m: 0/7 (noA 13, stop 5); R>R (rev) go209 18/17.7m: 0/13 (wide 12, noA 7); K>R (rev) go2161 42.1/11.2m: 0/20 (wide 11, over 9) |
| go209 RoofRail | K>R go2161 | 90% | K>R go2161 7.6/0.1m: 18/20 (over 1, wide 1); hop: 0/0 (stop 20); hop (other end): 0/0 (stop 20); R (rev)>R (rev) go625 18.4/6.9m: 0/5 (noA 15, over 5); R>R (rev) go2882 17.6/17.3m: 0/20 (over 13, wide 7); K>R go2146 27.2/26.8m: 0/18 (wide 16, noA 2) |
| go1721 Flat pipe (8) | K>R go2111 | 95% | K>R go2111 15/0.5m: 19/20 (wide 1); hop: 0/0 (stop 20); hop (other end): 0/0 (stop 20); K>R go2129 12.1/7.7m: 0/18 (wide 15, over 3) |
| go227 Red Ledge 02 | hop | 95% | hop: 19/20 (other 1); hop (other end): 17/20 (miss 2, wide 1); K>R go2184 28.1/25.6m: 12/15 (noA 5, over 3); R (rev)>R (rev) go2464 34.8/1.4m: 0/0 (noA 20) |
| go2466 LONG_Triple_Pipes (1) | K>R go2077 | 100% | K>R go2077 6.8/0.4m: 20/20; hop: 16/20 (miss 3, wide 1); hop (other end): 0/0 (stop 20) |
| go3712 Stair ledge | R>R go2881 | 100% | R>R go2881 6.2/0m: 20/20; K>R go2129 21.2/1.6m: 18/18 (noA 2); hop (other end): 19/20 (wide 1); K>R go2111 24.3/8.5m: 12/17 (wide 5, noA 3); hop: 13/20 (other 6, wide 1); K>R go2088 11.8/9.2m: 2/20 (wide 15, over 3); K>R go2126 7.1/2.7m: 2/2 (noA 18) |
| go2881 WallRAIL (2) | hop | 100% | hop: 20/20; K>R go2129 3.2/0.2m: 18/18 (noA 2); K>R go2107 45.3/11.5m: 8/9 (noA 11, wide 1); R (rev)>R (rev) go3712 6.2/0m: 17/20 (over 3); hop (other end): 8/20 (other 6, miss 6); K>R go2111 8.7/7.8m: 5/18 (wide 12, noA 2) |
| go625 WallSlider | K>R go2200 | 100% | K>R go2200 2.1/0.2m: 20/20; hop: 19/20 (wide 1); hop (other end): 9/20 (wide 5, miss 4); R>R go209 18.2/7.4m: 3/9 (noA 11, over 6); R (rev)>R (rev) go467 18.7/17.1m: 1/8 (noA 12, over 4); R (rev)>R (rev) go397 11.2/10.4m: 1/10 (noA 10, over 9); R (rev)>R (rev) go1642 15.2/13.7m: 0/1 (noA 19, over 1); R>R (rev) go8703 31.4/14.4m: 0/14 (over 14, noA 6) |
| go397 Stairs - Y shape | K>R (rev) go2199 | 100% | K>R (rev) go2199 14.8/5.8m: 18/18 (noA 2); hop: 19/20 (other 1); K>R go2090 4.5/0.7m: 18/20 (over 1, wide 1); R>R go625 15.2/1m: 13/20 (over 7); K>R go2143 44.8/0.2m: 13/20 (over 7); R>R (rev) go1642 5.6/3.4m: 10/19 (over 9, noA 1); R>R (rev) go467 2.4/1.6m: 1/10 (noA 10, over 9); hop (other end): 0/20 (wide 16, miss 4) |
| go1151 Garden Stairs - Flat down flat to  | hop | 100% | hop: 20/20; K>R go2169 2.8/1.4m: 20/20; R>R go3700 32.2/10.8m: 20/20; K>R go2085 46.6/10.5m: 14/14 (noA 6); hop (other end): 18/20 (miss 2); K>R go2147 14.9/14.5m: 11/14 (noA 6, over 2); R (rev)>R (rev) go1611 30.2/0.5m: 5/9 (noA 11, over 4); K>R go2184 18.2/15.8m: 0/18 (wide 17, noA 2) |
| go1611 Garden Stairs - Flat down (3) | hop | 100% | hop: 20/20; K>R go2121 2.8/2.4m: 20/20; R>R go1151 29.1/8m: 19/20 (over 1); hop (other end): 0/0 (stop 20); R (rev)>R (rev) go4192 38/0.3m: 0/0 (noA 20); K>R go2091 15.3/14.1m: 0/15 (wide 9, over 6) |
| go4192 Garden Stairs - Flat down flat to  | hop | 100% | hop: 20/20; K>R go2118 3.4/2.7m: 20/20; R>R go1611 37.9/2.8m: 20/20; K>R go2151 7.5/6.1m: 8/11 (noA 9, over 2); hop (other end): 0/0 (stop 20) |
| go2464 LONG_Triple_Pipes (2) | hop | 100% | hop: 20/20; K>R go2127 6.9/0.6m: 17/18 (noA 2, over 1); R>R go227 34.6/4.1m: 18/20 (over 1, wide 1); hop (other end): 0/0 (stop 20) |
| go8693 Rail08 - Pipe (2) | hop | 100% | hop: 20/20; K>R go2181 3.8/0.5m: 19/19 (noA 1); K>R go2136 5.4/3.7m: 15/15 (noA 5); hop (other end): 16/20 (other 3, miss 1); R (rev)>R go2882 31.5/8.4m: 15/20 (over 4, wide 1); R (rev)>R (rev) go351 2.3/0m: 8/16 (stop 7, noA 4); K>R go2203 22.7/16.5m: 0/19 (wide 19, noA 1) |
| go1642 Big Red Ledge (1) | K>R go2160 | 100% | K>R go2160 2.4/3.1m: 9/9 (noA 11); K>R go2191 14.2/1.8m: 15/18 (wide 3, noA 2); hop: 16/20 (other 3, wide 1); K>R go2194 23/21.7m: 3/9 (noA 11, wide 6); K>R go2074 17.9/16.8m: 5/19 (wide 12, over 2); hop (other end): 0/20 (other 20); R (rev)>R (rev) go627 11.8/0.5m: 1/2 (noA 18, wide 1); K>R go2200 28/16.4m: 0/19 (wide 19, noA 1) |
| go351 Rail08 - Pipe - Longer | R>R go8693 | 100% | R>R go8693 2.3/0m: 20/20; K>R go2156 4.2/4.2m: 8/8 (noA 12); K>R go2181 16.7/1.5m: 18/18 (noA 2); K>R go2136 18.2/2.3m: 14/14 (noA 6); R (rev)>R go2882 44.4/7.5m: 18/19 (over 1, noA 1); hop (other end): 12/20 (miss 8); K>R go2203 31.7/12.7m: 5/15 (over 10, noA 5); hop: 6/20 (other 14) |
| go317 Stair ledge | hop | 100% | hop: 20/20; R (rev)>R (rev) go3700 2.2/0m: 18/18 (noA 2); K>R go2130 2.7/0.3m: 19/20 (over 1); hop (other end): 17/20 (other 2, wide 1); K>R (rev) go3112 36.6/8.9m: 1/2 (noA 18, over 1); R (rev)>R (rev) go1151 48.2/4.3m: 0/20 (over 20) |
| go3700 Stair ledge | hop (other end) | 100% | hop (other end): 20/20; R>R go317 2.2/0m: 20/20; K>R go2130 16.3/1.3m: 20/20; hop: 14/20 (other 6); R (rev)>R (rev) go1151 34/0.3m: 1/19 (over 18, noA 1); K>R (rev) go3112 21.9/11.9m: 0/4 (noA 16, over 4) |