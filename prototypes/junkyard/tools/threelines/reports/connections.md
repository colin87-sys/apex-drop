# Feature connection check: Three Lines

Bot riders try every pair of consecutive features on each lane (40 tries per pair) with phone-like timing: speed 0.7 to 1.25x the line speed, 0.10 to 0.25 s reaction lag, steering gain error of up to 30%, wander, aim error of 0.4 to 0.5 m, and pop timing error of 0.07 s. A pair connects when the rider uses A and then lands on or grinds B.

Columns: **before** is the build before this work, **feel** adds the Fable feel pass (PR 234), and **after** adds this branch (flight aim, rail-pop counts as a choice, and lip carry). Rails2 is off in all three, as in the Three Lines link.

Tool: `node tools/threelines/connect.mjs peak --tries 40 --md`.

## Peak Park

| kind | before | feel | after |
|---|---|---|---|
| K>R | 70% | 71% | 79% |
| R>R | 22% | 21% | 81% |
| K>K | 98% | 98% | 93% |
| R>K | 89% | 89% | 89% |
| marked line pairs | 92% | 90% | 91% |

| A > B | kind | gap m | before | feel | after | why not (after) |
|---|---|---|---|---|---|---|
| **LINE** go7759 Jump Takeoff - 03 Small (1) > go7948 WoodenFeature_FallenTree (2) | K>R | 3.6 | 60% (24/40) | 60% (24/40) | 70% (28/40) | over 11, wide 1 |
| go7775 Jump Takeoff - 03 Small (5) > go8159 Rails 02 - Pipe 03 - Flat - Long (1) | K>R | 8.6 | 13% (4/30) | 11% (4/35) | 23% (7/30) | over 17, noA 10, wide 6 |
| go7757 Jump Takeoff - 03 Small (6) > go8158 Rails 02 - Pipe 03 - Flat - Long | K>R | 6.3 | 62% (25/40) | 64% (25/39) | 68% (27/40) | over 13 |
| go7749 Jump Takeoff - 03 Small (7) > go7766 Jump Takeoff - 03 Small (9) | K>K | 9.5 | 100% (40/40) | 100% (40/40) | 100% (40/40) |  |
| go7749 Jump Takeoff - 03 Small (7) > go7763 Jump Takeoff - 03 Small (10) | K>K | 11 | 100% (39/39) | 100% (39/39) | 100% (39/39) | noA 1 |
| go7770 Jump Takeoff - 03 Small (4) > go9658 Rails 02 - Pipe 02 - Flat - Medium | K>R | 6.3 | 62% (25/40) | 62% (25/40) | 75% (30/40) | over 9, wide 1 |
| go7748 Jump Takeoff - 03 Small (3) > go9657 Rails 02 - Pipe 02 - Flat - Medium (1) | K>R | 10.9 | 68% (27/40) | 65% (26/40) | 68% (27/40) | over 11, wide 2 |
| go9934 Jump Takeoff - 02 Small (2) > go7802 Rails 03 - Tanker 02 - Flat - Medium | K>R | 44.5 | 4% (1/26) | 10% (2/20) | 10% (2/20) | noA 20, wide 14, over 4 |
| go1044 ParkKickFeature08 (142) > go2276 Rails 01 - Thin bar 03 - Flat - Long (1) | K>R | 3.8 | 85% (33/39) | 88% (35/40) | 90% (36/40) | over 4 |
| go1055 ParkKickFeature08 (109) > go9606 Rails 01 - Thin bar 02 - Flat - Medium | K>R | 4.9 | 92% (37/40) | 92% (37/40) | 92% (37/40) | over 3 |
| go1074 ParkKickFeature08 (111) > go9607 Rails 01 - Thin bar 02 - Flat - Medium (2) | K>R | 4.7 | 98% (39/40) | 92% (37/40) | 95% (38/40) | wide 1, over 1 |
| go1103 ParkKickFeature08 (116) > go7802 Rails 03 - Tanker 02 - Flat - Medium | K>R | 11.5 | 70% (28/40) | 82% (33/40) | 75% (30/40) | over 6, wide 4 |
| go1059 ParkKickFeature08 (151) > go9655 Rails 02 - Pipe 02 - Flat - Medium (3) | K>R | 3.4 | 82% (31/38) | 82% (32/39) | 97% (37/38) | noA 2, over 1 |
| go1032 ParkKickFeature08 (166) > go5641 Rails 02 - Pipe 14 - C (1) | K>R | 9.5 | 60% (24/40) | 70% (28/40) | 70% (28/40) | over 12 |
| go1034 ParkKickFeature08 (132) > go9675 Rails 02 - Pipe 04 - Flat - Extra long | K>R | 20.5 | 11% (4/35) | 12% (4/34) | 18% (7/38) | over 31, noA 2 |
| go1035 ParkKickFeature08 (149) > go8160 Rails 02 - Pipe 03 - Flat - Long (4) | K>R | 5.6 | 54% (19/35) | 63% (22/35) | 86% (30/35) | over 5, noA 5 |
| go1036 ParkKickFeature08 (135) > go9202 Rails 02 - Pipe 01 - Flat - Short | K>R | 5.8 | 75% (30/40) | 75% (30/40) | 90% (36/40) | over 3, wide 1 |
| go1038 ParkKickFeature08 (155) > go1085 ParkKickFeature08 (156) | K>K | 7.6 | 89% (34/38) | 89% (34/38) | 55% (22/40) | short 18 |
| go1039 ParkKickFeature08 (159) > go9722 Rails 02 - Pipe 09 - Up down (2) | K>R | 4.2 | 90% (36/40) | 88% (35/40) | 92% (37/40) | wide 2, over 1 |
| go1041 ParkKickFeature08 (148) > go9919 Rails 01 - Thin bar 10 - Battleship - Small | K>R | 5.3 | 0% (0/8) | 0% (0/7) | 0% (0/8) | noA 32, over 7, wide 1 |
| go1045 ParkKickFeature08 (167) > go3120 Rails 02 - Pipe 11 - Rainbow | K>R | 4.6 | 95% (38/40) | 95% (38/40) | 100% (40/40) |  |
| go1046 ParkKickFeature08 (163) > go9723 Rails 02 - Pipe 09 - Up down | K>R | 5.6 | 95% (38/40) | 80% (32/40) | 80% (32/40) | over 8 |
| go1047 ParkKickFeature08 (124) > go1450 Rails 01 - Thin bar 04 - Flat - Extra long | K>R | 3.1 | 90% (36/40) | 90% (36/40) | 98% (39/40) | over 1 |
| go1049 ParkKickFeature08 (154) > go8401 Rails 02 - Pipe 11 - Rainbow - Small (4) | K>R | 4.6 | 92% (37/40) | 92% (37/40) | 98% (39/40) | over 1 |
| go1050 ParkKickFeature08 (162) > go8162 Rails 02 - Pipe 03 - Flat - Long (3) | K>R | 3.9 | 84% (32/38) | 92% (37/40) | 95% (38/40) | over 1, wide 1 |
| go1052 ParkKickFeature08 (130) > go8395 Rails 02 - Pipe 11 - Rainbow - Small (3) | K>R | 32.5 | 62% (25/40) | 60% (24/40) | 60% (24/40) | over 15, wide 1 |
| go1052 ParkKickFeature08 (130) > go8401 Rails 02 - Pipe 11 - Rainbow - Small (4) | K>R | 30.1 | 19% (7/36) | 19% (6/32) | 41% (15/37) | over 20, noA 3, wide 2 |
| go1054 ParkKickFeature08 (170) > go9523 Wall 02 - Pipe - Small single (5) | K>R | 6.8 | 65% (26/40) | 60% (24/40) | 90% (35/39) | over 4, noA 1 |
| go1056 ParkKickFeature08 (141) > go9522 Wall 02 - Pipe - Small single | K>R | 5.5 | 68% (27/40) | 80% (32/40) | 87% (33/38) | over 5, noA 2 |
| go1060 ParkKickFeature08 (174) > go8360 WoodenFeature_FlatDown (1) | K>R | 12.7 | 70% (28/40) | 68% (27/40) | 82% (33/40) | over 7 |
| go1061 ParkKickFeature08 (128) > go9675 Rails 02 - Pipe 04 - Flat - Extra long | K>R | 4.9 | 80% (32/40) | 80% (32/40) | 100% (40/40) |  |
| go1063 ParkKickFeature08 (112) > go6612 Rails 02 - Pipe 16 - Machete | K>R | 7.4 | 65% (26/40) | 55% (22/40) | 70% (28/40) | over 12 |
| go1065 ParkKickFeature08 (168) > go1281 Wall 04 - Pipe - Large single (1) | K>R | 6.5 | 55% (21/38) | 63% (24/38) | 79% (30/38) | over 8, noA 2 |
| go1066 ParkKickFeature08 (123) > go8136 Rails 01 - Thin bar 07 - Down flat | K>R | 5.2 | 98% (39/40) | 98% (39/40) | 95% (38/40) | over 1, wide 1 |
| go1067 ParkKickFeature08 (114) > go2375 Rails 01 - Thin bar 09 - Up down - Small | K>R | 5.8 | 90% (36/40) | 92% (37/40) | 95% (38/40) | wide 1, over 1 |
| go1069 ParkKickFeature08 (127) > go3157 Rails 03 - Tanker 03 - Flat - Long (2) | K>R | 5.3 | 75% (30/40) | 80% (32/40) | 98% (39/40) | over 1 |
| go1073 ParkKickFeature08 (154) > go9445 Rails 01 - Thin Bar 12 - Moustache | K>R | 6.2 | 85% (34/40) | 82% (33/40) | 92% (37/40) | over 3 |
| go1076 ParkKickFeature08 (150) > go8160 Rails 02 - Pipe 03 - Flat - Long (4) | K>R | 5.2 | 64% (7/11) | 56% (5/9) | 89% (8/9) | noA 31, over 1 |
| go1081 ParkKickFeature08 (131) > go9398 Rails 02 - Pipe 18 - Step down - Small | K>R | 4.1 | 65% (26/40) | 65% (26/40) | 70% (28/40) | over 11, wide 1 |
| go1084 ParkKickFeature08 (172) > go3446 Rails 02 - Pipe 16 - Machete - Small | K>R | 6.1 | 80% (32/40) | 88% (35/40) | 92% (37/40) | over 3 |
| go1086 ParkKickFeature08 (125) > go9127 Rails 01 - Thin bar 08 - DFD | K>R | 5.1 | 92% (37/40) | 92% (37/40) | 98% (39/40) | over 1 |
| go1088 ParkKickFeature08 (134) > go3160 Rails 03 - Tanker 03 - Flat - Long (3) | K>R | 5.5 | 72% (28/39) | 75% (27/36) | 89% (33/37) | over 4, noA 3 |
| go1090 ParkKickFeature08 (129) > go8395 Rails 02 - Pipe 11 - Rainbow - Small (3) | K>R | 35.3 | 35% (6/17) | 33% (4/12) | 41% (7/17) | noA 23, over 10 |
| go1092 ParkKickFeature08 (153) > go1449 Rails 01 - Thin bar 04 - Flat - Extra long (1) | K>R | 5.7 | 90% (36/40) | 90% (36/40) | 95% (38/40) | over 2 |
| go1093 ParkKickFeature08 (158) > go9524 Wall 02 - Pipe - Small single (1) | K>R | 4.4 | 94% (33/35) | 89% (31/35) | 92% (33/36) | noA 4, over 3 |
| go1096 ParkKickFeature08 (161) > go5642 Rails 02 - Pipe 14 - C | K>R | 7.6 | 82% (33/40) | 88% (35/40) | 85% (34/40) | over 6 |
| go1097 ParkKickFeature08 (157) > go8216 Rails 01 - Thin bar 11 - Rainbow | K>R | 3.9 | 22% (9/40) | 32% (13/40) | 100% (40/40) |  |
| go1104 ParkKickFeature08 (173) > go3253 WoodenFeature_DoubleLongFlat (8) | K>R | 6.6 | 75% (30/40) | 78% (31/40) | 78% (31/40) | over 9 |
| go1105 ParkKickFeature08 (140) > go9195 Rails 01 - Thin bar 06 - Flat down | K>R | 4.7 | 95% (38/40) | 95% (38/40) | 92% (37/40) | over 3 |
| go1107 ParkKickFeature08 (126) > go8161 Rails 02 - Pipe 03 - Flat - Long (2) | K>R | 8.5 | 62% (25/40) | 72% (29/40) | 70% (28/40) | over 12 |
| go1108 ParkKickFeature08 (145) > go9204 Rails 02 - Pipe 01 - Flat - Short (2) | K>R | 12.4 | 45% (15/33) | 53% (16/30) | 81% (29/36) | over 7, noA 4 |
| go7754 Jump Takeoff - 03 Small (18) > go7756 Jump Takeoff - 03 Small (32) | K>K | 20 | 95% (38/40) | 100% (39/39) | 100% (39/39) | noA 1 |
| go7762 Jump Takeoff - 03 Small (22) > go9671 Wall 03 - Pipe - Large double | K>R | 14 | 66% (19/29) | 68% (19/28) | 58% (18/31) | over 13, noA 9 |
| go7767 Jump Takeoff - 03 Small (21) > go7714 Rails 01 - Thin bar 09 - Up down | K>R | 6.4 | 78% (31/40) | 78% (31/40) | 80% (32/40) | over 8 |
| go7776 Jump Takeoff - 03 Small (34) > go9525 Wall 02 - Pipe - Small single (2) | K>R | 31.2 | 22% (7/32) | 24% (8/34) | 24% (8/34) | over 25, noA 6, wide 1 |
| go8158 Rails 02 - Pipe 03 - Flat - Long > go8159 Rails 02 - Pipe 03 - Flat - Long (1) | R>R | 4.1 | 0% (0/22) | 0% (0/24) | 100% (30/30) | noA 10 |
| go2276 Rails 01 - Thin bar 03 - Flat - Long (1) > go1099 ParkKickFeature08 (100) | R>K | 27.8 | 100% (36/36) | 100% (34/34) | 100% (37/37) | noA 3 |
| go9607 Rails 01 - Thin bar 02 - Flat - Medium (2) > go2277 Rails 01 - Thin bar 03 - Flat - Long | R>R | 5.1 | 0% (0/37) | 0% (0/38) | 98% (39/40) | over 1 |
| go9655 Rails 02 - Pipe 02 - Flat - Medium (3) > go1068 ParkKickFeature08 (122) | R>K | 27.7 | 85% (22/26) | 83% (19/23) | 84% (27/32) | noA 8, wide 5 |
| go1449 Rails 01 - Thin bar 04 - Flat - Extra long (1) > go1093 ParkKickFeature08 (158) | R>K | 41.8 | 62% (23/37) | 90% (35/39) | 89% (33/37) | wide 3, noA 3, short 1 |
| go1450 Rails 01 - Thin bar 04 - Flat - Extra long > go1107 ParkKickFeature08 (126) | R>K | 34.4 | 100% (28/28) | 100% (28/28) | 100% (39/39) | noA 1 |
| go3157 Rails 03 - Tanker 03 - Flat - Long (2) > go1081 ParkKickFeature08 (131) | R>K | 22.1 | 100% (26/26) | 100% (23/23) | 100% (24/24) | noA 16 |
| go3450 Rails 02 - Pipe 22 - Single pipe - Small (1) > go8397 Rails 02 - Pipe 11 - Rainbow - Small (1) | R>R | 7.9 | 100% (4/4) | 100% (6/6) | 100% (6/6) | noA 34 |
| go5642 Rails 02 - Pipe 14 - C > go1050 ParkKickFeature08 (162) | R>K | 18 | 97% (34/35) | 97% (34/35) | 92% (35/38) | short 3, noA 2 |
| go7800 Rails 03 - Tanker 02 - Flat - Medium (1) > go1045 ParkKickFeature08 (167) | R>K | 33.3 | 100% (36/36) | 100% (38/38) | 100% (38/38) | noA 2 |
| go8160 Rails 02 - Pipe 03 - Flat - Long (4) > go7801 Rails 03 - Tanker 02 - Flat - Medium (2) | R>R | 3 | 0% (0/11) | 0% (0/22) | 19% (6/32) | over 24, noA 8, wide 2 |
| go8360 WoodenFeature_FlatDown (1) > go8359 WoodenFeature_FlatDown (2) | R>R | 8.1 | 74% (28/38) | 68% (27/40) | 100% (40/40) |  |
| go9202 Rails 02 - Pipe 01 - Flat - Short > go9204 Rails 02 - Pipe 01 - Flat - Short (2) | R>R | 9.5 | 18% (4/22) | 18% (4/22) | 76% (29/38) | over 9, noA 2 |
| go9203 Rails 02 - Pipe 01 - Flat - Short (1) > go9656 Rails 02 - Pipe 02 - Flat - Medium (5) | R>R | 9.7 | 9% (3/35) | 9% (3/35) | 94% (34/36) | noA 4, wide 2 |
| go9445 Rails 01 - Thin Bar 12 - Moustache > go1093 ParkKickFeature08 (158) | R>K | 43.8 | 71% (25/35) | 65% (22/34) | 58% (22/38) | short 14, wide 2, noA 2 |
| go9526 Wall 02 - Pipe - Small single (3) > go7736 Rails 02 - Pipe 23 - Pole Jam | R>R | 26.8 | 0% (0/6) | 0% (0/4) | 0% (0/4) | noA 36, over 4 |
| **LINE** go3331 Jump Takeoff - 06 Large > go7759 Jump Takeoff - 03 Small (1) | K>K | 64.7 | 100% (40/40) | 100% (40/40) | 100% (40/40) |  |
| **LINE** go7948 WoodenFeature_FallenTree (2) > go1082 ParkKickFeature08 (99) | R>K | 56.6 | 88% (28/32) | 69% (20/29) | 83% (30/36) | wide 6, noA 4 |
| **LINE** go1082 ParkKickFeature08 (99) > go1087 ParkKickFeature08 (107) | K>K | 105.2 | 100% (39/39) | 97% (37/38) | 97% (37/38) | noA 2, wide 1 |
| **LINE** go1087 ParkKickFeature08 (107) > go7775 Jump Takeoff - 03 Small (5) | K>K | 83.1 | 97% (31/32) | 100% (35/35) | 100% (35/35) | noA 5 |
| **LINE** go7775 Jump Takeoff - 03 Small (5) > go9934 Jump Takeoff - 02 Small (2) | K>K | 131.7 | 100% (35/35) | 97% (37/38) | 92% (36/39) | short 3, noA 1 |
| **LINE** go9934 Jump Takeoff - 02 Small (2) > go7750 Jump Takeoff - 03 Small (3) | K>K | 63 | 100% (40/40) | 100% (40/40) | 100% (21/21) | noA 19 |

