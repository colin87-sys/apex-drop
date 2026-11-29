# Phases 0 to 2: what shipped and how it measures

Everything is behind `?bots=2` (remembered in localStorage; `?bots=1` turns it off). With `bots=1` the game is unchanged: the legacy test replays four races bit-identically to `main`.

## What `?bots=2` turns on

- **Bot brain v2** (`src/sim/bots/brain.js`, `roster.js`). Bots use the player's speed formula (`src/sim/pace.js`), surface synergy, Nitro drain and regen, APEX, perfect-swap, slipstream and landing values. Vehicle choice is the HUD cue (`src/sim/recommend.js`) with a skill-based lookahead (0 to 20 m) and reaction time (1.2 s to 0.15 s). Mistakes (sketchy landings, missed features, 0.85 s wipeouts) come from `hash32(seed, bot, feature)`. Bots keep racing while you are down.
- **Field**: 4 named rivals (KAI, ZARA, REX, NOVA by default; the ladder arrives in phase 4), 10 contenders, 25 midpack, 24 filler in a 64 field (4 / 6 / 11 / 10 in 32; solo is the 4 rivals). Named rivals wear their signature outfit set.
- **Finish line** after 3 biome cycles (10,080 m). "FINAL STRETCH" at 80%. A 6 s run-out after you cross, then results.
- **C2**: in a race, a wipeout with no shields left costs about 2 s instead of ending the run. `?race=endless` keeps today's endless rules.
- **Results**: place, time, margin (PHOTO FINISH / CLEAN WIN / DOMINANT), gaps, top 10, which named rivals you beat, Drop Points (placement + style) and one next goal. Drop Points add XP (x4).
- **HUD**: a progress bar with you, the four rivals and the leader (a thin strip on phones).

Test knobs (not remembered): `?rivals=pip,bruno,mika,juno` picks the rivals, `?botskill=0.8` scales every bot's skill (0.5 to 1).

## Harness (`node tools/bots/race-sim.mjs`)

Same scripted players as `race-baseline.mjs`, now racing to the finish line. 10 seeds, shields held. Full output in `race-sim-*.txt`.

| 64 riders | Today's bots (`--bots 1`, same finish) | Bots v2 |
|---|---|---|
| racer wins | 10 / 10 | 6 / 10 |
| racer winning margin (median) | 9.5 s | 1.5 s |
| racer losses | none | 2nd to 4th, by 0.3 to 1.6 s |
| racer first leads at (median) | 39% of the distance | 34% |
| lead changes (median) | 4 | 8.5 |
| swapper (cue, no Nitro) place | 11.5 | 60.5 |
| cruiser (board only, no Nitro) place | 24 | 64 |

32 riders: racer wins 4 / 10, median margin 1.4 s. Solo (4 rivals): racer wins 6 / 10.

Bot behaviour (racer runs, 64 riders):

| Tier | Wrong vehicle in open freeride | Longest stretch on synergy < 0.8 | Wipeouts per race | Nitro uptime |
|---|---|---|---|---|
| Rivals | 0% | 0 s | 1.1 | 71 to 79% |
| Contenders | 0% | 0 s | 0.7 | 68% |
| Midpack | 13% | 3.6 s | 1.3 | 57% |
| Filler | 20% | 3.8 s | 1.5 | 46% |

Today's bots ride a vehicle the biome doesn't list 42% of the time. "Wrong" here means neither optimal for the biome nor the HUD cue for the next stretch, so an on-cue early swap before a chasm doesn't count. Midpack and filler errors are the deliberate, short freeride mistakes from the plan (5.4).

The racer's Nitro uptime is 79%; a bot with `nitroIQ = 1` (VEGA) measures 80%, so the gauge income is calibrated (`BOT_TUNING.incomeScale = 1.0`).

Cost: 0.02 to 0.06 ms per tick for 63 bots in node (budget 0.12).

## Tests (`tests/bots.test.mjs`)

B1 (no bot above the cap the player would have in its state, checked every tick against `paceTarget` plus logged player-mirrored kicks), B2, B3, B9, B11, field composition, finish line and results, beatable-but-close (racer wins 1 to 4 of 5 seeds, every result within 10 s), C2, Endless unchanged, bots race while you are down.

## Not done yet (later phases)

- B5 "first lead at 55% or later" is not met (34%). It needs the director's pack groups and effort offset (phase 3).
- A player who never uses Nitro now finishes near the back (swapper 60th of 64, it was 11th). Phase 4's Rider Rating is meant to ease the field for them; `?botskill=` is the stopgap.
- Name tags, intro cards, gap readout, duels and contact styles (REX blocking) are phase 3.
- Bot feature encounters are simulated along the course rather than snapped to the meshes you see, so a bot can hop or wipe out where no kicker is drawn. Snapping to PR #7's `course.jumps` is the natural next step once it lands.
