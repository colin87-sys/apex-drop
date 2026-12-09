# Feature audit: peak

```
{
 "line": "peak",
 "records": 334,
 "built": 320,
 "features": 239,
 "flagged": 9,
 "byFlag": {
  "FLOAT": 1,
  "MOLDER": 1,
  "NOCOLL": 2,
  "GROUND": 4,
  "KICKER": 1,
  "HIGH": 1
 },
 "byCls": {
  "kicker (built)": 128,
  "rail (built)": 87,
  "shape (built)": 24,
  "molder (not built (terrain molder))": 13,
  "scenery (built)": 81,
  "kicker (not built)": 1
 }
}
```

| flags | id | name | class | x, z | foot (m) | rails: clearance min..max, in snow, unsupported span, drawn | kicker H / L | notes |
|---|---|---|---|---|---|---|---|---|
|  | PEAK-go3331 | Jump Takeoff - 06 Large | kicker | 62, -181.26 | -9.11 |  | 6.486 / 16.571 |  |
|  | PEAK-go7768 | Jump Takeoff - 03 Small | kicker | 82.81, -180.32 | -1.14 |  | 0.67 / 7.243 |  |
|  | PEAK-go7798 | Rails 03 - Tanker 02 - Flat - Medium (1) | rail | 75, -191.17 | -2.65 | 0.7..1.27, 0, 7.19, own mesh |  |  |
|  | PEAK-go7769 | Jump Takeoff - 03 Small (8) | kicker | 52.83, -168.29 | -4.08 |  | 1.236 / 13.778 |  |
|  | PEAK-go9504 | Rails 03 - Tanker 05 - Flat down - Small | rail | 41.47, -183.59 | -1.89 | 1.12..1.52, 0, 12.6, own mesh |  |  |
|  | PEAK-go7759 | Jump Takeoff - 03 Small (1) | kicker | 14.49, -246.09 | -6.88 |  | 2.376 / 13.676 |  |
|  | PEAK-go7948 | WoodenFeature_FallenTree (2) | rail | 6, -259.31 | -1.7 | -1.37..6.09, 0.07, 17.04, own mesh |  | stands -1.37 to 6.09 m over the ground, fed by kicker go7759 0.0 m |
|  | PEAK-go7752 | Jump Takeoff - 03 Small (2) | kicker | 6.26, -233.84 | -8.29 |  | 4.662 / 14.087 |  |
|  | PEAK-go1082 | ParkKickFeature08 (99) | kicker | -51.95, -303.25 | -0.61 |  | 2.338 / 7.76 |  |
|  | PEAK-go1087 | ParkKickFeature08 (107) | kicker | -156.2, -248.57 | -0.44 |  | 4.348 / 9.466 |  |
|  | PEAK-go7775 | Jump Takeoff - 03 Small (5) | kicker | -285.18, -278.52 | -2.04 |  | 1.172 / 7.802 |  |
|  | PEAK-go7757 | Jump Takeoff - 03 Small (6) | kicker | -270.43, -271.58 | -1.51 |  | 1.269 / 5.37 |  |
|  | PEAK-go7749 | Jump Takeoff - 03 Small (7) | kicker | -279.58, -260.51 | -2.69 |  | 1.191 / 8.369 |  |
|  | PEAK-go7770 | Jump Takeoff - 03 Small (4) | kicker | -278.53, -268.52 | -4.11 |  | 1.812 / 7.157 |  |
|  | PEAK-go7748 | Jump Takeoff - 03 Small (3) | kicker | -276.59, -283.5 | -0.64 |  | 4.954 / 8.34 |  |
|  | PEAK-go7763 | Jump Takeoff - 03 Small (10) | kicker | -298.56, -270.69 | -0.08 |  | 3.719 / 9.25 |  |
|  | PEAK-go7766 | Jump Takeoff - 03 Small (9) | kicker | -294.48, -275.93 | -0.04 |  | 2.254 / 11.25 |  |
| FLOAT | PEAK-go8158 | Rails 02 - Pipe 03 - Flat - Long | rail | -282.93, -281.85 | -1.92 | 1.87..2.2, 0, 15.13, own mesh |  | stands 1.87 to 2.2 m over the ground, fed by kicker go7775 0.6 m, go7757 0.0 m, go7748 0.0 m |
|  | PEAK-go8159 | Rails 02 - Pipe 03 - Flat - Long (1) | rail | -297.9, -293.02 | -2.54 | 1.35..1.52, 0, 12.65, own mesh |  |  |
|  | PEAK-go9657 | Rails 02 - Pipe 02 - Flat - Medium (1) | rail | -289.03, -268.05 | -0.19 | 3.49..3.49, 0, 9.65, own mesh |  | stands 3.49 to 3.49 m over the ground, fed by kicker go7748 0.0 m |
|  | PEAK-go9658 | Rails 02 - Pipe 02 - Flat - Medium | rail | -290, -277.71 | -0.88 | 1.07..1.07, 0, 9.65, own mesh |  |  |
|  | PEAK-go5805 | Rail shapes - Spine 02 Half | shape | -266.05, -281.74 | -8.41 |  |  |  |
|  | PEAK-go7984 | Rail shapes - Pad 01 | shape | -276.72, -289.13 | -8.34 |  |  |  |
|  | PEAK-go7981 | Rail shapes - Pad 01 (1) | shape | -293.65, -272.01 | -1.62 |  |  |  |
| MOLDER NOCOLL | PEAK-go5847 | Rail Platform 02 - Down rails | shape | -294.89, -288.26 | -7.78 |  |  |  |
|  | PEAK-go1071 | ParkKickFeature08 (110) | kicker | -366.33, -301.57 | -1.04 |  | 0.961 / 6.408 |  |
|  | PEAK-go9934 | Jump Takeoff - 02 Small (2) | kicker | -452.58, -298.9 | -9.6 |  | 5.673 / 15.496 |  |
|  | PEAK-go9937 | Jump Takeoff - 02 Small (1) | kicker | -448.76, -310.59 | -6.93 |  | 2.852 / 12.297 |  |
|  | PEAK-go4859 | Rails 02 - Pipe 22 - Single pipe | rail | -455.73, -310.56 | 0.15 | -0.36..7.16, 0, 9.4, own mesh |  | stands -0.36 to 7.16 m over the ground, fed by kicker go9937 0.0 m |
|  | PEAK-go7750 | Jump Takeoff - 03 Small (3) | kicker | -530.48, -330.28 | -7.3 |  | 5.484 / 17.683 |  |
|  | PEAK-go6648 | Landing 03 - Straight (1) | molder (not built (terrain molder)) | 104.71, -120.66 |  |  |  |  |
|  | PEAK-go3227 | Landing 04 - Straight (6) | molder (not built (terrain molder)) | 38.11, -187.76 |  |  |  |  |
|  | PEAK-go3221 | Landing 04 - Straight (5) | molder (not built (terrain molder)) | 62.33, -210 |  |  |  |  |
|  | PEAK-go3228 | Landing 04 - Straight | molder (not built (terrain molder)) | 49.02, -201.75 |  |  |  |  |
|  | PEAK-go785 | Gnarnia park molding | molder (not built (terrain molder)) | 32.01, -229.36 |  |  |  |  |
|  | PEAK-go1044 | ParkKickFeature08 (142) | kicker | 124.21, -122.68 | -0.15 |  | 0.697 / 5.096 |  |
|  | PEAK-go2276 | Rails 01 - Thin bar 03 - Flat - Long (1) | rail | 126.27, -134.92 | -1.7 | -0.03..-0.03, 0, 0, own mesh |  |  |
|  | PEAK-go1106 | ParkKickFeature08 (101) | kicker | 50.64, -255.29 | -1.79 |  | 2.53 / 9.079 |  |
|  | PEAK-go7773 | Jump Takeoff - 03 Small (14) | kicker | 35.71, -247.06 | -9.2 |  | 5.084 / 10.014 |  |
|  | PEAK-go3222 | Landing 04 - Straight (3) | molder (not built (terrain molder)) | -12.12, -252.42 |  |  |  |  |
|  | PEAK-go3274 | Rails 02 - Pipe 23 - Pole Jam - Small | rail | 28.73, -309.12 | -1.54 | -0.42..2.43, 0.12, 2.72, own mesh |  |  |
|  | PEAK-go7587 | Hip 01 - Small - Left 1 | kicker | -33.36, -331.76 | -0.7 |  |  | ride mesh, no kicker record |
|  | PEAK-go3223 | Landing 04 - Straight (2) | molder (not built (terrain molder)) | -91.79, -250.46 |  |  |  |  |
|  | PEAK-go9148 | QP Takeoff 06 - Large - Right | kicker | -148.89, -284.38 | -5.29 |  |  | ride mesh, no kicker record |
|  | PEAK-go3224 | Landing 04 - Straight (4) | molder (not built (terrain molder)) | -172.49, -290.86 |  |  |  |  |
|  | PEAK-go1091 | ParkKickFeature08 (146) | kicker | -237.36, -264.03 | -5.02 |  | 2.283 / 6.668 |  |
|  | PEAK-go1053 | ParkKickFeature08 (108) | kicker | -285.95, -297.79 | -1.12 |  | 1.812 / 7.206 |  |
|  | PEAK-go4844 | Landing 02 - Straight | molder (not built (terrain molder)) | -303.75, -327.08 |  |  |  |  |
|  | PEAK-go1077 | ParkKickFeature08 (147) | kicker | -343.78, -339.17 | -9.35 |  |  | ride mesh, no kicker record |
|  | PEAK-go1094 | ParkKickFeature08 (119) | kicker | -372.99, -346.03 | -1.14 |  | 3.091 / 8.171 |  |
|  | PEAK-go1055 | ParkKickFeature08 (109) | kicker | -367.52, -289.77 | -0.52 |  | 0.809 / 5.491 |  |
|  | PEAK-go7982 | Rail shapes - Pad 01 (2) | shape | -371.03, -291.56 | -5.76 |  |  |  |
|  | PEAK-go9606 | Rails 01 - Thin bar 02 - Flat - Medium | rail | -377.8, -284.41 | -1.42 | -0.03..-0.03, 0, 0, own mesh |  |  |
|  | PEAK-go4158 | Rail shapes - Pad 02 | shape | -380.65, -294.2 | -3.56 |  |  |  |
|  | PEAK-go3276 | Rails 02 - Pipe 23 - Pole Jam - Small (1) | rail | -483.53, -263.5 | -2.09 | -1.41..1.93, 0.39, 0.99, own mesh |  |  |
|  | PEAK-go1074 | ParkKickFeature08 (111) | kicker | -486.34, -271.19 | -0.03 |  | 1.045 / 8.289 |  |
|  | PEAK-go1103 | ParkKickFeature08 (116) | kicker | -491.43, -286.09 | -0.54 |  | 1.039 / 6.45 |  |
|  | PEAK-go1075 | ParkKickFeature08 (115) | kicker | -495.05, -281 | -0.55 |  | 0.521 / 4.653 |  |
|  | PEAK-go9607 | Rails 01 - Thin bar 02 - Flat - Medium (2) | rail | -496.25, -276.82 | -1.59 | -0.03..-0.03, 0, 0, own mesh |  |  |
|  | PEAK-go7983 | Rail shapes - Pad 01 | shape | -500.92, -268.66 | -7 |  |  |  |
|  | PEAK-go6612 | Rails 02 - Pipe 16 - Machete | rail | -508.9, -272.94 | -2.82 | 1.32..4.08, 0, 22.33, own mesh |  |  |
|  | PEAK-go4159 | Rail shapes - Pad 02 (1) | shape | -506.68, -292.68 | -4.16 |  |  |  |
|  | PEAK-go7802 | Rails 03 - Tanker 02 - Flat - Medium | rail | -506.64, -295.37 | 0.15 | 0.76..0.76, 0, 8.43, own mesh |  |  |
|  | PEAK-go2277 | Rails 01 - Thin bar 03 - Flat - Long | rail | -512.16, -285.7 | -1.4 | -0.15..-0.03, 0, 0, own mesh |  |  |
|  | PEAK-go9848 | Rail shapes - Spine 03 front takeoff | kicker | -557.02, -304.34 | -2.57 |  |  | ride mesh, no kicker record |
|  | PEAK-go9747 | Rails 02 - Pipe 05 - Flat down | rail | -562.15, -309.58 | -0.99 | -0.29..1.81, 0, 15.07, own mesh |  |  |
|  | PEAK-go1059 | ParkKickFeature08 (151) | kicker | -623.61, -402.31 | -1.14 |  | 0.57 / 2.835 |  |
|  | PEAK-go9655 | Rails 02 - Pipe 02 - Flat - Medium (3) | rail | -631.95, -407.28 |  | 0.72..0.92, 0, 0, generated tube + posts |  |  |
|  | PEAK-go700 | Rock01 | scenery | 19.02, -265.26 | -9.71 |  |  |  |
|  | PEAK-go701 | FlagsPivot | scenery | 22.75, -263.5 | 4.18 |  |  |  |
|  | PEAK-go736 | FlagsPivot (3) | scenery | -239.68, -288.56 | 12.22 |  |  |  |
|  | PEAK-go739 | FlagsPivot | scenery | 21.34, -256.14 | 5.66 |  |  |  |
|  | PEAK-go745 | Rock01 (1) | scenery | 27.35, -258.58 | -2.89 |  |  |  |
|  | PEAK-go813 | Rock07 (10) | scenery | 23.26, -253.24 | -7.64 |  |  |  |
|  | PEAK-go817 | Rock07 (19) | scenery | -51.94, -262.05 | -10.34 |  |  |  |
|  | PEAK-go819 | Rock07 (4) | scenery | -192.8, -254.52 | -10.25 |  |  |  |
|  | PEAK-go822 | Rock07 (17) | scenery | -48.8, -293.52 | -10.65 |  |  |  |
|  | PEAK-go824 | Rock07 (3) | scenery | -204.27, -253.64 | -11.16 |  |  |  |
|  | PEAK-go825 | Rock07 (16) | scenery | -75, -305.92 | -11.65 |  |  |  |
|  | PEAK-go827 | Rock07 (12) | scenery | -32.8, -325.41 | -14.06 |  |  |  |
|  | PEAK-go829 | Rock07 (18) | scenery | -55.3, -292.62 | -17.35 |  |  |  |
|  | PEAK-go831 | Rock07 (15) | scenery | -45.02, -311.26 | -2.73 |  |  |  |
|  | PEAK-go838 | Rock07 (11) | scenery | 28.34, -254.35 | -3.84 |  |  |  |
|  | PEAK-go839 | Rock07 (20) | scenery | -238.24, -241.26 | -10.24 |  |  |  |
|  | PEAK-go842 | Rock07 (27) | scenery | -294.63, -304.12 | -10.1 |  |  |  |
|  | PEAK-go846 | Rock07 (14) | scenery | -57.32, -310.39 | -9.69 |  |  |  |
|  | PEAK-go848 | Rock07 (21) | scenery | -238.99, -246.42 | -5.32 |  |  |  |
|  | PEAK-go849 | Rock07 (13) | scenery | -36.11, -324.45 | -4.54 |  |  |  |
|  | PEAK-go5762 | Pillar_01_Prefab_01 (4) | scenery | -13.86, -262.09 | -0.42 |  |  |  |
|  | PEAK-go5767 | Pillar_01_Prefab_01 (5) | scenery | -78.12, -266.17 | -0.52 |  |  |  |
|  | PEAK-go5774 | Pillar_01_Prefab_01 (3) | scenery | 66.87, -211.66 | -0.42 |  |  |  |
|  | PEAK-go5782 | Pillar_01_Prefab_01 (2) | scenery | -172.54, -272.11 | -0.42 |  |  |  |
|  | PEAK-go5793 | Pillar_01_Prefab_01 (11) | scenery | -544.19, -353.36 | -0.42 |  |  |  |
|  | PEAK-go5795 | Pillar_01_Prefab_01 (12) | scenery | -556.59, -327.42 | -0.44 |  |  |  |
|  | PEAK-go5798 | Pillar_01_Prefab_01 (9) | scenery | -467.49, -320.07 | -0.42 |  |  |  |
|  | PEAK-go5799 | Pillar_01_Prefab_01 (10) | scenery | -476.71, -292.19 | -0.42 |  |  |  |
|  | PEAK-go7466 | WoodenEagle (5) | scenery | -240.74, -294.43 | 5.8 |  |  |  |
|  | PEAK-go7677 | WoodenEagle | scenery | 19.17, -261.28 | 0.95 |  |  |  |
|  | PEAK-go7793 | Helipad (4) | scenery | 0.4, 19.02 | 3.4 |  |  |  |
|  | PEAK-go7972 | Floor_04_Prefab_01 (2) | scenery | 60.79, -66.48 | -2.56 |  |  |  |
|  | PEAK-go8077 | billboard | scenery | -385.47, -341.34 | -22.9 |  |  |  |
|  | PEAK-go9189 | Frame_01_Prefab_01 (1) | scenery | -615.65, -375.68 | -7.27 |  |  |  |
|  | PEAK-go9190 | Frame_01_Prefab_01 | scenery | 108.9, -119.36 | -2.51 |  |  |  |
|  | PEAK-go9802 | Tibetan_House_03_Prefab_01 (8) | scenery | 70.22, -68.64 | -1.52 |  |  |  |
|  | PEAK-go9826 | PillarsAndFlags (2) | scenery | -367.03, -301.4 | -0.62 |  |  |  |
|  | PEAK-go720 | RailPlacer (2) | rail | -117.72, -327.35 |  | 0.07..1.53, 0, 0, generated tube + posts |  |  |
|  | PEAK-go734 | Banked corner 01 (2) | shape | -722.65, -1002.7 | -2.09 |  |  |  |
|  | PEAK-go780 | Banked corner 01 (1) | shape | -548.9, -1103.02 | -2.46 |  |  |  |
|  | PEAK-go790 | RailPlacer (1) | rail | -114.98, -336.95 |  | 0.1..1.4, 0, 0, generated tube + posts |  |  |
| NOCOLL | PEAK-go796 | BCM_Left_Kicker01 | kicker | -245.1, -326.51 | -1.52 |  |  |  |
|  | PEAK-go1032 | ParkKickFeature08 (166) | kicker | -736.32, -711.96 | -0.51 |  | 0.897 / 8.836 |  |
|  | PEAK-go1033 | ParkKickFeature08 (138) | kicker | -348.83, -263.78 | -4.16 |  | 3.951 / 10.147 |  |
|  | PEAK-go1034 | ParkKickFeature08 (132) | kicker | -72.48, -377.86 | -0.09 |  | 0.45 / 5.546 |  |
|  | PEAK-go1035 | ParkKickFeature08 (149) | kicker | -199.29, -455.98 | -0.84 |  | 0.614 / 3.937 |  |
|  | PEAK-go1036 | ParkKickFeature08 (135) | kicker | 61.07, -388.84 | -0.22 |  | 0.629 / 6.934 |  |
|  | PEAK-go1037 | ParkKickFeature08 (154) | kicker (not built) | -250.1, -353.3 |  |  |  |  |
|  | PEAK-go1038 | ParkKickFeature08 (155) | kicker | -565.87, -771.64 | -0.4 |  | 0.735 / 5.892 |  |
|  | PEAK-go1039 | ParkKickFeature08 (159) | kicker | -657.33, -729.02 | -0.66 |  | 0.796 / 4.195 |  |
|  | PEAK-go1041 | ParkKickFeature08 (148) | kicker | -668.87, -390.96 | -2.72 |  | 0.89 / 6.087 |  |
|  | PEAK-go1042 | ParkKickFeature08 (154) | kicker | -275.91, -357.1 | -0.04 |  | 0.5 / 4.281 |  |
|  | PEAK-go1043 | ParkKickFeature08 (139) | kicker | -780.72, -1227.24 | -5.31 |  | 4.669 / 17.982 |  |
|  | PEAK-go1045 | ParkKickFeature08 (167) | kicker | -498.55, -1110.19 | -0.4 |  | 0.688 / 3.312 |  |
|  | PEAK-go1046 | ParkKickFeature08 (163) | kicker | -507.27, -1106.96 | -0.53 |  | 0.682 / 9.312 |  |
|  | PEAK-go1047 | ParkKickFeature08 (124) | kicker | 77.74, -263.77 | -0.21 |  | 0.349 / 4.358 |  |
|  | PEAK-go1048 | ParkKickFeature08 (152) | kicker | -120.47, -467.63 | -1.65 |  | 0.787 / 6.08 |  |
|  | PEAK-go1049 | ParkKickFeature08 (154) | kicker | -196.3, -385.65 | -0.33 |  | 1.649 / 8.75 |  |
|  | PEAK-go1050 | ParkKickFeature08 (162) | kicker | -524.29, -1111.85 | -1.47 |  | 1.18 / 2.465 |  |
|  | PEAK-go1051 | ParkKickFeature08 (102) | kicker | -91.38, -336.5 | -1.59 |  | 3.411 / 11.375 |  |
|  | PEAK-go1052 | ParkKickFeature08 (130) | kicker | -171.72, -395.1 | -0.6 |  | 1.293 / 7.499 |  |
|  | PEAK-go1054 | ParkKickFeature08 (170) | kicker | -221.31, -455.45 | -0.18 |  | 1.052 / 5.895 |  |
|  | PEAK-go1056 | ParkKickFeature08 (141) | kicker | 138.3, -259.65 | -0.28 |  | 0.529 / 4.845 |  |
|  | PEAK-go1057 | ParkKickFeature08 (136) | kicker | -254.02, -340.33 | -0.81 |  | 1.431 / 7.428 |  |
|  | PEAK-go1060 | ParkKickFeature08 (174) | kicker | -728.09, -1255.77 | -0.11 |  | 0.784 / 7.879 |  |
|  | PEAK-go1061 | ParkKickFeature08 (128) | kicker | -85.44, -388.51 | -0.06 |  | 0.31 / 4.913 |  |
|  | PEAK-go1062 | ParkKickFeature08 (118) | kicker | -326.21, -357.38 | -5.68 |  | 4.584 / 12.199 |  |
|  | PEAK-go1063 | ParkKickFeature08 (112) | kicker | -493.37, -264.24 | -0.2 |  | 0.818 / 5.162 |  |
| GROUND | PEAK-go1064 | ParkKickFeature08 (102) | kicker | -769.66, -1020.2 | -2.8 |  | 0.881 / 11.423 | our ground -0.54 m from Shredders' under it |
|  | PEAK-go1065 | ParkKickFeature08 (168) | kicker | -550.54, -1203.15 | -0.24 |  | 1.351 / 5.345 |  |
|  | PEAK-go1066 | ParkKickFeature08 (123) | kicker | 87.21, -272.25 | -0.17 |  | 0.4 / 4.381 |  |
|  | PEAK-go1067 | ParkKickFeature08 (114) | kicker | -494.99, -253.89 | -0.06 |  | 1.045 / 8.289 |  |
|  | PEAK-go1068 | ParkKickFeature08 (122) | kicker | -663.88, -425.29 | -0.4 |  | 0.615 / 4.285 |  |
|  | PEAK-go1069 | ParkKickFeature08 (127) | kicker | -38.41, -384.97 | -0.55 |  | 0.594 / 5.125 |  |
|  | PEAK-go1070 | ParkKickFeature08 (171) | kicker | -500.41, -1199.33 | -0.21 |  | 0.643 / 7.043 |  |
|  | PEAK-go1072 | ParkKickFeature08 (169) | kicker | -540.02, -1101.39 | -0.58 |  | 0.924 / 6.551 |  |
|  | PEAK-go1073 | ParkKickFeature08 (154) | kicker | -657.14, -740.5 | -0.4 |  | 0.418 / 3.98 |  |
|  | PEAK-go1076 | ParkKickFeature08 (150) | kicker | -201.91, -458.49 | -0.59 |  | 0.954 / 5.189 |  |
|  | PEAK-go1079 | ParkKickFeature08 (121) | kicker | -333.69, -239.25 | -0.4 |  | 0.566 / 6.554 |  |
|  | PEAK-go1080 | ParkKickFeature08 (103) | kicker | -794.65, -1142.13 | -3.54 |  | 2.571 / 7.038 |  |
|  | PEAK-go1081 | ParkKickFeature08 (131) | kicker | -83.89, -401.55 | -1.21 |  | 0.31 / 4.512 |  |
|  | PEAK-go1083 | ParkKickFeature08 (117) | kicker | -511.37, -246.77 | -0.79 |  | 2.561 / 6.793 |  |
|  | PEAK-go1084 | ParkKickFeature08 (172) | kicker | -560.75, -1216.38 | -2.02 |  | 0.713 / 10.773 |  |
|  | PEAK-go1085 | ParkKickFeature08 (156) | kicker | -550.45, -781.59 | -0.7 |  | 0.274 / 10.708 |  |
|  | PEAK-go1086 | ParkKickFeature08 (125) | kicker | 40.21, -328.42 | -0.05 |  | 0.459 / 6.235 |  |
|  | PEAK-go1088 | ParkKickFeature08 (134) | kicker | 61.09, -328.36 | -0.16 |  | 0.68 / 6.097 |  |
|  | PEAK-go1089 | ParkKickFeature08 (164) | kicker | -506.92, -1203.94 | -0.06 |  | 0.805 / 8.397 |  |
|  | PEAK-go1090 | ParkKickFeature08 (129) | kicker | -169.41, -400.69 | -0.52 |  | 1.132 / 5.422 |  |
|  | PEAK-go1092 | ParkKickFeature08 (153) | kicker | -646.62, -724.5 | -0.19 |  | 0.508 / 7.654 |  |
|  | PEAK-go1093 | ParkKickFeature08 (158) | kicker | -581.14, -773.41 | -0.33 |  | 0.723 / 11.872 |  |
|  | PEAK-go1095 | ParkKickFeature08 (113) | kicker | -502.12, -253.82 | -0.11 |  | 0.492 / 4.111 |  |
|  | PEAK-go1096 | ParkKickFeature08 (161) | kicker | -551.2, -1070.38 | -1.04 |  | 1.168 / 11.875 |  |
|  | PEAK-go1097 | ParkKickFeature08 (157) | kicker | -575.59, -788.79 | -2.24 |  | 0.62 / 13.24 |  |
|  | PEAK-go1098 | ParkKickFeature08 (165) | kicker | -713.99, -705.75 | -5.09 |  | 0.679 / 13.161 |  |
|  | PEAK-go1099 | ParkKickFeature08 (100) | kicker | 125.37, -175.33 | -0.91 |  | 2.122 / 5.812 |  |
| GROUND | PEAK-go1100 | ParkKickFeature08 (106) | kicker | -308.39, -2.85 | 0.15 |  | 9.303 / 15.5 | our ground -5.94 m from Shredders' under it |
|  | PEAK-go1101 | ParkKickFeature08 (133) | kicker | -301.35, -373.04 | -1.32 |  | 4.691 / 11.685 |  |
| GROUND | PEAK-go1102 | ParkKickFeature08 (105) | kicker | -170.97, 12.29 | -0.77 |  | 5.759 / 12.288 | our ground -3.23 m from Shredders' under it |
|  | PEAK-go1104 | ParkKickFeature08 (173) | kicker | -718.67, -1248.43 | -0.21 |  | 0.604 / 8.351 |  |
|  | PEAK-go1105 | ParkKickFeature08 (140) | kicker | 157.61, -184.44 | -0.15 |  | 0.864 / 7.023 |  |
|  | PEAK-go1107 | ParkKickFeature08 (126) | kicker | 33.12, -316.99 | 0 |  | 0.982 / 9.249 |  |
|  | PEAK-go1108 | ParkKickFeature08 (145) | kicker | 53.76, -397.77 | -0.22 |  | 0.258 / 3.143 |  |
|  | PEAK-go1280 | Wall 04 - Pipe - Large single (2) | rail | -56.63, -434.36 | 1.31 | -0.21..-0.21, 0, 0, own mesh |  |  |
|  | PEAK-go1281 | Wall 04 - Pipe - Large single (1) | rail | -541.41, -1215.84 | -1.2 | -0.21..-0.21, 0, 0, generated tube + posts |  |  |
|  | PEAK-go1282 | Wall 04 - Pipe - Large single | rail | -524.58, -1061.15 | -2.45 | -0.21..-0.21, 0, 0, generated tube + posts |  |  |
|  | PEAK-go1449 | Rails 01 - Thin bar 04 - Flat - Extra long (1) | rail | -630.66, -733.75 |  | 1.53..1.87, 0, 0, generated tube + posts |  | stands 1.53 to 1.87 m over the ground, fed by kicker go1092 0.0 m |
|  | PEAK-go1450 | Rails 01 - Thin bar 04 - Flat - Extra long | rail | 67.91, -275.5 | -1.76 | -0.06..-0.06, 0, 0, own mesh |  |  |
|  | PEAK-go1520 | Jump features - Rounded QP | kicker | -455.08, -863.56 | -9.98 |  |  | ride mesh, no kicker record (NOT_KICKERS) |
|  | PEAK-go1521 | Jump features - Rounded QP (1) | kicker | -675.74, -933.07 | -24.41 |  |  | ride mesh, no kicker record (NOT_KICKERS) |
|  | PEAK-go2297 | Hip 04 - Large - Left | kicker | -618.89, -1027.36 | -1.27 |  |  | ride mesh, no kicker record |
|  | PEAK-go2375 | Rails 01 - Thin bar 09 - Up down - Small | rail | -507.69, -261.07 | -2.14 | 1.44..1.7, 0, 2.44, own mesh |  |  |
|  | PEAK-go3120 | Rails 02 - Pipe 11 - Rainbow | rail | -498.51, -1124.57 |  | 1.76..4.24, 0, 0, generated tube + posts |  | stands 1.76 to 4.24 m over the ground, fed by kicker go1045 0.0 m |
|  | PEAK-go3125 | Hip 03 - Small - Right 1 | kicker | 159.26, -289.96 | -0.32 |  |  | ride mesh, no kicker record |
|  | PEAK-go3157 | Rails 03 - Tanker 03 - Flat - Long (2) | rail | -51.17, -390.97 |  | 0.82..0.82, 0, 0, generated tube + posts |  |  |
|  | PEAK-go3158 | Rails 03 - Tanker 03 - Flat - Long (1) | rail | -70.62, -413.65 |  | 0.72..0.79, 0, 0, generated tube + posts |  |  |
|  | PEAK-go3159 | Rails 03 - Tanker 03 - Flat - Long | rail | -520.35, -1215.88 |  | 1..3.46, 0, 0, generated tube + posts |  |  |
|  | PEAK-go3160 | Rails 03 - Tanker 03 - Flat - Long (3) | rail | 53.25, -340.46 |  | 0.81..0.87, 0, 0, generated tube + posts |  |  |
|  | PEAK-go3225 | Landing 04 - Straight (1) | molder (not built (terrain molder)) | -386.39, -181.66 |  |  |  |  |
|  | PEAK-go3253 | WoodenFeature_DoubleLongFlat (8) | rail | -704.3, -1250.38 |  | 1.31..1.55, 0, 0, generated tube + posts |  |  |
|  | PEAK-go3283 | Rails 02 - Pipe 23 - Pole Jam - Small (2) | rail | -487.7, -256.02 | -2.09 | -1.41..1.93, 0.39, 0.74, own mesh |  |  |
|  | PEAK-go3330 | Jump Takeoff - 06 Large (1) | kicker | -809.01, -549.64 | -8.8 |  | 6.692 / 19.466 |  |
|  | PEAK-go3332 | Jump Takeoff - 06 Large (2) | kicker | -375.13, -150.21 | -9.45 |  | 8.691 / 23.682 |  |
|  | PEAK-go3333 | Jump Takeoff - 06 Large (3) | kicker | -789.07, -679.19 | -10.41 |  | 5.557 / 22.067 |  |
|  | PEAK-go3446 | Rails 02 - Pipe 16 - Machete - Small | rail | -552.52, -1229.43 |  | 1.02..1.69, 0, 0, generated tube + posts |  |  |
|  | PEAK-go3447 | QP Takeoff 04 - Large - Left | kicker | -71.02, -240.16 | -5.18 |  | 6.515 / 17.045 |  |
|  | PEAK-go3450 | Rails 02 - Pipe 22 - Single pipe - Small (1) | rail | -203.47, -397.68 |  | -0.31..3.97, 0, 0, generated tube + posts |  |  |
|  | PEAK-go3456 | Rails 02 - Pipe 22 - Single pipe - Small | rail | -512.72, -247.43 |  | -1.22..6.5, 0.15, 0, generated tube + posts |  |  |
|  | PEAK-go4160 | Rail shapes - Pad 02 (4) | shape | -54.83, -429.09 | -3.18 |  |  |  |
|  | PEAK-go5641 | Rails 02 - Pipe 14 - C (1) | rail | -727.21, -730.09 |  | 1.57..2.27, 0, 0, generated tube + posts |  | stands 1.57 to 2.27 m over the ground, fed by kicker go1032 0.0 m |
|  | PEAK-go5642 | Rails 02 - Pipe 14 - C | rail | -537.38, -1085.14 |  | 1.07..1.41, 0, 0, generated tube + posts |  |  |
|  | PEAK-go5724 | Rails 03 - Tanker 04 - Flat - Extra long (1) | rail | -523.35, -1291.07 |  | 0.41..0.55, 0, 0, generated tube + posts |  |  |
|  | PEAK-go5804 | Rail shapes - Spine 02 Half (2) | shape | -205.35, -441.01 | -10.2 |  |  |  |
|  | PEAK-go5806 | Rail shapes - Spine 02 Half (4) | shape | -523.59, -1286.31 | -4.33 |  |  |  |
|  | PEAK-go5807 | Rail shapes - Spine 02 Half | shape | -50.1, -382.65 | -7.8 |  |  |  |
|  | PEAK-go5808 | Rail shapes - Spine 02 Half (6) | shape | -561.98, -780.99 | -2.18 |  |  |  |
|  | PEAK-go5809 | Rail shapes - Spine 02 Half (1) | shape | 61.52, -340.44 | -7.7 |  |  |  |
|  | PEAK-go5810 | Rail shapes - Spine 02 Half (3) | shape | -569.57, -1117.34 | -9.03 |  |  |  |
|  | PEAK-go5887 | RailPlacer | rail | -384.76, -340.55 |  | -0.09..-0.09, 0, 0, generated tube + posts |  |  |
|  | PEAK-go5888 | Rails 03 - Tanker 06 - Donkey - Small | rail | -554.35, -778.27 |  | 0.38..0.94, 0, 0, generated tube + posts |  |  |
|  | PEAK-go6584 | Rails 03 - Tanker 07 - DFD - Small | rail | -538.52, -787.43 |  | -0.09..0.89, 0, 0, generated tube + posts |  |  |
|  | PEAK-go6642 | Landing 03 - Straight (8) | molder (not built (terrain molder)) | -687.79, -405.76 |  |  |  |  |
|  | PEAK-go6649 | Landing 03 - Straight (10) | molder (not built (terrain molder)) | -363.19, -238.67 |  |  |  |  |
|  | PEAK-go6650 | Landing 03 - Straight (2) | molder (not built (terrain molder)) | -340.67, -46.07 |  |  |  |  |
|  | PEAK-go7470 | Rails 02 - Pipe 12 - Banana - Small | rail | -347.67, -239.27 |  | 0.66..3.21, 0, 0, generated tube + posts |  |  |
| KICKER | PEAK-go7619 | Jump Takeoff - 05 Large | kicker | -714.27, -977.94 | -14.72 |  | 1.008 / 1 | kicker record: run 1 m, lip 58.444447 deg, 32.574992 m wide |
|  | PEAK-go7692 | Rail shapes - Wave | shape | -193.09, -396.16 | -1.91 |  |  |  |
|  | PEAK-go7714 | Rails 01 - Thin bar 09 - Up down | rail | -53.76, -449.85 | -1.58 | 1.26..2.77, 0, 2.7, own mesh |  |  |
|  | PEAK-go7731 | Rails 02 - Pipe 23 - Pole Jam (1) | rail | -711.27, -711.05 |  | -0.28..3.98, 0, 0, generated tube + posts |  |  |
|  | PEAK-go7736 | Rails 02 - Pipe 23 - Pole Jam | rail | -632.51, -417.12 |  | -0.43..5.1, 0.18, 0, generated tube + posts |  |  |
|  | PEAK-go7747 | Jump Takeoff - 03 Small (30) | kicker | -773.85, -821.22 | -5.45 |  | 1.098 / 20.261 |  |
|  | PEAK-go7751 | Jump Takeoff - 03 Small (27) | kicker | -541.6, -1040.02 | -4.63 |  | 3.256 / 17.128 |  |
|  | PEAK-go7753 | Jump Takeoff - 03 Small (25) | kicker | -545.14, -1049.57 | -6.28 |  | 3.338 / 14.163 |  |
|  | PEAK-go7754 | Jump Takeoff - 03 Small (18) | kicker | -31.64, -418.2 | -2.09 |  | 1.899 / 11.877 |  |
|  | PEAK-go7755 | Jump Takeoff - 03 Small (29) | kicker | -763.85, -820.49 | -11.92 |  | 5.793 / 22.834 |  |
|  | PEAK-go7756 | Jump Takeoff - 03 Small (32) | kicker | -62.46, -431.12 | -0.19 |  | 3.246 / 12.25 |  |
|  | PEAK-go7758 | Jump Takeoff - 03 Small (33) | kicker | -641.62, -1065.04 | -4.81 |  | 1.661 / 14.793 |  |
|  | PEAK-go7760 | Jump Takeoff - 03 Small (26) | kicker | -798.22, -538.11 | -5.61 |  | 4.2 / 13.302 |  |
|  | PEAK-go7761 | Jump Takeoff - 03 Small (28) | kicker | -779.48, -829.52 | -11.77 |  | 5.781 / 23.483 |  |
|  | PEAK-go7762 | Jump Takeoff - 03 Small (22) | kicker | -56.86, -421.53 | -3.89 |  | 2.982 / 9.084 |  |
|  | PEAK-go7764 | Jump Takeoff - 03 Small (31) | kicker | -649.03, -1078.82 | -11.58 |  | 5.311 / 26.174 |  |
|  | PEAK-go7765 | Jump Takeoff - 03 Small (23) | kicker | 89.02, -388.76 | -7.95 |  | 3.054 / 16.888 |  |
|  | PEAK-go7767 | Jump Takeoff - 03 Small (21) | kicker | -34.99, -442.85 | -0.99 |  | 0.784 / 8.725 |  |
|  | PEAK-go7771 | Jump Takeoff - 03 Small (24) | kicker | 42.59, -417.79 | -6.36 |  | 3.178 / 15.477 |  |
|  | PEAK-go7772 | Jump Takeoff - 03 Small (13) | kicker | -757.7, -421.88 | -6.5 |  | 3.926 / 6.235 |  |
| GROUND | PEAK-go7774 | Jump Takeoff - 03 Small (12) | kicker | -750.06, -429.07 | -5.61 |  | 5.116 / 15.474 | our ground -1.89 m from Shredders' under it |
|  | PEAK-go7776 | Jump Takeoff - 03 Small (34) | kicker | -565.41, -1083.3 | -2.33 |  | 1.526 / 14.528 |  |
|  | PEAK-go7778 | Hip 06 - Large - Right (1) | kicker | -561.19, -917.57 | -0.3 |  |  | ride mesh, no kicker record |
|  | PEAK-go7779 | Hip 06 - Large - Right | kicker | -737.19, -652.86 | -1.38 |  |  | ride mesh, no kicker record |
|  | PEAK-go7799 | Rails 03 - Tanker 02 - Flat - Medium (3) | rail | -557.64, -787.57 |  | 0.51..0.51, 0, 0, generated tube + posts |  |  |
|  | PEAK-go7800 | Rails 03 - Tanker 02 - Flat - Medium (1) | rail | -496.74, -1068.51 |  | 0.25..1.52, 0, 0, generated tube + posts |  |  |
|  | PEAK-go7801 | Rails 03 - Tanker 02 - Flat - Medium (2) | rail | -222.69, -437.66 | -2.68 | 1.17..1.32, 0, 7.19, own mesh |  |  |
|  | PEAK-go7985 | Rail shapes - Pad 01 (3) | shape | -40.48, -421.42 | -0.38 |  |  |  |
|  | PEAK-go8064 | Jump features - Rainbow butter pad 01 (1) | shape | -627.22, -1079.4 | -7.77 |  |  |  |
|  | PEAK-go8065 | Jump features - Rainbow butter pad 01 | shape | -786.68, -558.1 | -3.46 |  |  |  |
|  | PEAK-go8106 | Rail shapes - Spine 01 | shape | -495.37, -263.39 | -4.75 |  |  |  |
|  | PEAK-go8107 | Rail shapes - Spine 01 (2) | shape | -683.66, -397.79 | -5.13 |  |  |  |
|  | PEAK-go8136 | Rails 01 - Thin bar 07 - Down flat | rail | 78.09, -283.17 | -2.2 | 0.97..1.83, 0, 4.44, own mesh |  |  |
|  | PEAK-go8160 | Rails 02 - Pipe 03 - Flat - Long (4) | rail | -211.42, -448.75 |  | 0.44..0.45, 0, 0, generated tube + posts |  |  |
|  | PEAK-go8161 | Rails 02 - Pipe 03 - Flat - Long (2) | rail | 22.63, -329.42 | -2.84 | 1.06..1.1, 0, 12.65, own mesh |  |  |
|  | PEAK-go8162 | Rails 02 - Pipe 03 - Flat - Long (3) | rail | -521.93, -1123.74 |  | 2.06..4.63, 0, 0, generated tube + posts |  | stands 2.06 to 4.63 m over the ground, fed by kicker go1050 0.0 m |
|  | PEAK-go8216 | Rails 01 - Thin bar 11 - Rainbow | rail | -562.47, -796.29 |  | 1.34..3.03, 0, 0, generated tube + posts |  | stands 1.34 to 3.03 m over the ground, fed by kicker go1097 0.0 m |
|  | PEAK-go8359 | WoodenFeature_FlatDown (2) | rail | -1465.14, -1157.59 |  | 1.43..1.67, 0, 0, generated tube + posts<br>1.03..1.56, 0, 0, generated tube + posts |  |  |
|  | PEAK-go8360 | WoodenFeature_FlatDown (1) | rail | -1480.71, -1155.35 |  | 1.16..1.4, 0, 0, generated tube + posts<br>1.15..1.36, 0, 0, generated tube + posts |  |  |
|  | PEAK-go8384 | Rails 01 - Thin bar 01 - Flat - Short | rail | -657.42, -740.32 |  | -0.2..1.64, 0.09, 0, generated tube + posts |  |  |
|  | PEAK-go8394 | Rails 02 - Pipe 11 - Rainbow - Small (5) | rail | -786.1, -557.42 |  | 1.11..1.49, 0, 0, generated tube + posts |  |  |
| HIGH | PEAK-go8395 | Rails 02 - Pipe 11 - Rainbow - Small (3) | rail | -212.48, -391.9 |  | 1.29..3.53, 0, 0, generated tube + posts |  |  |
|  | PEAK-go8397 | Rails 02 - Pipe 11 - Rainbow - Small (1) | rail | -181.57, -399.67 |  | 0.73..4.53, 0, 0, generated tube + posts |  |  |
|  | PEAK-go8399 | Rails 02 - Pipe 11 - Rainbow - Small (6) | rail | -787.49, -558.21 |  | 1.12..1.49, 0, 0, generated tube + posts |  |  |
|  | PEAK-go8400 | Rails 02 - Pipe 11 - Rainbow - Small (2) | rail | -132.21, -469.09 |  | 0.42..0.96, 0, 0, generated tube + posts |  |  |
|  | PEAK-go8401 | Rails 02 - Pipe 11 - Rainbow - Small (4) | rail | -210.84, -385.33 |  | 1.75..3.72, 0, 0, generated tube + posts |  | stands 1.75 to 3.72 m over the ground, fed by kicker go1049 0.0 m |
|  | PEAK-go9127 | Rails 01 - Thin bar 08 - DFD | rail | 29.21, -341.46 | -2.72 | 0.78..1.68, 0, 2.95, own mesh |  |  |
|  | PEAK-go9149 | QP Takeoff 06 - Large - Right | kicker | -691.11, -816.54 | -3.16 |  |  | ride mesh, no kicker record (NOT_KICKERS) |
|  | PEAK-go9195 | Rails 01 - Thin bar 06 - Flat down | rail | 167.79, -193.9 | -2.48 | 1.14..1.58, 0, 3.93, own mesh |  |  |
|  | PEAK-go9202 | Rails 02 - Pipe 01 - Flat - Short | rail | 52.14, -393.75 |  | 0.89..1.07, 0, 0, generated tube + posts |  |  |
|  | PEAK-go9203 | Rails 02 - Pipe 01 - Flat - Short (1) | rail | 44.87, -398.03 |  | 0.94..1.13, 0, 0, generated tube + posts |  |  |
|  | PEAK-go9204 | Rails 02 - Pipe 01 - Flat - Short (2) | rail | 36.94, -400.49 |  | 0.92..1.18, 0, 0, generated tube + posts |  |  |
|  | PEAK-go9398 | Rails 02 - Pipe 18 - Step down - Small | rail | -98.01, -404.06 | -2.19 | 1.17..1.65, 0, 8.36, own mesh<br>0.77..1.35, 0, 8.65, own mesh |  |  |
|  | PEAK-go9399 | Rails 02 - Pipe 18 - Step down - Small (1) | rail | -500.41, -1215.16 |  | 0.83..1.79, 0, 0, generated tube + posts<br>1.05..1.73, 0, 0, generated tube + posts |  |  |
|  | PEAK-go9430 | Rails 02 - Pipe 10 - Battleship - Small | rail | -506.86, -1218.96 |  | 1.07..2.71, 0, 0, generated tube + posts |  |  |
|  | PEAK-go9445 | Rails 01 - Thin Bar 12 - Moustache | rail | -641.34, -749.6 |  | 1.07..1.97, 0, 0, generated tube + posts |  |  |
|  | PEAK-go9522 | Wall 02 - Pipe - Small single | rail | 124.41, -259.16 | -1.23 | -0.21..-0.21, 0, 0, own mesh |  |  |
|  | PEAK-go9523 | Wall 02 - Pipe - Small single (5) | rail | -233, -447.7 | -0.62 | -0.22..-0.22, 0, 0, own mesh |  |  |
|  | PEAK-go9524 | Wall 02 - Pipe - Small single (1) | rail | -569.34, -780.71 | -0.71 | -0.21..-0.21, 0, 0, generated tube + posts |  |  |
|  | PEAK-go9525 | Wall 02 - Pipe - Small single (2) | rail | -535.23, -1112.02 | -0.8 | -0.21..-0.21, 0, 0, generated tube + posts |  |  |
|  | PEAK-go9526 | Wall 02 - Pipe - Small single (3) | rail | -670.05, -423.03 | -1.31 | -0.21..-0.21, 0, 0, own mesh |  |  |
|  | PEAK-go9583 | Rails 02 - Pipe 14 - C - Small | rail | -166.85, -458.86 | -4.17 | -0.68..1.28, 0.32, 3.68, own mesh |  |  |
|  | PEAK-go9603 | Rails 02 - Pipe 17 - Round donkey - Small | rail | -204.49, -417.02 |  | 0.83..1.66, 0, 0, generated tube + posts |  |  |
|  | PEAK-go9654 | Rails 02 - Pipe 02 - Flat - Medium (2) | rail | -82.53, -382.24 | -3.17 | 0.54..1.15, 0, 9.4, own mesh |  |  |
|  | PEAK-go9656 | Rails 02 - Pipe 02 - Flat - Medium (5) | rail | 27.03, -401.62 | -3.02 | 0.95..1.21, 0, 8.41, own mesh |  |  |
|  | PEAK-go9671 | Wall 03 - Pipe - Large double | rail | -78.79, -432.93 | -2.09 | -0.28..-0.28, 0, 0, own mesh |  |  |
|  | PEAK-go9675 | Rails 02 - Pipe 04 - Flat - Extra long | rail | -101.41, -390.36 | -2.44 | 1.47..1.7, 0, 20.69, own mesh |  |  |
|  | PEAK-go9721 | Rails 02 - Pipe 09 - Up down (1) | rail | -761.31, -842.72 |  | -0.04..3.49, 0, 0, generated tube + posts |  |  |
|  | PEAK-go9722 | Rails 02 - Pipe 09 - Up down (2) | rail | -645.07, -736.08 |  | 0.74..1.61, 0, 0, generated tube + posts |  |  |
|  | PEAK-go9723 | Rails 02 - Pipe 09 - Up down | rail | -507.32, -1122.73 |  | 1.84..3.59, 0, 0, generated tube + posts |  | stands 1.84 to 3.59 m over the ground, fed by kicker go1046 0.0 m |
|  | PEAK-go9846 | Rail shapes - Spine 03 front takeoff (2) | kicker | -45.28, -429.31 | -2.23 |  |  | ride mesh, no kicker record |
|  | PEAK-go9847 | Rail shapes - Spine 03 front takeoff | kicker | -193.05, -420 | -1.57 |  |  | ride mesh, no kicker record |
|  | PEAK-go9849 | Rail shapes - Spine 03 front takeoff (1) | kicker | -520.3, -1205.96 | -1.81 |  |  | ride mesh, no kicker record |
|  | PEAK-go9867 | Rail shapes - Gap butter down | shape | -55.35, -404.83 | -0.21 |  |  |  |
|  | PEAK-go9919 | Rails 01 - Thin bar 10 - Battleship - Small | rail | -684.35, -396.56 | -2.63 | -0.09..1.93, 0, 3.98, own mesh |  |  |
|  | PEAK-go9935 | Jump Takeoff - 02 Small (4) | kicker | -642.27, -1047.57 | -12.46 |  | 4.398 / 21.094 |  |
|  | PEAK-go9936 | Jump Takeoff - 02 Small (3) | kicker | -730.47, -979.48 | -5.44 |  | 2.242 / 14.531 |  |
|  | PEAK-go9938 | Jump Takeoff - 02 Small | kicker | 126.7, -338.78 | -9.14 |  | 4.841 / 16.354 |  |
|  | PEAK-go730 | FlagsPivot (1) | scenery | -240.59, -311.18 | 1.57 |  |  |  |
|  | PEAK-go756 | FlagsPivot (2) | scenery | -453.01, -219.28 | 9.27 |  |  |  |
|  | PEAK-go762 | FlagsPivot (5) | scenery | -91.75, -362.87 | 3.31 |  |  |  |
|  | PEAK-go795 | FlagsPivot (4) | scenery | -85.89, -349.63 | 0.95 |  |  |  |
|  | PEAK-go814 | Rock07 (5) | scenery | -126.58, -327.01 | -25.04 |  |  |  |
|  | PEAK-go815 | Rock07 (2) | scenery | -246.79, -316.9 | -13.61 |  |  |  |
|  | PEAK-go816 | Rock07 (1) | scenery | -238.01, -294.79 | -3.73 |  |  |  |
|  | PEAK-go818 | Rock07 (36) | scenery | -659.53, -818.86 | -14.48 |  |  |  |
|  | PEAK-go820 | Rock07 (26) | scenery | 31.36, -449.55 | -14.68 |  |  |  |
|  | PEAK-go821 | Rock07 (22) | scenery | 96.29, -403.38 | -29.15 |  |  |  |
|  | PEAK-go823 | Rock07 (8) | scenery | -145.76, -89.1 | -28.53 |  |  |  |
|  | PEAK-go826 | Rock07 (6) | scenery | -112.44, -346.56 | -17.1 |  |  |  |
|  | PEAK-go828 | Rock07 (34) | scenery | -722.26, -796.63 | -7.03 |  |  |  |
|  | PEAK-go830 | Rock07 (35) | scenery | -631.62, -823.18 | -16.22 |  |  |  |
|  | PEAK-go832 | Rock07 (9) | scenery | -167.39, -70.35 | -13.96 |  |  |  |
|  | PEAK-go833 | Rock07 (33) | scenery | -745.3, -804.26 | -5 |  |  |  |
|  | PEAK-go834 | Rock07 (25) | scenery | 37.94, -437.86 | -17.53 |  |  |  |
|  | PEAK-go835 | Rock07 (30) | scenery | -316.8, -384.55 | -12.69 |  |  |  |
|  | PEAK-go836 | Rock07 (28) | scenery | -189.42, -350.5 | -18.23 |  |  |  |
|  | PEAK-go837 | Rock07 (24) | scenery | 30.29, -437.44 | -13.9 |  |  |  |
|  | PEAK-go840 | Rock07 (7) | scenery | -206.48, -77.54 | -21.06 |  |  |  |
|  | PEAK-go841 | Rock07 (31) | scenery | -732.37, -819.65 | -9.73 |  |  |  |
|  | PEAK-go843 | Rock07 (29) | scenery | -101.56, -365.12 | -24.5 |  |  |  |
|  | PEAK-go844 | Rock07 (23) | scenery | 78.99, -416.75 | -18.17 |  |  |  |
|  | PEAK-go845 | Rock07 (37) | scenery | -606.46, -822.48 | -12.16 |  |  |  |
|  | PEAK-go847 | Rock07 (32) | scenery | -732.31, -788.38 | -14.99 |  |  |  |
|  | PEAK-go4872 | Tibetan_House_02_Prefab_01 (3) | scenery | -118.13, -332.96 | -0.6 |  |  |  |
|  | PEAK-go5764 | Pillar_01_Prefab_01 (34) | scenery | -39.74, 11.38 | -16.87 |  |  |  |
|  | PEAK-go5772 | Pillar_01_Prefab_01 (33) | scenery | -44.17, 19.04 | -17.5 |  |  |  |
|  | PEAK-go5778 | Pillar_01_Prefab_01 (1) | scenery | -167.21, -312.44 | -0.42 |  |  |  |
|  | PEAK-go5785 | Pillar_01_Prefab_01 (6) | scenery | -100.78, -233.66 | -0.43 |  |  |  |
|  | PEAK-go5788 | Pillar_01_Prefab_01 (18) | scenery | -254.63, -329.37 | -0.42 |  |  |  |
|  | PEAK-go7973 | Floor_04_Prefab_01 (1) | scenery | -84.48, -352.97 | -1.92 |  |  |  |
|  | PEAK-go8255 | PillarsAndFlags | scenery | 83.92, -274.8 | -0.44 |  |  |  |
|  | PEAK-go9823 | PillarsAndFlags | scenery | 96.16, -380.53 | 8.6 |  |  |  |
|  | PEAK-go9824 | PillarsAndFlags (5) | scenery | -589.56, -1165 | 9.78 |  |  |  |
|  | PEAK-go9825 | PillarsAndFlags (3) | scenery | 52.5, -415.15 | 9.86 |  |  |  |
|  | PEAK-go9827 | PillarsAndFlags (4) | scenery | -525.75, -1049.02 | 9.52 |  |  |  |
|  | PEAK-go9828 | PillarsAndFlags (8) | scenery | -785.1, -1217.41 | 9.94 |  |  |  |
|  | PEAK-go9829 | PillarsAndFlags (6) | scenery | -768.73, -1017.77 | 9.76 |  |  |  |
|  | PEAK-go9830 | PillarsAndFlags | scenery | -687.57, -711.8 | 9.87 |  |  |  |
|  | PEAK-go9831 | PillarsAndFlags (9) | scenery | -163.71, 11.08 | 9.74 |  |  |  |
|  | PEAK-go9832 | PillarsAndFlags (1) | scenery | -180.34, -477.5 | 9.14 |  |  |  |
|  | PEAK-go9833 | PillarsAndFlags (7) | scenery | -792.84, -1133.62 | 9.33 |  |  |  |
