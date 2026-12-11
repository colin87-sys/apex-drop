# Peak Park connections at Shredders' pace (speed pass, 11 Dec)

coin asked: with the slower pace, can you still go off a kicker and land on the rail or feature after it? Every pair on Peak Park was checked.

Tool: `JJ_MAP=peakpark node tools/threelines/connect.mjs peak --rails2 --tries 40 [--pace game]`. Thumb lag and tap timing are now set in real
seconds (`PACE`), so at the slower pace a simulated rider gets the same real reaction time a person does.

| build | connects (B after A, all 77 pairs) |
|---|---|
| before this PR (base, old pace) | 90.0% (2545 / 2828) |
| this PR at the old pace (`--pace game`) | 91.1% (2555 / 2805) |
| this PR at Shredders' pace (default) | 91.6% (2510 / 2740) |

The pace only changes time, not where a jump goes, so no connection got worse from it. Pairs below 90% are mostly pairs the check guesses
from geometry, not designed lines (gaps of 18 to 45 m, or a rail beside the landing that is best reached from another kicker: every one of those
rails is reached 90 to 100% from its own approach, see railreach.md). The near pairs that still miss:

- go1107 > go8161 and go1032 > go5641: popping works every time; rolling off the lip and tapping falls under the rail (it sits at the height you leave the lip).
- go7757 > go8158, go1081 > go9398, go8160 > go7801: only the fastest riders (1.07 to 1.25 x line speed) overshoot; at line speed they connect.
- go1073 > go9445: the thin bar go8384 runs up the middle of kicker go1073. A rider aimed dead centre now locks onto that bar (straight-in rule), and
  a tap at its end carries onto go9445; aim 1 m off centre for the kicker.
- go1038 > go1085: with rails 2 on, the rail go6584 sits on that landing, so the rider grinds it instead (go1038 > go6584 is 100%).

Per pair at Shredders' pace:

## peak: 77 pairs, 40 tries each

