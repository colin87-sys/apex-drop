# Shredders "THE YARD" gameplay video: measured feature pacing

Date: 2026-12-02. Source: `YTDown.com_YouTube_Media_XuhrO37lFJE_Shredders-THE-YARD-Gameplay-Tour_002_720p.mp4` (9:58.8, 1280x720, 60 fps). Companion to `RESEARCH-shredders.md`; this file replaces that doc's "EST" Shredders numbers with measured ones.

## Headline numbers

- 81 real feature hits (46 jumps, 35 jibs) plus 4 minor hops, in 469.5 s of active riding: **one feature every 5.8 s**.
- **Time share: lip 8%, rail/box 15%, air 27%, riding between features 50%.**
- Park kicker: **lip 1.08 s, air 2.45 s** (lip is about 45% of the air time). Rail: **2.1 s median grind**, 30% of rails are 2.75-3.7 s, only 3 of 24 are under 1.5 s.
- **Gap inside a set (landing to next lip/pop): 2.65 s median.** Breather between sets: 5.5 s median.
- The owner's read is right on both counts: features are long and readable (1 s lips, 2 s rails), and half the clock is spent riding between them.

## Method and confidence

- Frames sampled with ffmpeg: 1 fps contact sheets for the whole video, then 10 fps sheets for all gameplay (77-588 s), 15-60 fps close-ups for ambiguous features. Event times are read to the nearest 0.05-0.1 s. **Timing error: about +/-0.1 s per event**; "lip start" (where the snow visibly turns up into the transition) is a judgment call, +/-0.15 s.
- Speed: the game shows a km/h readout bottom-right. I read it at 2 Hz for all gameplay. It freezes while airborne, so the frozen value is the takeoff speed. Rails update normally.
- Sizes in metres are **speed x time**, not measured off the image: rail length = mean HUD speed x grind time; lip length = mean of in/out speed x lip time; jump "flown" distance = 0.9 x takeoff speed x air time (0.9 allows for the takeoff angle). Treat as +/-25-30%. Rider-scale cross-check: on the big kicker in frame 02 the lip is about 3.3 rider-heights wide, so about 6 m.
- "Flown" distance is takeoff to touchdown along the ground and includes long downhill landings. It is not table length. Shredders jumps are much bigger than real park jumps; copy the seconds, not the metres.
- Lined-up approach (rider straight, feature centred) was only timed on a sample of 8 features: 1.0-2.1 s before lip/pop contact, median about 1.45 s. Per-feature approach times are not in the log; the log's "gap" is landing to next lip/pop contact, which contains the approach.
- One player, free-roaming and choosing lines for tricks. Not a race line. Set structure below reflects the park layout plus this player's choices.

### Excluded segments

| Time | What |
|---|---|
| 0:00-0:16 | Intro montage clips |
| 0:16-0:23 | Title sign |
| 0:23-1:13 | Drone flyover of the park (frame 01 is from here) |
| 1:13-1:17 | Loading screen |
| 2:37, 3:58.7, 4:41.5, 5:55.6, 6:52.7, 8:11.5 | Hard cuts: rider brakes to a stop, video cuts to a new start point. Stops and standing starts are excluded from the time budget |
| 9:48+ | Outro logo |

No slow-motion or replays in the gameplay. Seven continuous runs were analysed: 1:18-2:34, 2:39-3:56, 4:00-4:38, 4:41-5:45, 5:56-6:49, 6:53-8:07, 8:14-9:44.

## 1. Summary per feature type

Median (range), seconds. "Gap after" = this feature's landing to the next feature's lip/pop contact.

