| # | Move | Kind | Shredders source | Ours | Shredders | Result | Note |
|---|---|---|---|---|---|---|---|
| G1 | Straight glide on the line (3 s stretches) | PORT | data | speed off Shredders' law by 1.3% (median), 8.5% (p90), 18 stretches | within 5% (p90) | **FAIL** | Peak Park / Maple run Shredders' ground law (PARAMS.ground); worst at 1480 m: 18.7 vs 15.2 m/s |
| G2.12 | Full-thumb carve radius at 12 m/s | TRUTH | data + fitted full lean | 7.5 m | ghost tightest 13.1 m; law at 45 deg 8.2 m; cap 6.7 m | PASS |  |
| G2.16 | Full-thumb carve radius at 16 m/s | TRUTH | data + fitted full lean | 11.3 m | ghost tightest 13.0 m; law at 45 deg 11.3 m; cap 9.3 m | PASS |  |
| G2.20 | Full-thumb carve radius at 20 m/s | TRUTH | data + fitted full lean | 14.5 m | ghost tightest 22.4 m; law at 45 deg 14.4 m; cap 11.8 m | PASS |  |
| G2.24 | Full-thumb carve radius at 24 m/s | TRUTH | data + fitted full lean | 17.8 m | ghost tightest 32.4 m; law at 45 deg 18.3 m; cap 15.0 m | PASS |  |
| G3 | Turn response: thumb to full, time to 63% of the turn | PORT | fitted | 0.01 s | 0.23 s (pose chase 0.15 s + 12/s low-pass) | **FAIL** |  |
| G4 | Skid: the board leaves the travel (slip) in a speed check | PORT | data (skid yaw 25 deg, brake 90 deg: ActionRotationAngles) | 0.0 deg | 25 to 90 deg | **FAIL** |  |
| G6 | Speed check: deceleration while held (first 1 s, 18 m/s) | TRUTH | data (ghost skid frames) | 13.1 m/s^2 | 6.7 m/s^2 | **FAIL** |  |
| G7 | Crouch held 3 s: speed gained over riding | PORT | data (ActionPrepare adds none) | 1.99 m/s | 0 m/s | **FAIL** | coin chose a tuck that builds speed (7 Dec): decision D2 |
| G8a | Pop: release to leaving the snow | PORT | data (MaxTakeoffTime 0.15) | 0.00 s | 0.15 s | **FAIL** |  |
| G8b | Pop: crouch time to a full charge | PORT | data (ActionPrepare progress 0.3 s) | 0.55 s | 0.30 s | **FAIL** |  |
| G8c | Pop: tap vs full charge, vertical speed | TRUTH | fitted (ghost flat take-offs, 0.5 to 4.5 m/s; ratio 0.4 : 1 from the code) | 2.33 / 4.52 m/s (ratio 0.52) | 0.4 : 1, full 3 to 4.5 m/s | **FAIL** |  |
| G10a | Air gravity (real) | PORT | data (JumpGravity -10) | 15.0 m/s^2 | 10 m/s^2 | **FAIL** | coin raised it to 15 on 9 Dec ("still floaty"): decision D1 |
| G10b | Air drag, horizontal (per m) | PORT | data | 0.01914 | 0.01914 | PASS |  |
| G12 | Landing keeps the speed along the snow (friction x impulse) | PORT | data (assumed form, fits the ghost within 2 m/s) | mu 0.012 | mu 0.012 | PASS |  |
| G14 | Board held on the snow after a landing | PORT | data (ActionLand minTime) | 0.2 s | 0.2 s | PASS |  |
| L1 | Peak Park top line: TP0 to TP6 time | TRUTH | data (ghost) | 49.1 s | 54.6 s | **FAIL** |  |
| L2.TP1 | Speed at TP1 | TRUTH | data (ghost) | 19.6 m/s | 19.0 m/s | PASS |  |
| L2.TP2 | Speed at TP2 | TRUTH | data (ghost) | 18.9 m/s | 19.5 m/s | PASS |  |
| L2.TP3 | Speed at TP3 | TRUTH | data (ghost) | 20.8 m/s | 18.2 m/s | **FAIL** |  |
| L2.TP4 | Speed at TP4 | TRUTH | data (ghost) | 13.7 m/s | 12.5 m/s | PASS |  |
| L2.TP5 | Speed at TP5 | TRUTH | data (ghost) | 19.2 m/s | 19.8 m/s | PASS |  |
| L2.TP6 | Speed at TP6 | TRUTH | data (ghost) | 22.6 m/s | 22.3 m/s | PASS |  |
| L3.1 | Take-off 1 (terrain): speed / air time | TRUTH | data (ghost) | 15.8 m/s / 2.29 s | 15.5 m/s / 2.23 s | PASS | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.2 | Take-off 2 (PEAK-go3331): speed / air time | TRUTH | data (ghost) | 19.0 m/s / 3.87 s | 17.6 m/s / 3.40 s | **FAIL** | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.3 | Take-off 3 (PEAK-go7759): speed / air time | TRUTH | data (ghost) | 21.7 m/s / n/a s | 19.1 m/s / 1.29 s | **FAIL** | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.5 | Take-off 5 (PEAK-go1082): speed / air time | TRUTH | data (ghost) | 18.5 m/s / 2.65 s | 19.1 m/s / 3.10 s | **FAIL** | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.6 | Take-off 6 (PEAK-go1087): speed / air time | TRUTH | data (ghost) | 17.9 m/s / 3.00 s | 15.5 m/s / 2.37 s | **FAIL** | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.7 | Take-off 7 (terrain): speed / air time | TRUTH | data (ghost) | 16.8 m/s / 2.61 s | 13.6 m/s / 2.60 s | **FAIL** | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.8 | Take-off 8 (PEAK-go7775): speed / air time | TRUTH | data (ghost) | 15.9 m/s / 1.57 s | 16.4 m/s / 2.06 s | **FAIL** | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.9 | Take-off 9 (terrain): speed / air time | TRUTH | data (ghost) | 16.6 m/s / 2.08 s | 16.7 m/s / 2.00 s | PASS | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.10 | Take-off 10 (PEAK-go9934): speed / air time | TRUTH | data (ghost) | 14.2 m/s / 2.50 s | 16.6 m/s / 3.20 s | **FAIL** | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.11 | Take-off 11 (PEAK-go7750): speed / air time | TRUTH | data (ghost) | 17.3 m/s / 3.26 s | 18.0 m/s / 3.39 s | PASS | air time in Shredders seconds (the air clock makes it shorter for the player) |
| A2a | Body: crouch depth (stretch) | PORT | data (PrepareStraight 0.62 m / 0.94) | 0.42 | 0.66 | **FAIL** | FLOWLAYER.CROUCH_STRETCH 0.61 x GAIN 1.5 |
| A2b | Body: pop extension (stretch) | PORT | data (Ollie 1.075 m / 0.94) | 1.33 | 1.14 | **FAIL** |  |
| A2c | Body: pop length | PORT | data (Ollie 0.15 s) | 0.15 s | 0.15 s | PASS |  |
| A3a | Body: held landing pose (stretch) | PORT | data (_LandIdle2 0.755 m / 0.94) | 0.63 | 0.80 | **FAIL** |  |
| A1a | Body: carve apex (stretch) | PORT | data (CarveLeft 0.66 m / 0.94) | 0.49 | 0.70 | **FAIL** |  |
| A1b | Body: carve board roll at full thumb | PORT | data (ActionRotationAngles Carve 40, slow 20) | 30 deg | 40 deg | **FAIL** | coin found 45 "comic" (6 Dec); 40 is the data |
| A4a | Body: arms settle time | PORT | data (pose 0.1 + ArmRelaxTimeAdd 0.15) | 0.25 s | 0.25 s | PASS |  |
| A4b | Body: spine settle time | PORT | data (pose 0.1 + SpineRelaxTimeAdd 0.3) | 0.4 s | 0.40 s | PASS |  |
| C1 | Camera: distance, height, pitch and lag on the snow vs the ghost camera | TRUTH | data (ghost camera) | not measured yet | dist 3.278 m, behind 2.355 m, yaw lag 1.033 s | **FAIL** | batch 4 |

18 of 42 pass.