Still under 60% after: 12 of 77 pairs.

## Maple Acres

| kind | before | feel | after |
|---|---|---|---|
| K>R | 82% | 82% | 91% |
| R>R | 87% | 88% | 84% |
| K>K | 100% | 100% | 100% |
| R>K | 94% | 97% | 97% |
| marked line pairs | 92% | 94% | 91% |

| A > B | kind | gap m | before | feel | after | why not (after) |
|---|---|---|---|---|---|---|
| cat32 ParkKickFeature08 (290) > cat77 Rails 01 - Thin bar 03 - Flat - Long (1) | K>R | 4.1 | 59% (23/39) | 60% (24/40) | 89% (34/38) | over 4, noA 2 |
| cat24 ParkKickFeature08 (302) > cat58 Rails 05 - Mailbox 03 - DFD - small | K>R | 4.6 | 88% (35/40) | 90% (36/40) | 100% (40/40) |  |
| cat104 Jump Takeoff - 03 Small (5) > cat155 Rails 05 - Mailbox 02 - Flat - Long (8) | K>R | 11.1 | 98% (39/40) | 100% (40/40) | 100% (40/40) |  |
| cat49 Rails 05 - Mailbox 06 - C > cat156 Rails 05 - Mailbox 02 - Flat - Long (7) | R>R | 9.8 | 25% (3/12) | 21% (3/14) | 38% (9/24) | noA 16, over 9, wide 6 |
| **LINE** cat138 Rails 04 - Street 02 - Flat - Medium > cat136 Rails 04 - Street 02 - Flat - Medium (1) | R>R | 5.9 | 100% (40/40) | 100% (40/40) | 98% (39/40) | wide 1 |
| **LINE** cat136 Rails 04 - Street 02 - Flat - Medium (1) > cat134 Rails 04 - Street 02 - Flat - Medium (2) | R>R | 0.2 | 100% (40/40) | 100% (40/40) | 100% (40/40) |  |
| **LINE** cat134 Rails 04 - Street 02 - Flat - Medium (2) > cat123 Rails 05 - Mailbox 02 - Flat - Long - small | R>R | 63.6 | 68% (27/40) | 78% (31/40) | 70% (28/40) | over 7, wide 5 |
| **LINE** cat123 Rails 05 - Mailbox 02 - Flat - Long - small > cat147 Jump Takeoff - 02 Small (8) | R>K | 47.1 | 94% (34/36) | 97% (33/34) | 97% (38/39) | wide 1, noA 1 |
| **LINE** cat147 Jump Takeoff - 02 Small (8) > cat186 Crater custom 01 - Volcano takeoff | K>K | 95.5 | 100% (36/36) | 100% (33/33) | 100% (40/40) |  |
| **LINE** cat186 Crater custom 01 - Volcano takeoff > cat155 Rails 05 - Mailbox 02 - Flat - Long (8) | K>R | 25.2 | 82% (33/40) | 74% (17/23) | 61% (14/23) | noA 17, over 9 |
| **LINE** cat155 Rails 05 - Mailbox 02 - Flat - Long (8) > cat156 Rails 05 - Mailbox 02 - Flat - Long (7) | R>R | 80.6 | 100% (38/38) | 100% (39/39) | 97% (38/39) | over 1, noA 1 |