| Feature type | n | Lip/ramp time | Air time | Grind time | Gap after | Est. size (m) |
|---|---|---|---|---|---|---|
| Park kicker, small (air < 1.6 s) | 2 | 0.65 | 0.98 (0.95-1.00) | - | 1.35 (1.10-1.60) | ramp ~11, flown ~15 |
| Park kicker, medium (air 1.6-2.6 s) | 13 | 1.10 (0.75-1.35) | 2.30 (1.60-2.55) | - | 2.45 (1.65-5.15) | ramp ~21 (13-27), flown ~34 (20-45) |
| Park kicker, large (air >= 2.6 s) | 9 | 1.05 (0.75-1.35) | 3.20 (2.70-4.05) | - | 2.80 (1.85-3.60) | ramp ~25 (15-41), flown ~55 (34-87) |
| **All park kickers** | 24 | **1.08 (0.65-1.35)** | **2.45 (0.95-4.05)** | - | 2.40 (1.10-5.15) | ramp ~21, flown ~40 |
| Natural kicker / snow mound | 5 | 0.75 (0.70-0.95) | 2.25 (1.60-2.65) | - | 2.65 (1.90-3.65) | ramp ~13, flown ~37 |
| Hip / bank | 7 | 0.75 (0.30-1.10) | 1.85 (1.25-2.85) | - | 4.00 (3.05-7.90) | ramp ~12, flown ~22 |
| Halfpipe hit | 4 | ~0.65 up the wall | 2.07 (2.00-2.10) | - | wall to wall 2.0 | lip speed 53-56 km/h |
| Gap / drop (stairs, cliff, roof; mostly no built lip) | 6 | 0 (0.6 when off a bank) | 1.80 (0.50-2.15) | - | 1.70 (1.50-5.10) | flown ~22 (7-30) |
| Minor hop (roller, pillow) | 4 | 0 | 0.60 (0.40-0.75) | - | - | - |
| Rail, short (< 1.5 s) | 3 | - | - | 0.80 (0.75-1.15) | 2.65 | ~9 (7-9) |
| Rail, standard (1.5-2.5 s) | 14 | - | - | 1.98 (1.50-2.45) | 2.92 (0.65-4.00) | ~20 (16-24) |
| Rail, long (>= 2.5 s) | 7 | - | - | 3.30 (2.75-3.70) | 2.50 (1.30-6.55) | ~33 (27-42) |
| **All rails** | 24 | - | - | **2.08 (0.75-3.70)** | 2.75 (0.65-6.55) | ~21 (7-42) |
| Box | 5 | - | - | 1.60 (1.35-1.95) | 2.80 (2.45-2.90) | ~16 (13-23) |
| Ledge / hubba | 4 | - | - | 1.50 (1.10-2.10) | 1.20 (0.75-3.60) | ~20 (9-25) |
| Wallride | 2 | - | - | 1.23 (0.80-1.65) | 2.65 | ~12 |
| **All jibs** | 35 | - | pop-on 0.10, pop-off 0.35 (0.05-1.55) | **1.90 (0.75-3.70)** | 2.75 | ~20 |

Notes:
- Speeds: park kickers are entered at 78 km/h median (62-135) and left at 66 km/h (51-88); the lip scrubs about 20% of speed. Rails are ridden at 38 km/h median (24-53). Shredders rails are slow, which is why a 2 s rail is only about 20 m.
- Rail kinds seen: flat, down, flat-down, single kink, multi-kink (3.7 s, frame 06), curved bowl-rim rail (3.4 s), tube rails, stair handrails. No rainbow rail was hit in this video.
- 7 of 35 jibs end in a step-down air of 0.8-1.55 s (rail then drop), which is how the game gets air out of a jib line without adding a kicker.
- The single 4.05 s air (big kicker D1) follows a 5.1 s steep in-run that builds speed to 137 km/h. Long air is paid for with a long run-in.

## 2. Per-beat share and set structure

### Time budget (469.5 s of active riding)

| Beat | Seconds | Share | Range across the 7 runs |
|---|---|---|---|
| On lips / ramps | 37.4 | **8%** | 5-11% |
| On rails / boxes / ledges | 69.8 | **15%** | 9-20% |
| In the air | 126.9 | **27%** | 18-36% |
| of which jump air | 104.5 | 22% | |
| of which pop-on / pop-off around jibs | 22.4 | 5% | |
| Riding between features | 235.5 | **50%** | 44-58% |

- Contact time on features (lip + rail, 23%) is nearly equal to air time (27%). That balance is what reads as "not snap snap snap".
- About half of the riding time (roughly 1.45 s x 81 features, a quarter of the clock) is the lined-up approach. The other half is landing recovery, carving and traversing. That second half is the spacing to cut.
- Jump-heavy runs (3, 5): lip 9-11%, air 35%, rail 9-10%. Jib-heavy runs (2, 6): rail 19-20%, air 18-22%, lip 5-7%.

### Gaps (landing to next lip/pop contact), minor hops ignored, n = 74

- Median 2.73 s. 65% are 3.0 s or less; 23% are 3.0-4.5 s; 12% (9 gaps) are 4.5-7.9 s.
- By pair: jump to jump 2.47 s, rail to rail 2.90 s, jump to rail 2.95 s, rail to jump 2.63 s.
- Beat length, one feature's start to the next feature's start: median 5.8 s (2.0-11.4).

### Sets

Treating any gap of 4.5 s or more as a breather: sets of **4-8 features, median 6**, then a 4.5-7.9 s ride (median 5.5 s). Within a set the gap is **2.65 s median (0.65-4.3)**.

Purpose-built lines seen in the video:

