// (move variants, slice 3) Crail and Seatbelt: the two cross-body grabs the sim already names and scores (tricks.js
// grabOf) but the pose animator had no shape for. Shredders' hand lock (8105_Crail: the back hand on the nose,
// lock 0.007, 0.193, 0.822; 8115_Seatbelt: the front hand on the tail, lock 0.053, 0.182, -0.786, their board frame) puts
// each on the board's tip, where slice 2's two-hand grabs already put that same hand: a crail is the ROCKET AIR's back
// hand alone, a seatbelt the BLOODY DRACULA's front hand alone. So each takes that two-hand grab's second grip and its
// fitted body and board (poses.js GRAB_TWO[two]: both verified on this rig at 0.0 cm), and Shredders' own free-arm
// sequences (their frame, as shredAirData.js: keys [phase, LArmTarget, RArmTarget]).
// Generated from ~/shred_anim/raw/poseanim (SLICE3-SPEC.md, verification); do not hand-edit.
export const GRAB3 = {"crail":{"hand":"R","mount":"noseTip","grip":[0.09,0.15,-0.57],"two":"nose",
    "arms":{"start":{"src":"Crail/startCrail","len":0.5,"keys":[[0.0,[0.15,-0.002,0.406],[0.392,0.157,0.089]],[0.4,[-0.348,0.344,0.323],[0.435,0.057,0.317]],[0.9,[-0.422,0.324,0.322],[0.436,0.058,0.316]],[1.0,[-0.422,0.325,0.323],[0.437,0.06,0.317]]]},"idle":{"src":"Crail/crailIdle","len":2.2,"keys":[[0.0,[-0.497,0.322,0.23],[0.479,0.001,0.392]],[0.5,[-0.427,0.317,0.333],[0.476,0.023,0.381]]]},"tweak":{"src":"Crail/crailtweak1","len":1.0,"keys":[[1.0,[-0.442,0.351,0.4],[0.164,0.078,0.436]]]}}},
  "seatbelt":{"hand":"L","mount":"tailTip","grip":[0.09,0.15,0.57],"two":"tail",
    "arms":{"start":{"src":"Seatbelt/startSeatbelt","len":0.5,"keys":[[0.45,[0.473,-0.053,-0.199],[0.075,0.168,-0.525]],[0.9,[0.497,-0.044,-0.204],[0.075,0.169,-0.525]],[1.0,[0.503,-0.042,-0.177],[0.073,0.166,-0.528]]]},"idle":{"src":"Seatbelt/seatbeltIdle","len":2.2,"keys":[[0.0,[0.514,-0.152,-0.248],[-0.062,0.205,-0.589]],[0.33,[0.536,-0.161,-0.219],[-0.166,0.275,-0.562]],[0.66,[0.575,-0.176,-0.149],[-0.062,0.075,-0.541]]]},"tweak":{"src":"Seatbelt/seatbelttweak1 (its middle key: no arm throw in the main branch)","len":1.0,"keys":[[0.5,[0.514,-0.152,-0.248],[-0.062,0.205,-0.589]]]}}}};