| A > B | kind | gap (m) | off axis (m) | line speed (real m/s) | A used | connects (B after A) | why not | slow / mid / fast | pop / pop+tap / roll+tap / roll |
|---|---|---|---|---|---|---|---|---|---|
| **LINE** go7759 Jump Takeoff - 03 Small (1 > go7948 WoodenFeature_FallenTree ( | K>R | 3.6 | 0.2 | 23 | 40/40 | **98%** (39/40) | wide 1 | 100% / 100% / 94% | 93% / 100% / 100% / - |
| (from go1087) go7775 Jump Takeoff - 03 Small (5 > go8159 Rails 02 - Pipe 03 - Flat  | K>R | 8.6 | 3.6 | 16.8 | 13/40 | **46%** (6/13) | noA 27, wide 4, over 3 | 33% / 50% / 60% | 25% / 56% / - / - |
| go7757 Jump Takeoff - 03 Small (6 > go8158 Rails 02 - Pipe 03 - Flat  | K>R | 6.3 | 0 | 18 | 39/40 | **79%** (31/39) | over 8, noA 1 | 100% / 92% / 36% | 82% / 79% / - / - |
| go7749 Jump Takeoff - 03 Small (7 > go7766 Jump Takeoff - 03 Small (9 | K>K | 9.5 | 3 | 18 | 38/40 | **97%** (37/38) | noA 2, wide 1 | 100% / 93% / 100% | 96% / - / - / 100% |
| go7749 Jump Takeoff - 03 Small (7 > go7763 Jump Takeoff - 03 Small (1 | K>K | 11 | 3.6 | 18 | 38/40 | **100%** (38/38) | noA 2 | 100% / 100% / 100% | 100% / - / - / 100% |
| go7770 Jump Takeoff - 03 Small (4 > go9658 Rails 02 - Pipe 02 - Flat  | K>R | 6.3 | 0.2 | 17.6 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go7748 Jump Takeoff - 03 Small (3 > go9657 Rails 02 - Pipe 02 - Flat  | K>R | 10.9 | 0.3 | 16.7 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go9934 Jump Takeoff - 02 Small (2 > go7802 Rails 03 - Tanker 02 - Fla | K>R | 44.5 | 7.2 | 18.8 | 18/40 | **11%** (2/18) | noA 22, wide 11, over 5 | 20% / 0% / 11% | 0% / 25% / 13% / - |
| go1044 ParkKickFeature08 (142) > go2276 Rails 01 - Thin bar 03 - F | K>R | 3.8 | 0.2 | 16.2 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1055 ParkKickFeature08 (109) > go9606 Rails 01 - Thin bar 02 - F | K>R | 4.9 | 0.2 | 18.9 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1074 ParkKickFeature08 (111) > go9607 Rails 01 - Thin bar 02 - F | K>R | 4.7 | 0.2 | 8.8 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1103 ParkKickFeature08 (116) > go7802 Rails 03 - Tanker 02 - Fla | K>R | 11.5 | 0.8 | 7.7 | 40/40 | **98%** (39/40) | wide 1 | 100% / 100% / 92% | 95% / 100% / - / - |
| go1059 ParkKickFeature08 (151) > go9655 Rails 02 - Pipe 02 - Flat  | K>R | 3.4 | 1.4 | 13.9 | 35/40 | **100%** (35/35) | noA 5 | 100% / 100% / 100% | 100% / 100% / - / - |
| go1032 ParkKickFeature08 (166) > go5641 Rails 02 - Pipe 14 - C (1) | K>R | 9.5 | 0.8 | 10.1 | 40/40 | **80%** (32/40) | over 8 | 80% / 69% / 93% | 100% / 100% / 0% / - |
| go1034 ParkKickFeature08 (132) > go9675 Rails 02 - Pipe 04 - Flat  | K>R | 20.5 | 3.7 | 12 | 32/40 | **3%** (1/32) | over 31, noA 8 | 0% / 9% / 0% | 0% / 6% / - / - |
| go1035 ParkKickFeature08 (149) > go8160 Rails 02 - Pipe 03 - Flat  | K>R | 5.6 | 1.9 | 12 | 35/40 | **100%** (35/35) | noA 5 | 100% / 100% / 100% | 100% / 100% / - / - |
| go1036 ParkKickFeature08 (135) > go9202 Rails 02 - Pipe 01 - Flat  | K>R | 5.8 | 1.1 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1038 ParkKickFeature08 (155) > go1085 ParkKickFeature08 (156) | K>K | 7.6 | 1.1 | 12 | 39/40 | **10%** (4/39) | short 35, noA 1 | 25% / 0% / 0% | 9% / - / - / 13% |
| go1039 ParkKickFeature08 (159) > go9722 Rails 02 - Pipe 09 - Up do | K>R | 4.2 | 0.1 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1041 ParkKickFeature08 (148) > go9919 Rails 01 - Thin bar 10 - B | K>R | 5.3 | 0.1 | 21.1 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1045 ParkKickFeature08 (167) > go3120 Rails 02 - Pipe 11 - Rainb | K>R | 4.6 | 0.2 | 12 | 36/40 | **100%** (36/36) | noA 4 | 100% / 100% / 100% | 100% / 100% / - / - |
| go1046 ParkKickFeature08 (163) > go9723 Rails 02 - Pipe 09 - Up do | K>R | 5.6 | 0.2 | 12.5 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1047 ParkKickFeature08 (124) > go1450 Rails 01 - Thin bar 04 - F | K>R | 3.1 | 0.1 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1049 ParkKickFeature08 (154) > go8401 Rails 02 - Pipe 11 - Rainb | K>R | 4.6 | 0.2 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1050 ParkKickFeature08 (162) > go8162 Rails 02 - Pipe 03 - Flat  | K>R | 3.9 | 2.7 | 12.9 | 36/40 | **100%** (36/36) | noA 4 | 100% / 100% / 100% | 100% / 100% / - / - |
| go1052 ParkKickFeature08 (130) > go8395 Rails 02 - Pipe 11 - Rainb | K>R | 32.5 | 0.4 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1052 ParkKickFeature08 (130) > go8401 Rails 02 - Pipe 11 - Rainb | K>R | 30.1 | 6.8 | 12 | 34/40 | **94%** (32/34) | noA 6, over 2 | 100% / 100% / 82% | 92% / 95% / - / - |
| go1054 ParkKickFeature08 (170) > go9523 Wall 02 - Pipe - Small sin | K>R | 6.8 | 1.3 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / 100% / - |
| go1056 ParkKickFeature08 (141) > go9522 Wall 02 - Pipe - Small sin | K>R | 5.5 | 1.9 | 12 | 35/40 | **100%** (35/35) | noA 5 | 100% / 100% / 100% | 100% / 100% / - / - |
| go1060 ParkKickFeature08 (174) > go8360 WoodenFeature_FlatDown (1) | K>R | 12.7 | 0.1 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1061 ParkKickFeature08 (128) > go9675 Rails 02 - Pipe 04 - Flat  | K>R | 4.9 | 0.8 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1063 ParkKickFeature08 (112) > go6612 Rails 02 - Pipe 16 - Mache | K>R | 7.4 | 0.1 | 8.3 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / 100% / - |
| go1065 ParkKickFeature08 (168) > go1281 Wall 04 - Pipe - Large sin | K>R | 6.5 | 2.3 | 20.3 | 37/40 | **100%** (37/37) | noA 3 | 100% / 100% / 100% | 100% / 100% / - / - |
| go1066 ParkKickFeature08 (123) > go8136 Rails 01 - Thin bar 07 - D | K>R | 5.2 | 0.2 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1067 ParkKickFeature08 (114) > go2375 Rails 01 - Thin bar 09 - U | K>R | 5.8 | 0.1 | 8.8 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1069 ParkKickFeature08 (127) > go3157 Rails 03 - Tanker 03 - Fla | K>R | 5.3 | 1.1 | 12 | 38/40 | **92%** (35/38) | over 3, noA 2 | 86% / 93% / 100% | 80% / 100% / - / - |
| go1073 ParkKickFeature08 (154) > go9445 Rails 01 - Thin Bar 12 - M | K>R | 6.2 | 0.3 | 12 | 1/40 | **100%** (1/1) | noA 39 | - / - / 100% | - / 100% / - / - |
| go1076 ParkKickFeature08 (150) > go8160 Rails 02 - Pipe 03 - Flat  | K>R | 5.2 | 1.7 | 12 | 14/40 | **100%** (14/14) | noA 26 | 100% / 100% / 100% | 100% / 100% / - / - |
| go1081 ParkKickFeature08 (131) > go9398 Rails 02 - Pipe 18 - Step  | K>R | 4.1 | 0.1 | 12 | 39/40 | **85%** (33/39) | over 6, noA 1 | 100% / 100% / 25% | 92% / 81% / - / - |
| go1084 ParkKickFeature08 (172) > go3446 Rails 02 - Pipe 16 - Mache | K>R | 6.1 | 0.2 | 19.9 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1086 ParkKickFeature08 (125) > go9127 Rails 01 - Thin bar 08 - D | K>R | 5.1 | 0.1 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1088 ParkKickFeature08 (134) > go3160 Rails 03 - Tanker 03 - Fla | K>R | 5.5 | 1.8 | 12 | 38/40 | **100%** (38/38) | noA 2 | 100% / 100% / 100% | 100% / 100% / - / - |
| go1090 ParkKickFeature08 (129) > go8395 Rails 02 - Pipe 11 - Rainb | K>R | 35.3 | 4.9 | 12 | 17/40 | **82%** (14/17) | noA 23, wide 3 | 63% / 100% / 100% | 71% / 90% / - / - |
| go1092 ParkKickFeature08 (153) > go1449 Rails 01 - Thin bar 04 - F | K>R | 5.7 | 0.2 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1093 ParkKickFeature08 (158) > go9524 Wall 02 - Pipe - Small sin | K>R | 4.4 | 0.4 | 12 | 37/40 | **100%** (37/37) | noA 3 | 100% / 100% / 100% | 100% / 100% / - / - |
| go1096 ParkKickFeature08 (161) > go5642 Rails 02 - Pipe 14 - C | K>R | 7.6 | 0.1 | 21.5 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1097 ParkKickFeature08 (157) > go8216 Rails 01 - Thin bar 11 - R | K>R | 3.9 | 0.3 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1104 ParkKickFeature08 (173) > go3253 WoodenFeature_DoubleLongFl | K>R | 6.6 | 0.2 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1105 ParkKickFeature08 (140) > go9195 Rails 01 - Thin bar 06 - F | K>R | 4.7 | 0.1 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go1107 ParkKickFeature08 (126) > go8161 Rails 02 - Pipe 03 - Flat  | K>R | 8.5 | 0.1 | 7.7 | 40/40 | **75%** (30/40) | over 10 | 55% / 92% / 76% | 100% / 100% / 0% / - |
| go1108 ParkKickFeature08 (145) > go9204 Rails 02 - Pipe 01 - Flat  | K>R | 12.4 | 2.9 | 12 | 34/40 | **91%** (31/34) | noA 6, over 3 | 100% / 92% / 87% | 100% / 95% / 71% / - |
| go7754 Jump Takeoff - 03 Small (1 > go7756 Jump Takeoff - 03 Small (3 | K>K | 20 | 1.6 | 12 | 38/40 | **95%** (36/38) | noA 2, wide 2 | 91% / 93% / 100% | 100% / - / - / 88% |
| go7762 Jump Takeoff - 03 Small (2 > go9671 Wall 03 - Pipe - Large dou | K>R | 14 | 1.7 | 12 | 34/40 | **100%** (34/34) | noA 6 | 100% / 100% / 100% | 100% / 100% / - / - |
| go7767 Jump Takeoff - 03 Small (2 > go7714 Rails 01 - Thin bar 09 - U | K>R | 6.4 | 0.2 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / 100% / - / - |
| go7776 Jump Takeoff - 03 Small (3 > go9525 Wall 02 - Pipe - Small sin | K>R | 31.2 | 4.3 | 20.9 | 36/40 | **44%** (16/36) | over 18, noA 4, wide 2 | 58% / 25% / 50% | 17% / 58% / - / - |
| go8158 Rails 02 - Pipe 03 - Flat  > go8159 Rails 02 - Pipe 03 - Flat  | R>R | 4.1 | 0.1 | 16.9 | 33/40 | **100%** (33/33) | noA 7 | 100% / 100% / 100% | 100% / - / - / - |
| go2276 Rails 01 - Thin bar 03 - F > go1099 ParkKickFeature08 (100) | R>K | 27.8 | 4.6 | 15.4 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / - / - / - |
| go9607 Rails 01 - Thin bar 02 - F > go2277 Rails 01 - Thin bar 03 - F | R>R | 5.1 | 0 | 7.8 | 39/40 | **100%** (39/39) | noA 1 | 100% / 100% / 100% | 100% / - / - / - |
| go9655 Rails 02 - Pipe 02 - Flat  > go1068 ParkKickFeature08 (122) | R>K | 27.7 | 4.3 | 12.3 | 40/40 | **90%** (36/40) | wide 4 | 84% / 91% / 100% | 90% / - / - / - |
| (from go1092) go1449 Rails 01 - Thin bar 04 - F > go1093 ParkKickFeature08 (158) | R>K | 41.8 | 9.7 | 12 | 40/40 | **70%** (28/40) | short 6, wide 6 | 90% / 53% / 77% | 70% / - / - / - |
| go1450 Rails 01 - Thin bar 04 - F > go1107 ParkKickFeature08 (126) | R>K | 34.4 | 0.1 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / - / - / - |
| go3157 Rails 03 - Tanker 03 - Fla > go1081 ParkKickFeature08 (131) | R>K | 22.1 | 6 | 12 | 30/40 | **100%** (30/30) | noA 10 | 100% / 100% / 100% | 100% / - / - / - |
| go3450 Rails 02 - Pipe 22 - Singl > go8397 Rails 02 - Pipe 11 - Rainb | R>R | 7.9 | 0.1 | 12 | 39/40 | **100%** (39/39) | noA 1 | 100% / 100% / 100% | 100% / - / - / - |
| go5642 Rails 02 - Pipe 14 - C > go1050 ParkKickFeature08 (162) | R>K | 18 | 2.3 | 21.3 | 21/40 | **86%** (18/21) | noA 19, short 3 | 100% / 93% / 67% | 86% / - / - / - |
| go7800 Rails 03 - Tanker 02 - Fla > go1045 ParkKickFeature08 (167) | R>K | 33.3 | 2 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / - / - / - |
| go8160 Rails 02 - Pipe 03 - Flat  > go7801 Rails 03 - Tanker 02 - Fla | R>R | 3 | 2 | 12 | 28/40 | **71%** (20/28) | noA 12, over 7, wide 1 | 100% / 100% / 38% | 71% / - / - / - |
| go8360 WoodenFeature_FlatDown (1) > go8359 WoodenFeature_FlatDown (2) | R>R | 8.1 | 0.1 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / - / - / - |
| go9202 Rails 02 - Pipe 01 - Flat  > go9204 Rails 02 - Pipe 01 - Flat  | R>R | 9.5 | 1.9 | 12 | 23/40 | **96%** (22/23) | noA 17, over 1 | 100% / 80% / 100% | 96% / - / - / - |
| go9203 Rails 02 - Pipe 01 - Flat  > go9656 Rails 02 - Pipe 02 - Flat  | R>R | 9.7 | 2.1 | 12 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / - / - / - |
| go9445 Rails 01 - Thin Bar 12 - M > go1093 ParkKickFeature08 (158) | R>K | 43.8 | 9.4 | 12 | 6/40 | **100%** (6/6) | noA 34 | 100% / 100% / 100% | 100% / - / - / - |
| go9526 Wall 02 - Pipe - Small sin > go7736 Rails 02 - Pipe 23 - Pole  | R>R | 26.8 | 3.2 | 13.5 | 39/40 | **0%** (0/39) | over 39, noA 1 | 0% / 0% / 0% | 0% / - / - / - |
| **LINE** go3331 Jump Takeoff - 06 Large > go7759 Jump Takeoff - 03 Small (1 | K>K | 64.7 | 0.1 | 23.8 | 40/40 | **100%** (40/40) |  | 100% / 100% / 100% | 100% / - / - / 100% |
| **LINE** go7948 WoodenFeature_FallenTree ( > go1082 ParkKickFeature08 (99) | R>K | 56.6 | 17.4 | 15.4 | 40/40 | **88%** (35/40) | wide 5 | 86% / 100% / 77% | 88% / - / - / - |
| **LINE** go1082 ParkKickFeature08 (99) > go1087 ParkKickFeature08 (107) | K>K | 105.2 | 26.8 | 20.4 | 39/40 | **100%** (39/39) | noA 1 | 100% / 100% / 100% | 100% / - / - / 100% |
| **LINE** go1087 ParkKickFeature08 (107) > go7775 Jump Takeoff - 03 Small (5 | K>K | 83.1 | 97 | 20.6 | 32/40 | **97%** (31/32) | noA 8, short 1 | 100% / 86% / 100% | 94% / - / - / 100% |
| **LINE** (from go1087) go7775 Jump Takeoff - 03 Small (5 > go9934 Jump Takeoff - 02 Small (2 | K>K | 131.7 | 81.2 | 16.8 | 39/40 | **100%** (39/39) | noA 1 | 100% / 100% / 100% | 100% / - / - / 100% |
| **LINE** go9934 Jump Takeoff - 02 Small (2 > go7750 Jump Takeoff - 03 Small (3 | K>K | 63 | 24 | 18.8 | 21/40 | **100%** (21/21) | noA 19 | 100% / 100% / 100% | 100% / - / - / 100% |