| Line | Features | Gaps inside the line (s) |
|---|---|---|
| Kicker line K (1:28) | 3 kickers, air 2.45 / 3.2 / 2.7 | 1.70, 1.85 |
| Kicker line A (4:03) | 3 kickers, air 2.5 / 2.45 / 2.8 | 2.05, 2.55 |
| Big line B (6:17), frames 02 and 03 | 5 kickers, air 2.7 / 3.2 / 3.25 / 2.95 / 2.1 | 3.40, 2.15, 2.40, 3.60 |
| Kicker line C (7:39), frame 04 | 4 kickers, air 2.25 / 2.45 / 2.3 / 2.3 | 1.65, 1.75, 2.35 |
| Big mountain line D (8:22) | 3 kickers, air 4.05 / 3.4 / 2.55 | 2.80, 2.35 |
| Halfpipe (5:09) | 1 carve + 4 aired wall hits, air about 2.05 each | 2.0 wall to wall |
| Rail garden (6:56), frames 05 and 07 | 7 jibs in a row, 1.15-3.3 s each | 2.95, 2.45, 1.65, 2.65, 3.15, 2.90 |
| Village rails (9:10), frame 06 | rail, rail, rail, kicker, box, kicker | 2.90, 3.45, 2.70, 2.90, 2.80 |
| Plaza (4:21) | 3 rails back to back, then stair gap, then hip | 0.65, 1.40, 2.75, 1.70 |

- Jump lines: gap median 2.35 s (1.65-3.60, n = 13). At 75-95 km/h that is about 50-60 m of landing, flat and in-run between jumps.
- Rail gardens: gap median 2.8 s. At about 38 km/h that is about 30 m between rails.
- The tightest lines (K and C, 1.65-1.85 s between kickers) still read cleanly: the rider lands, rides straight, and is on the next lip. Those are the proof that Shredders-size features work at a much tighter spacing than the park average.
- Sets are homogeneous: a line is all kickers or all jibs. Mixing only happens in the village sections.

## 3. Timestamped log of every feature hit

Times are video time (m:ss.ss). For jumps: "Start" = lip/ramp contact start, "Takeoff / on" = takeoff. For jibs: "Start" = pop, "Takeoff / on" = board on rail, "Off" = leaves rail. Air for jibs is pop-on + pop-off. Speed is HUD km/h (in>takeoff for jumps, mean for jibs). Gap = landing to next feature's start; blank at the end of a run.

