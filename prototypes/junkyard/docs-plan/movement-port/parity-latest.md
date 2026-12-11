| # | Move | Kind | Shredders source | Ours | Shredders | Result | Note |
|---|---|---|---|---|---|---|---|
| G1 | Straight glide on the line (1.5 s stretches, pitch within 5 deg) | PORT | data | speed off Shredders' law by 0.4% (median), 0.4% (p90), 2 stretches | within 5% (p90) | PASS | Peak Park / Maple run Shredders' ground law (PARAMS.ground); worst at 80 m: 12.4 vs 12.4 m/s |
| G2.12 | Full-thumb carve radius at 12 m/s | TRUTH | data + fitted full lean | 7.5 m | ghost tightest 13.1 m; law at 45 deg 8.2 m; cap 6.7 m | PASS |  |
| G2.16 | Full-thumb carve radius at 16 m/s | TRUTH | data + fitted full lean | 11.3 m | ghost tightest 13.0 m; law at 45 deg 11.3 m; cap 9.3 m | PASS |  |
| G2.20 | Full-thumb carve radius at 20 m/s | TRUTH | data + fitted full lean | 14.4 m | ghost tightest 22.4 m; law at 45 deg 14.4 m; cap 11.8 m | PASS |  |
| G2.24 | Full-thumb carve radius at 24 m/s | TRUTH | data + fitted full lean | 18.3 m | ghost tightest 32.4 m; law at 45 deg 18.3 m; cap 15.0 m | PASS |  |
| G3 | Turn response: thumb to full, time to 63% of the turn | PORT | data (RotationTime 0.15, SmoothSpeed 12); the chase's first-order form fitted | 0.23 s | 0.25 s | PASS |  |
| G4 | Skid: the board leaves the travel (slip) in a speed check | PORT | data (skid yaw 25 deg, brake 90 deg: ActionRotationAngles) | 90.0 deg | 25 to 90 deg | PASS |  |
| G6 | Speed check held from 18 m/s on the flat: peak slow-down, speed after 2.5 s | PORT | fitted (MaxGravityCounter 9 m/s^2; no floor: a crawl) | 8.5 m/s^2, 3.0 m/s after 2.5 s | 9 m/s^2 (8 to 10), under 4 m/s | PASS |  |
| G7 | Crouch held 3 s: speed gained over riding | PORT | data (ActionPrepare adds none) | 0.00 m/s | 0 m/s | PASS | PARAMS.crouchPlain (coin, 11 Dec) |
| G8a | Pop: release to leaving the snow | PORT | data (MaxTakeoffTime 0.15) | 0.15 s | 0.15 s | PASS |  |
| G8b | Pop: crouch time to a full charge | PORT | data (ActionPrepare progress 0.3 s) | 0.30 s | 0.30 s | PASS |  |
| G8c | Pop: tap vs full charge, vertical speed | TRUTH | fitted (ghost flat take-offs, 0.5 to 4.5 m/s; ratio 0.4 : 1 from the code) | 1.43 / 3.91 m/s (ratio 0.37) | 0.4 : 1, full 3 to 4.5 m/s | PASS |  |
| G10a | Air gravity (real) | PORT | data (JumpGravity -10) | 10.0 m/s^2 | 10 m/s^2 | PASS | coin, 11 Dec ("fix them"): back to Shredders' 10; the trick clock follows |
| G10b | Air drag, horizontal (per m) | PORT | data | 0.01914 | 0.01914 | PASS |  |
| G12 | Landing keeps the speed along the snow (friction x impulse) | PORT | data (assumed form, fits the ghost within 2 m/s) | mu 0.012 | mu 0.012 | PASS |  |
| G14 | Board held on the snow after a landing | PORT | data (ActionLand minTime) | 0.2 s | 0.2 s | PASS |  |
| L1 | Peak Park top line: TP0 to TP6 time | TRUTH | data (ghost) | 51.3 s | 54.6 s | **FAIL** |  |
| L2.TP1 | Speed at TP1 | TRUTH | data (ghost) | 17.2 m/s | 19.0 m/s | PASS |  |
| L2.TP2 | Speed at TP2 | TRUTH | data (ghost) | 18.1 m/s | 19.5 m/s | PASS |  |
| L2.TP3 | Speed at TP3 | TRUTH | data (ghost) | 19.2 m/s | 18.2 m/s | PASS |  |
| L2.TP4 | Speed at TP4 | TRUTH | data (ghost) | 14.1 m/s | 12.5 m/s | PASS |  |
| L2.TP5 | Speed at TP5 | TRUTH | data (ghost) | 19.8 m/s | 19.8 m/s | PASS |  |
| L2.TP6 | Speed at TP6 | TRUTH | data (ghost) | 20.4 m/s | 22.3 m/s | PASS |  |
| L3.1 | Take-off 1 (terrain): speed / air time | TRUTH | data (ghost) | 15.1 m/s / 2.21 s | 15.5 m/s / 2.23 s | PASS | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.2 | Take-off 2 (PEAK-go3331): speed / air time | TRUTH | data (ghost) | 18.9 m/s / 3.92 s | 17.6 m/s / 3.40 s | **FAIL** | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.3 | Take-off 3 (PEAK-go7759): speed / air time | TRUTH | data (ghost) | 19.8 m/s / n/a s | 19.1 m/s / 1.29 s | **FAIL** | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.5 | Take-off 5 (PEAK-go1082): speed / air time | TRUTH | data (ghost) | 18.4 m/s / 2.87 s | 19.1 m/s / 3.10 s | PASS | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.6 | Take-off 6 (PEAK-go1087): speed / air time | TRUTH | data (ghost) | 17.3 m/s / 3.19 s | 15.5 m/s / 2.37 s | **FAIL** | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.7 | Take-off 7 (terrain): speed / air time | TRUTH | data (ghost) | 14.8 m/s / 2.19 s | 13.6 m/s / 2.60 s | **FAIL** | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.8 | Take-off 8 (PEAK-go7775): speed / air time | TRUTH | data (ghost) | 16.7 m/s / 1.93 s | 16.4 m/s / 2.06 s | PASS | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.9 | Take-off 9 (terrain): speed / air time | TRUTH | data (ghost) | 15.8 m/s / 2.03 s | 16.7 m/s / 2.00 s | PASS | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.10 | Take-off 10 (PEAK-go9934): speed / air time | TRUTH | data (ghost) | 17.8 m/s / 2.09 s | 16.6 m/s / 3.20 s | **FAIL** | air time in Shredders seconds (the air clock makes it shorter for the player) |
| L3.11 | Take-off 11 (terrain): speed / air time | TRUTH | data (ghost) | 17.5 m/s / 1.14 s | 18.0 m/s / 3.39 s | **FAIL** | air time in Shredders seconds (the air clock makes it shorter for the player) |
| A2a | Body: crouch depth (stretch) | PORT | data (PrepareStraight 0.62 m / 0.94) | 0.66 | 0.66 | PASS | FLOWLAYER.CROUCH_STRETCH 0.66 x GAIN 1 |
| A2b | Body: pop extension (stretch) | PORT | data (Ollie 1.075 m / 0.94) | 1.14 | 1.14 | PASS |  |
| A2c | Body: pop length | PORT | data (Ollie 0.15 s) | 0.15 s | 0.15 s | PASS |  |
| A3a | Body: held landing pose (stretch) | PORT | data (_LandIdle2 0.755 m / 0.94) | 0.80 | 0.80 | PASS |  |
| A1a | Body: carve apex (stretch) | PORT | data (CarveLeft 0.66 m / 0.94) | 0.70 | 0.70 | PASS |  |
| A1b | Body: carve board roll at full thumb | PORT | data (ActionRotationAngles Carve 40, slow 20) | 40 deg | 40 deg | PASS | coin found 45 "comic" (6 Dec); 40 is the data |
| A4a | Body: arms settle time | PORT | data (pose 0.1 + ArmRelaxTimeAdd 0.15) | 0.25 s | 0.25 s | PASS |  |
| A4b | Body: spine settle time | PORT | data (pose 0.1 + SpineRelaxTimeAdd 0.3) | 0.4 s | 0.40 s | PASS |  |
| C1.8 | Camera on the snow at 8 to 12 m/s: distance from the board | TRUTH | data (ghost camera) | 2.65 m | 2.5 m | PASS |  |
| C1.12 | Camera on the snow at 12 to 16 m/s: distance from the board | TRUTH | data (ghost camera) | 2.87 m | 2.79 m | PASS |  |
| C1.16 | Camera on the snow at 16 to 20 m/s: distance from the board | TRUTH | data (ghost camera) | 3.10 m | 3.25 m | PASS |  |
| C1.20 | Camera on the snow at 20 to 24 m/s: distance from the board | TRUTH | data (ghost camera) | 3.42 m | 3.53 m | PASS |  |
| C2 | Camera on the snow: distance behind along the travel (median) | TRUTH | data (ghost camera) | 2.42 m | 2.355 m | PASS |  |
| C3 | Camera in the air: behind / over the rider (median) | TRUTH | data (ghost camera) | 2.56 / 0.57 m | 2.603 / 0.552 m | PASS |  |
| C4 | Camera yaw lag on the snow (the delay that lines its heading up with the travel) | TRUTH | data (ghost camera) | 0.92 s | 1.033 s | PASS | PARAMS.camera: fitted to the ghost (StandardFollow's code is not decoded); ?cam=old for the game's |

41 of 48 pass.