Still under 60% after: 1 of 11 pairs.

## Petrov

| kind | before | feel | after |
|---|---|---|---|
| K>R | 60% | 58% | 67% |
| R>R | 36% | 40% | 59% |
| K>K | 77% | 77% | 79% |
| R>K | 91% | 91% | 90% |
| marked line pairs | 85% | 82% | 85% |

| A > B | kind | gap m | before | feel | after | why not (after) |
|---|---|---|---|---|---|---|
| **LINE** go2077 ParkKickFeature08 (64) > go2466 LONG_Triple_Pipes (1) | K>R | 6.8 | 90% (36/40) | 90% (36/40) | 97% (38/39) | noA 1, over 1 |
| go2186 ParkKickFeature08 (135) > go2080 ParkKickFeature08 (136) | K>K | 13.1 | 52% (21/40) | 56% (22/39) | 68% (27/40) | wide 13 |
| go2129 ParkKickFeature08 (140) > go2881 WallRAIL (2) | K>R | 3.2 | 88% (35/40) | 88% (35/40) | 95% (38/40) | over 2 |
| **LINE** go2126 ParkKickFeature08 (139) > go3712 Stair ledge | K>R | 7.1 | 75% (30/40) | 58% (22/38) | 76% (29/38) | wide 6, over 3, noA 2 |
| go2111 ParkKickFeature08 (138) > go1721 Flat pipe (8) | K>R | 15 | 70% (28/40) | 75% (30/40) | 75% (30/40) | over 10 |
| go2089 ParkKickFeature08 (162) > go2161 ParkKickFeature08 (75) | K>K | 43.1 | 100% (39/39) | 100% (35/35) | 100% (38/38) | noA 2 |
| go2117 ParkKickFeature08 (163) > go2161 ParkKickFeature08 (75) | K>K | 43.1 | 100% (30/30) | 100% (30/30) | 100% (30/30) | noA 10 |
| go2161 ParkKickFeature08 (75) > go209 RoofRail | K>R | 7.6 | 30% (12/40) | 32% (13/40) | 36% (14/39) | over 19, wide 6, noA 1 |
| go2200 ParkKickFeature08 (130) > go625 WallSlider | K>R | 2.1 | 62% (24/39) | 72% (28/39) | 90% (35/39) | over 2, wide 2, noA 1 |
| go2090 ParkKickFeature08 (128) > go2096 ParkKickFeature08 (74) | K>K | 34.5 | 38% (15/40) | 34% (12/35) | 50% (17/34) | wide 12, noA 6, short 5 |
| go2147 ParkKickFeature08 (137) > go2177 ParkKickFeature08 (132) | K>K | 12.3 | 66% (25/38) | 72% (29/40) | 72% (29/40) | wide 11 |
| **LINE** go2169 ParkKickFeature08 (125) > go1151 Garden Stairs - Flat down flat to long (1) | K>R | 2.8 | 100% (40/40) | 98% (39/40) | 95% (38/40) | over 2 |
| **LINE** go2121 ParkKickFeature08 (126) > go1611 Garden Stairs - Flat down (3) | K>R | 2.8 | 78% (31/40) | 75% (30/40) | 92% (36/39) | over 2, wide 1, noA 1 |
| go2127 ParkKickFeature08 (142) > go2464 LONG_Triple_Pipes (2) | K>R | 6.9 | 38% (15/40) | 40% (16/40) | 40% (16/40) | over 24 |
| go2088 ParkKickFeature08 (160) > go2117 ParkKickFeature08 (163) | K>K | 40.4 | 97% (33/34) | 92% (34/37) | 97% (35/36) | noA 4, wide 1 |
| go2104 ParkKickFeature08 (60) > go2146 ParkKickFeature08 (60) | K>K | 36.8 | 97% (37/38) | 95% (35/37) | 95% (35/37) | noA 3, short 1, wide 1 |
| go2176 ParkKickFeature08 (124) > go2194 ParkKickFeature08 (120) | K>K | 38.2 | 100% (29/29) | 100% (25/25) | 100% (25/25) | noA 15 |
| go2195 ParkKickFeature08 (87) > go2194 ParkKickFeature08 (120) | K>K | 31.9 | 100% (15/15) | 100% (21/21) | 100% (21/21) | noA 19 |
| go2191 ParkKickFeature08 (122) > go2160 ParkKickFeature08 (123) | K>K | 8.6 | 28% (11/39) | 25% (10/40) | 42% (17/40) | short 17, wide 6 |
| go2136 ParkKickFeature08 (49) > go351 Rail08 - Pipe - Longer | K>R | 18.2 | 23% (7/30) | 16% (5/32) | 42% (13/31) | over 18, noA 9 |
| go2181 ParkKickFeature08 (41) > go8693 Rail08 - Pipe (2) | K>R | 3.8 | 18% (7/40) | 10% (4/40) | 10% (4/39) | over 35, noA 1 |
| go2143 ParkKickFeature08 (48) > go397 Stairs - Y shape | K>R | 36.7 | 9% (3/33) | 0% (0/31) | 0% (0/31) | over 30, noA 9, wide 1 |
| go2156 ParkKickFeature08 (42) > go3109 ShortStraightKicker (19) | K>K | 38.1 | 79% (15/19) | 90% (19/21) | 86% (18/21) | noA 19, wide 2, short 1 |
| go2160 ParkKickFeature08 (123) > go2096 ParkKickFeature08 (74) | K>K | 40.9 | 69% (25/36) | 83% (30/36) | 82% (23/28) | noA 12, wide 5 |
| go2199 ParkKickFeature08 (121) > go2096 ParkKickFeature08 (74) | K>K | 34.1 | 100% (29/29) | 100% (17/17) | 97% (28/29) | noA 11, wide 1 |
| go2085 ParkKickFeature08 (143) > go2147 ParkKickFeature08 (137) | K>K | 28.5 | 100% (38/38) | 100% (39/39) | 100% (39/39) | noA 1 |
| go2130 ParkKickFeature08 (119) > go3700 Stair ledge | K>R | 16.3 | 60% (24/40) | 65% (26/40) | 80% (32/40) | over 8 |
| go2466 LONG_Triple_Pipes (1) > go2079 ParkKickFeature08 (161) | R>K | 25 | 100% (31/31) | 100% (34/34) | 100% (29/29) | noA 11 |
| go2881 WallRAIL (2) > go3712 Stair ledge | R>R | 6.2 | 97% (33/34) | 97% (33/34) | 97% (38/39) | over 1, noA 1 |
| go1721 Flat pipe (8) > go2117 ParkKickFeature08 (163) | R>K | 37.4 | 100% (37/37) | 97% (35/36) | 95% (37/39) | wide 2, noA 1 |
| go1721 Flat pipe (8) > go2089 ParkKickFeature08 (162) | R>K | 38.4 | 100% (34/34) | 97% (34/35) | 100% (37/37) | noA 3 |
| go209 RoofRail > go2203 ParkKickFeature08 (129) | R>K | 43.5 | 100% (15/15) | 100% (13/13) | 100% (21/21) | noA 19 |
| go625 WallSlider > go2090 ParkKickFeature08 (128) | R>K | 11.1 | 3% (1/30) | 9% (3/33) | 5% (2/39) | short 34, wide 3, noA 1 |
| go625 WallSlider > go397 Stairs - Y shape | R>R | 15.2 | 0% (0/24) | 0% (0/26) | 0% (0/34) | over 34, noA 6 |
| **LINE** go1151 Garden Stairs - Flat down flat to long (1) > go2121 ParkKickFeature08 (126) | R>K | 20.9 | 100% (33/33) | 100% (33/33) | 100% (31/31) | noA 9 |
| **LINE** go1611 Garden Stairs - Flat down (3) > go2118 ParkKickFeature08 (127) | R>K | 26.8 | 100% (29/29) | 100% (34/34) | 100% (38/38) | noA 2 |
| go8693 Rail08 - Pipe (2) > go351 Rail08 - Pipe - Longer | R>R | 2.3 | 0% (0/9) | 0% (0/7) | 11% (1/9) | noA 31, over 8 |
| go467 Rail 01 > go2096 ParkKickFeature08 (74) | R>K | 23.1 | 100% (7/7) | 100% (14/14) | 100% (17/17) | noA 23 |
| go1642 Big Red Ledge (1) > go2096 ParkKickFeature08 (74) | R>K | 26.3 | 100% (11/11) | 100% (9/9) | 100% (12/12) | noA 28 |
| go317 Stair ledge > go3700 Stair ledge | R>R | 2.2 | 7% (2/30) | 14% (3/22) | 100% (24/24) | noA 16 |
| go3700 Stair ledge > go2169 ParkKickFeature08 (125) | R>K | 26.5 | 100% (40/40) | 100% (40/40) | 100% (40/40) |  |
| go227 Red Ledge 02 > go2127 ParkKickFeature08 (142) | R>K | 24.1 | 100% (20/20) | 100% (17/17) | 100% (26/26) | noA 14 |
| **LINE** go2466 LONG_Triple_Pipes (1) > go2107 ParkKickFeature08 (148) | R>K | 27.1 | 97% (31/32) | 100% (34/34) | 94% (33/35) | noA 5, short 1, wide 1 |
| **LINE** go2107 ParkKickFeature08 (148) > go2129 ParkKickFeature08 (140) | K>K | 38.1 | 97% (38/39) | 95% (37/39) | 95% (38/40) | wide 2 |
| **LINE** go2129 ParkKickFeature08 (140) > go2126 ParkKickFeature08 (139) | K>K | 9.4 | 80% (32/40) | 72% (29/40) | 45% (17/38) | short 21, noA 2 |
| **LINE** go3712 Stair ledge > go2200 ParkKickFeature08 (130) | R>K | 113.4 | 100% (30/30) | 97% (35/36) | 100% (39/39) | noA 1 |
| **LINE** go2200 ParkKickFeature08 (130) > go2090 ParkKickFeature08 (128) | K>K | 37.9 | 16% (6/38) | 16% (6/38) | 21% (8/39) | wide 19, short 12, noA 1 |
| **LINE** go2090 ParkKickFeature08 (128) > go2169 ParkKickFeature08 (125) | K>K | 113.5 | 95% (37/39) | 92% (35/38) | 95% (37/39) | wide 2, noA 1 |
| **LINE** go2118 ParkKickFeature08 (127) > go4192 Garden Stairs - Flat down flat to long | K>R | 3.4 | 82% (32/39) | 74% (29/39) | 95% (38/40) | over 2 |

Still under 60% after: 12 of 49 pairs.