| # | Run | Feature | Class | Start | Takeoff / on | Off | Land | Lip s | Air s | Grind s | Gap s | km/h | Est. m |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | Natural side hit | minor hop, - | - | 1:20.30 | - | 1:21.00 | 0.00 | 0.70 | - | 1.70 | 63>63 | flown ~11 |
| 2 | 1 | Natural mound kicker | natural kicker, small | 1:22.70 | 1:23.40 | - | 1:25.00 | 0.70 | 1.60 | - | 3.60 | 50>48 | flown ~19 |
| 3 | 1 | Park kicker K1 (red lines) | park kicker, medium | 1:28.60 | 1:29.45 | - | 1:31.90 | 0.85 | 2.45 | - | 1.70 | 81>71 | flown ~43 |
| 4 | 1 | Park kicker K2 (step-down) | park kicker, large | 1:33.60 | 1:34.35 | - | 1:37.55 | 0.75 | 3.20 | - | 1.85 | 76>69 | flown ~55 |
| 5 | 1 | Park kicker K3 (over cabin) | park kicker, large | 1:39.40 | 1:40.30 | - | 1:43.00 | 0.90 | 2.70 | - | 3.55 | 105>88 | flown ~59 |
| 6 | 1 | Stair-set gap (ollie) | gap/drop (no built lip), small | - | 1:46.55 | - | 1:47.05 | 0.00 | 0.50 | - | 1.50 | 55>55 | flown ~7 |
| 7 | 1 | Stair handrail (down) | rail | 1:48.55 | 1:48.70 | 1:50.45 | 1:51.00 | - | 0.15+0.55 | 1.75 | 2.40 | ~40 | length ~19 |
| 8 | 1 | Wallride (angled concrete) | wallride | 1:53.40 | 1:53.50 | 1:55.15 | 1:55.60 | - | 0.10+0.45 | 1.65 | 3.25 | ~32 | length ~15 |
| 9 | 1 | Down ledge along stairs | ledge | 1:58.85 | 1:59.00 | 2:01.10 | 2:01.30 | - | 0.15+0.20 | 2.10 | 3.60 | ~43 | length ~25 |
| 10 | 1 | Kicker to chalet roof | park kicker, small | 2:04.90 | 2:05.55 | - | 2:06.50 | 0.65 | 0.95 | - | 1.60 | 70>61 | flown ~14 |
| 11 | 1 | Wall-top ledge | ledge | 2:08.10 | 2:08.20 | 2:09.55 | 2:09.60 | - | 0.10+0.05 | 1.35 | 0.75 | ~25 | length ~9 |
| 12 | 1 | Flat box + step-down | box | 2:10.35 | 2:10.45 | 2:11.95 | 2:13.20 | - | 0.10+1.25 | 1.50 | 2.65 | ~30 | length ~12 |
| 13 | 1 | Steel flat-down rail | rail | 2:15.85 | 2:16.00 | 2:17.90 | 2:18.40 | - | 0.15+0.50 | 1.90 | 2.40 | ~45 | length ~24 |
| 14 | 1 | Small park kicker (red lines) | park kicker, small | 2:20.80 | 2:21.45 | - | 2:22.45 | 0.65 | 1.00 | - | 1.10 | 62>60 | flown ~15 |
| 15 | 1 | Short steel rail + step-down | rail | 2:23.55 | 2:23.75 | 2:24.50 | 2:26.05 | - | 0.20+1.55 | 0.75 | 5.55 | ~35 | length ~7 |
| 16 | 1 | Concrete ledge (gap-on) | ledge | 2:31.60 | 2:32.40 | 2:34.05 | 2:34.10 | - | 0.80+0.05 | 1.65 |  | ~53 | length ~24 |
| 17 | 2 | Natural kicker | natural kicker, medium | 2:42.60 | 2:43.35 | - | 2:45.55 | 0.75 | 2.20 | - | 3.65 | 68>55 | flown ~30 |
| 18 | 2 | Natural kicker | natural kicker, large | 2:49.20 | 2:50.15 | - | 2:52.80 | 0.95 | 2.65 | - | 1.90 | 83>64 | flown ~42 |
| 19 | 2 | Pillow hop | minor hop, - | - | 2:54.70 | - | 2:55.20 | 0.00 | 0.50 | - | 5.40 | 77>77 | flown ~10 |
| 20 | 2 | Kicker | natural kicker, medium | 3:00.60 | 3:01.35 | - | 3:03.60 | 0.75 | 2.25 | - | 2.00 | 82>66 | flown ~37 |
| 21 | 2 | Snow bank by building | hip/bank, medium | 3:05.60 | 3:06.35 | - | 3:08.40 | 0.75 | 2.05 | - | 7.10 | 69>53 | flown ~27 |
| 22 | 2 | Down ledge / hubba | ledge | 3:15.50 | 3:15.60 | 3:16.70 | 3:16.80 | - | 0.10+0.10 | 1.10 | 1.20 | ~50 | length ~15 |
| 23 | 2 | Bank beside concrete wall | hip/bank, medium | 3:18.00 | 3:18.60 | - | 3:20.45 | 0.60 | 1.85 | - | 3.65 | 39>25 | flown ~12 |
| 24 | 2 | Stair handrail (down) | rail | 3:24.10 | 3:24.20 | 3:26.60 | 3:26.70 | - | 0.10+0.10 | 2.40 | 4.00 | ~30 | length ~20 |
| 25 | 2 | Stair down rail | rail | 3:30.70 | 3:30.80 | 3:32.90 | 3:33.00 | - | 0.10+0.10 | 2.10 | 3.60 | ~32 | length ~19 |
| 26 | 2 | Long curved rail (bowl rim) | rail | 3:36.60 | 3:36.75 | 3:40.15 | 3:40.20 | - | 0.15+0.05 | 3.40 | 1.30 | ~35 | length ~33 |
| 27 | 2 | Bowl wall air | hip/bank, small | 3:41.50 | 3:41.80 | - | 3:43.30 | 0.30 | 1.50 | - | 4.30 | 37>37 | flown ~14 |
| 28 | 2 | Wide wood box | box | 3:47.60 | 3:47.70 | 3:49.60 | 3:49.70 | - | 0.10+0.10 | 1.90 | 2.90 | ~44 | length ~23 |
| 29 | 2 | Long rail between benches | rail | 3:52.60 | 3:52.70 | 3:56.30 | 3:56.40 | - | 0.10+0.10 | 3.60 |  | ~42 | length ~42 |
| 30 | 3 | Drop-in roll hop | minor hop, - | - | 4:00.85 | - | 4:01.25 | 0.00 | 0.40 | - | 2.05 | 49>49 | flown ~5 |
| 31 | 3 | Park kicker A1 | park kicker, medium | 4:03.30 | 4:04.05 | - | 4:06.55 | 0.75 | 2.50 | - | 2.05 | 78>68 | flown ~42 |
| 32 | 3 | Park kicker A2 | park kicker, medium | 4:08.60 | 4:09.40 | - | 4:11.85 | 0.80 | 2.45 | - | 2.55 | 80>66 | flown ~40 |
| 33 | 3 | Park kicker A3 | park kicker, large | 4:14.40 | 4:15.65 | - | 4:18.45 | 1.25 | 2.80 | - | 2.95 | 95>73 | flown ~51 |
| 34 | 3 | Rail over sports court | rail | 4:21.40 | 4:21.50 | 4:23.05 | 4:23.40 | - | 0.10+0.35 | 1.55 | 0.65 | ~40 | length ~17 |
| 35 | 3 | Short stair rail | rail | 4:24.05 | 4:24.15 | 4:24.95 | 4:25.10 | - | 0.10+0.15 | 0.80 | 1.40 | ~41 | length ~9 |
| 36 | 3 | Flat rail (black) | rail | 4:26.50 | 4:26.60 | 4:28.10 | 4:28.20 | - | 0.10+0.10 | 1.50 | 2.75 | ~48 | length ~20 |
| 37 | 3 | Stair gap (ollie) | gap/drop (no built lip), medium | - | 4:30.95 | - | 4:32.60 | 0.00 | 1.65 | - | 1.70 | 45>45 | flown ~19 |
| 38 | 3 | Bank/hip step-down | hip/bank, large | 4:34.30 | 4:35.05 | - | 4:37.90 | 0.75 | 2.85 | - |  | 66>52 | flown ~37 |
| 39 | 4 | Long flat rail (pink posts) | rail | 4:43.40 | 4:43.50 | 4:46.75 | 4:46.95 | - | 0.10+0.20 | 3.25 | 2.55 | ~37 | length ~33 |
| 40 | 4 | Park kicker (pink) | park kicker, medium | 4:49.50 | 4:50.65 | - | 4:52.95 | 1.15 | 2.30 | - | 2.75 | 74>59 | flown ~34 |
| 41 | 4 | Wallride panel + air out | wallride | 4:55.70 | 4:55.80 | 4:56.60 | 4:58.15 | - | 0.10+1.55 | 0.80 | 2.05 | ~46 | length ~10 |
| 42 | 4 | Hip/bank | hip/bank, medium | 5:00.20 | 5:00.85 | - | 5:02.80 | 0.65 | 1.95 | - | 7.90 | 59>46 | flown ~22 |
| 43 | 4 | Halfpipe hit 2 | halfpipe hit, medium | 5:10.70 | 5:11.30 | - | 5:13.40 | 0.60 | 2.10 | - | 1.35 | 65>53 | flown ~28 |
| 44 | 4 | Halfpipe hit 3 | halfpipe hit, medium | 5:14.75 | 5:15.40 | - | 5:17.45 | 0.65 | 2.05 | - | 1.40 | 65>53 | flown ~27 |
| 45 | 4 | Halfpipe hit 4 | halfpipe hit, medium | 5:18.85 | 5:19.50 | - | 5:21.50 | 0.65 | 2.00 | - | 1.35 | 66>54 | flown ~27 |
| 46 | 4 | Halfpipe hit 5 | halfpipe hit, medium | 5:22.85 | 5:23.50 | - | 5:25.60 | 0.65 | 2.10 | - | 3.60 | 68>56 | flown ~29 |
| 47 | 4 | Hip side hit | hip/bank, small | 5:29.20 | 5:30.00 | - | 5:31.35 | 0.80 | 1.35 | - | 3.05 | 75>65 | flown ~22 |
| 48 | 4 | Long steel rail + step-down | rail | 5:34.40 | 5:34.65 | 5:37.40 | 5:38.90 | - | 0.25+1.50 | 2.75 | 2.40 | ~35 | length ~27 |
| 49 | 4 | Park kicker (pink) | park kicker, medium | 5:41.30 | 5:42.55 | - | 5:45.00 | 1.25 | 2.45 | - |  | 77>65 | flown ~40 |
| 50 | 5 | Pink flat-down box + step-down | box | 5:59.70 | 5:59.80 | 6:01.15 | 6:02.50 | - | 0.10+1.35 | 1.35 | 2.45 | ~42 | length ~16 |
| 51 | 5 | Steel rail beside stair box | rail | 6:04.95 | 6:05.10 | 6:06.75 | 6:07.60 | - | 0.15+0.85 | 1.65 | 2.95 | ~48 | length ~22 |
| 52 | 5 | Down rail (gap-on) | rail | 6:10.55 | 6:11.50 | 6:13.20 | 6:14.00 | - | 0.95+0.80 | 1.70 | 3.40 | ~43 | length ~20 |
| 53 | 5 | Park kicker B1 | park kicker, large | 6:17.40 | 6:18.40 | - | 6:21.10 | 1.00 | 2.70 | - | 3.40 | 75>51 | flown ~34 |
| 54 | 5 | Park kicker B2 | park kicker, large | 6:24.50 | 6:25.65 | - | 6:28.85 | 1.15 | 3.20 | - | 2.15 | 91>67 | flown ~54 |
| 55 | 5 | Park kicker B3 | park kicker, large | 6:31.00 | 6:32.35 | - | 6:35.60 | 1.35 | 3.25 | - | 2.40 | 94>70 | flown ~57 |
| 56 | 5 | Park kicker B4 | park kicker, large | 6:38.00 | 6:39.05 | - | 6:42.00 | 1.05 | 2.95 | - | 3.60 | 95>71 | flown ~52 |
| 57 | 5 | Park kicker B5 | park kicker, medium | 6:45.60 | 6:46.65 | - | 6:48.75 | 1.05 | 2.10 | - |  | 89>60 | flown ~32 |
| 58 | 6 | Teal tube rail (down) | rail | 6:56.10 | 6:56.20 | 6:57.85 | 6:58.00 | - | 0.10+0.15 | 1.65 | 2.95 | ~38 | length ~17 |
| 59 | 6 | Orange flat-down rail | rail | 7:00.95 | 7:01.10 | 7:03.85 | 7:04.40 | - | 0.15+0.55 | 2.75 | 2.45 | ~38 | length ~29 |
| 60 | 6 | Yellow rail (A-frame side) | rail | 7:06.85 | 7:07.00 | 7:09.05 | 7:09.20 | - | 0.15+0.15 | 2.05 | 1.65 | ~32 | length ~18 |
| 61 | 6 | Yellow kinked rail | rail | 7:10.85 | 7:11.00 | 7:12.15 | 7:12.60 | - | 0.15+0.45 | 1.15 | 2.65 | ~28 | length ~9 |
| 62 | 6 | Pink tube rail (flat-down) | rail | 7:15.25 | 7:15.40 | 7:17.45 | 7:17.90 | - | 0.15+0.45 | 2.05 | 3.15 | ~40 | length ~23 |
| 63 | 6 | Teal-sided long box | box | 7:21.05 | 7:21.15 | 7:22.75 | 7:23.10 | - | 0.10+0.35 | 1.60 | 2.90 | ~32 | length ~14 |
| 64 | 6 | Yellow tube rail (long flat) | rail | 7:26.00 | 7:26.20 | 7:29.50 | 7:29.70 | - | 0.20+0.20 | 3.30 | 6.55 | ~38 | length ~35 |
| 65 | 6 | Knuckle / roll-over drop | gap/drop (no built lip), small | - | 7:36.25 | - | 7:37.65 | 0.00 | 1.40 | - | 1.55 | 37>37 | flown ~13 |
| 66 | 6 | Park kicker C1 | park kicker, medium | 7:39.20 | 7:40.30 | - | 7:42.55 | 1.10 | 2.25 | - | 1.65 | 68>55 | flown ~31 |
| 67 | 6 | Park kicker C2 | park kicker, medium | 7:44.20 | 7:45.30 | - | 7:47.75 | 1.10 | 2.45 | - | 1.75 | 72>59 | flown ~36 |
| 68 | 6 | Park kicker C3 | park kicker, medium | 7:49.50 | 7:50.65 | - | 7:52.95 | 1.15 | 2.30 | - | 2.35 | 75>58 | flown ~33 |
| 69 | 6 | Park kicker C4 (hip) | park kicker, medium | 7:55.30 | 7:56.45 | - | 7:58.75 | 1.15 | 2.30 | - | 5.15 | 76>56 | flown ~32 |
| 70 | 6 | Wall/stair gap off bank | gap off bank, medium | 8:03.90 | 8:04.50 | - | 8:06.50 | 0.60 | 2.00 | - |  | 70>59 | flown ~30 |
| 71 | 7 | Cliff drop | gap/drop (no built lip), medium | - | 8:14.95 | - | 8:17.10 | 0.00 | 2.15 | - | 5.10 | 51>51 | flown ~27 |
| 72 | 7 | Big kicker D1 | park kicker, large | 8:22.20 | 8:23.55 | - | 8:27.60 | 1.35 | 4.05 | - | 2.80 | 135>86 | flown ~87 |
| 73 | 7 | Big kicker D2 | park kicker, large | 8:30.40 | 8:31.45 | - | 8:34.85 | 1.05 | 3.40 | - | 2.35 | 107>79 | flown ~67 |
| 74 | 7 | Kicker/hip D3 | park kicker, medium | 8:37.20 | 8:38.40 | - | 8:40.95 | 1.20 | 2.55 | - | 4.55 | 90>70 | flown ~45 |
| 75 | 7 | Natural mound | natural kicker, medium | 8:45.50 | 8:46.20 | - | 8:48.75 | 0.70 | 2.55 | - | 2.65 | 69>60 | flown ~38 |
| 76 | 7 | Chalet roof gap | gap off bank, medium | 8:51.40 | 8:52.00 | - | 8:53.95 | 0.60 | 1.95 | - | 2.65 | 60>51 | flown ~25 |
| 77 | 7 | Hip/bank | hip/bank, small | 8:56.60 | 8:57.70 | - | 8:58.95 | 1.10 | 1.25 | - | 3.70 | 47>36 | flown ~11 |
| 78 | 7 | Down rail (grey tube) | rail | 9:02.65 | 9:02.75 | 9:05.10 | 9:05.40 | - | 0.10+0.30 | 2.35 | 3.10 | ~35 | length ~23 |
| 79 | 7 | Roller hop | minor hop, - | - | 9:08.50 | - | 9:09.25 | 0.00 | 0.75 | - | 1.05 | 41>41 | flown ~8 |
| 80 | 7 | Long blue rail | rail | 9:10.30 | 9:10.45 | 9:12.90 | 9:13.30 | - | 0.15+0.40 | 2.45 | 2.90 | ~24 | length ~16 |
| 81 | 7 | Orange multi-kink rail | rail | 9:16.20 | 9:16.40 | 9:20.10 | 9:20.85 | - | 0.20+0.75 | 3.70 | 3.45 | ~36 | length ~37 |
| 82 | 7 | Blue rail on posts | rail | 9:24.30 | 9:24.40 | 9:26.70 | 9:26.90 | - | 0.10+0.20 | 2.30 | 2.70 | ~38 | length ~24 |
| 83 | 7 | Small park kicker (red lines) | park kicker, medium | 9:29.60 | 9:30.40 | - | 9:32.00 | 0.80 | 1.60 | - | 2.90 | 63>51 | flown ~20 |
| 84 | 7 | Wide box (red sides) | box | 9:34.90 | 9:35.00 | 9:36.95 | 9:37.40 | - | 0.10+0.45 | 1.95 | 2.80 | ~42 | length ~23 |
| 85 | 7 | Park kicker | park kicker, medium | 9:40.20 | 9:41.55 | - | 9:43.80 | 1.35 | 2.25 | - |  | 70>51 | flown ~29 |

Lined-up approach sample (rider straight and feature centred, to lip/pop contact): kicker A2 1.2 s, kicker B2 2.1 s, pink kicker (4:49) 1.4 s, small kicker (9:29) 1.6 s, long steel rail (5:34) 1.6 s, orange rail (7:01) 1.1 s, yellow tube rail (7:26) 1.5 s, blue rail (9:24) 1.4 s.

## 4. Representative frames

All in `shredders-frames/`, full 1280x720 PNG.

| File | Shows |
|---|---|
| ![overview](shredders-frames/01-park-overview-drone_0m36.png) `01-park-overview-drone_0m36.png` | Drone view of a jump line; shows how much slope sits between features |
| ![lip](shredders-frames/02-lip-big-kicker-B3_6m31.5.png) `02-lip-big-kicker-B3_6m31.5.png` | Rider mid-way up the lip of big kicker B3 at 89 km/h. This lip lasts 1.35 s; it is about 6 m wide |
| ![jump line](shredders-frames/03-jump-line-B-in-air_6m27.6.png) `03-jump-line-B-in-air_6m27.6.png` | In the air off B2 (3.2 s air) with the landing and the next kicker visible: a set of jumps |
| ![approach](shredders-frames/04-jump-line-C-approach_7m43.6.png) `04-jump-line-C-approach_7m43.6.png` | Landing run-out into kicker C2 with another feature beside it; 1.65 s gap, the tightest jump spacing in the video |
| ![long rail](shredders-frames/05-long-rail-yellow-tube_7m27.6.png) `05-long-rail-yellow-tube_7m27.6.png` | Long yellow tube rail, 3.3 s grind, about 35 m |
| ![kink rail](shredders-frames/06-multi-kink-rail-orange_9m18.3.png) `06-multi-kink-rail-orange_9m18.3.png` | Orange multi-kink rail, 3.7 s grind, the longest in the video |
| ![rail garden](shredders-frames/07-rail-garden-yellow-rail_7m07.6.png) `07-rail-garden-yellow-rail_7m07.6.png` | Rail garden: 2.05 s rail with the next jib 1.65 s away |
| ![bench rail](shredders-frames/08-long-rail-benches_3m53.5.png) `08-long-rail-benches_3m53.5.png` | 3.6 s street rail between benches |

## 5. What APEX DROP should copy

Copy Shredders' time on each feature. Do not copy its spacing, and do not copy its metres.

| Beat | Shredders measured | APEX DROP target | Why |
|---|---|---|---|
| Lip / ramp, medium and large kicker | 1.08 s (0.75-1.35) | **0.9-1.1 s** | The main fix for "short ramp, huge air". Never under 0.6 s |
| Lip, small hit | 0.65 s | 0.6-0.7 s | |
| Lip-to-air ratio | lip is about 45% of air | **lip at least 40% of the air it gives** | A 2.2 s air needs about a 0.9-1.0 s lip |
| Air, small | 1.0-1.3 s | 1.0-1.3 s | |
| Air, medium | 2.3 s | **1.9-2.3 s** | Default jump |
| Air, large | 3.2 s (max 4.05) | 2.8-3.2 s, cap about 3.3 s | One 3.5-4 s hero air per course at most, and give it a 4-5 s in-run like Shredders does |
| Rail, standard | 2.0 s (1.5-2.45) | **1.8-2.2 s** | Default rail |
| Rail, long (kinked, curved) | 3.3 s (2.75-3.7), 30% of rails | 2.8-3.4 s, about 1 rail in 3 | |
| Rail, short | 0.8 s, only 3 of 24 | at most 1 in 8, and only as rail-then-step-down | Short rails are the exception in Shredders, not the norm |
| Box / ledge | 1.5-1.6 s | 1.4-1.8 s | |
| Pop-on / pop-off | 0.10 s / 0.35 s | 0.1-0.15 s / 0.2-0.4 s | Occasional 0.8-1.5 s step-down off a rail end is good variety |
| Lined-up approach | about 1.45 s (1.0-2.1) | 1.0-1.2 s | Keep this; it is what makes the feature readable |
| **Gap inside a set** (landing to next lip/pop) | 2.65 s; jump lines 2.35 s, rail gardens 2.8 s; tightest lines 1.65-1.85 s | **1.5-2.0 s** | **Tighten here.** About 30-40% shorter than Shredders' average, equal to its tightest lines. It is the approach plus about 0.5 s of landing recovery, with the free carving removed |
| **Breather between sets** | 5.5 s (4.5-7.9) | **3.0-3.5 s** | **Tighten here.** Still clearly longer than an in-set gap, so sets remain legible |
| Set length | lines of 3-5 kickers; rail gardens of 5-7; median 6 features before a 4.5 s+ ride | 3-5 features | Keep sets mostly one family (all kickers or all jibs) as Shredders does; with 2 lanes, one lane can run the jib set while the other runs the kicker set |
| Beat (feature start to next feature start) | 5.8 s | **4.2-4.8 s** | Jump beat about 1.0 + 2.2 + 1.8 = 5.0 s; rail beat about 0.15 + 2.0 + 0.3 + 1.8 = 4.3 s |
| Time share lip / rail / air / ride | 8 / 15 / 27 / 50% | about **10 / 20 / 28 / 42%** | Same contact-to-air balance, less riding. Check a built course against this with a simple timer log |

Worked example of one target set (2 kickers + 2 rails) plus breather: 2 x (1.0 lip + 2.2 air) + 2 x (0.15 + 2.0 rail + 0.3) + 3 gaps x 1.8 + 3.2 breather = 19.9 s for 4 features, or 5.0 s per feature including the breather, against Shredders' 5.8 s. Share: lip 10%, rail 20%, air 27%, ride 43%.

Converting to metres for a racer:
- Shredders gets its 2 s rails by slowing to about 38 km/h (10.5 m/s), so its standard rail is only about 20 m. A racer does not slow down for rails, so **the same 2.0 s needs a longer rail: 28 m at 14 m/s, 44 m at 22 m/s.** Long rails (3.0 s) are 42-66 m. This is probably the biggest single change against current APEX DROP rails.
- Lip 1.0 s = 14 m at 14 m/s, 22 m at 22 m/s of rising transition (Shredders: about 21 m at about 72 km/h). Shredders loses about 20% speed up the lip; an arcade racer can lose less, but then the lip must be longer in metres to hold 1.0 s.
- Gap 1.8 s = 25 m at 14 m/s, 40 m at 22 m/s (Shredders jump lines: 50-60 m). Breather 3.2 s = 45-70 m (Shredders: about 60-110 m).
- Size everything from the design speed of that track section: length = target seconds x section speed.

Where the current game differs, as described by the owner: short ramp (raise to 0.9-1.1 s), huge air (cap at about 2.3 s for the default jump, lip at least 40% of air), very short rail (raise to 1.8-2.2 s), straight to the next (that part is fine: 1.5-2.0 s in-set gaps are tighter than Shredders, as wanted, but add a 3.0-3.5 s breather every 3-5 features).

Caveats: one video, one player, trick-focused free-roam; +/-0.1 s timing; metres are HUD-speed estimates (+/-25-30%); the lined-up approach was sampled, not logged per feature.
