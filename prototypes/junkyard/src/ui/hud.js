// The on-screen display (docs-plan/PLAN.md, "On-screen display"). Plain DOM over the canvas, never in the way of
// a touch (pointer-events: none) except the pause button. Everything sits inside the phone's safe areas, in
// both orientations.
//
//   top right    line score, Flow bar under it
//   lower right  the last four trick names (newest at the bottom), the line timer bar
//   lower left   speed in km/h, small
//   top left     pause
//   upper centre the landing grade for 0.8 s; a named gap or FLOW stamps in large for 1.2 s; notes under them
//                (feel plan 2.2: kept off the rider and the next ramp, which the camera is showing)
//   lower centre the trick name while it turns, under the rider
// Style: slanted ink-black chips with white text, one accent per trick family (cyan spins, pink flips, lime grabs,
// orange rails; gold for gaps and pops).
import { FEEL, LANDFX, realSpeed } from '../config.js';
import { BAR_CSS, BAR_HTML, createBarView } from './timingBar.js';
import { CIRCLE_CSS, circleHtml, createPeakView, createRingView } from './timingCircles.js';

const CSS = `
#hud { position: fixed; inset: 0; pointer-events: none; color: #fff; font-family: "JJ Spray", system-ui, sans-serif;
  --ink: #1B1F3B; --l: calc(env(safe-area-inset-left) + 14px); --r: calc(env(safe-area-inset-right) + 14px);
  --t: calc(env(safe-area-inset-top) + 10px); --b: calc(env(safe-area-inset-bottom) + 10px); }
#hud .chip { display: inline-block; background: var(--ink); color: #fff; transform: skewX(-12deg); padding: 3px 10px 2px;
  border-left: 4px solid var(--accent, #fff); box-shadow: 0 2px 0 rgba(27,31,59,0.25); white-space: nowrap; }
#hud .chip > span { display: inline-block; transform: skewX(12deg); }
#hud .score { position: absolute; right: var(--r); top: var(--t); text-align: right; }
#hud .score .total { font-size: 26px; line-height: 1; --accent: #FFC21A; letter-spacing: 0.5px; }
#hud .score .mult { font: 800 13px/1 system-ui, sans-serif; margin-top: 4px; opacity: 0.95; --accent: #FFC21A; }
#hud .score .banked { font: 800 13px/1 system-ui, sans-serif; margin-top: 5px; opacity: 0; transition: opacity 0.3s; color: #FFC21A; text-shadow: 0 1px 0 var(--ink), 0 0 3px var(--ink); }
#hud .flow { width: 132px; height: 7px; margin: 6px 0 0 auto; background: rgba(27,31,59,0.55); transform: skewX(-12deg); overflow: hidden; }
#hud .flow i { display: block; height: 100%; width: 100%; transform: scaleX(0); transform-origin: left center; background: linear-gradient(90deg, #FF2E88, #19D3F3); }
#hud .flow.on { box-shadow: 0 0 10px #19D3F3; }
#hud .flowword { font-size: 14px; margin-top: 3px; color: #19D3F3; -webkit-text-stroke: 1px var(--ink); opacity: 0; transition: opacity 0.2s; }
#hud .flowword.on { opacity: 1; }
#hud .tricks { position: absolute; right: var(--r); bottom: var(--b); display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
#hud .tricks .chip { font-size: 15px; transition: opacity 0.3s; }
#hud .tricks .chip small { font: 800 11px system-ui, sans-serif; margin-left: 6px; opacity: 0.85; }
#hud .timer { width: 120px; height: 4px; background: rgba(27,31,59,0.45); transform: skewX(-12deg); margin-top: 2px; }
#hud .timer i { display: block; height: 100%; width: 100%; transform: scaleX(0); transform-origin: left center; background: #fff; }
#hud .speed { position: absolute; left: var(--l); bottom: var(--b); font: 800 20px/1 system-ui, -apple-system, sans-serif;
  text-shadow: 0 2px 0 var(--ink), 0 0 6px rgba(27,31,59,0.35); }
#hud .speed small { font-size: 11px; font-weight: 700; margin-left: 2px; opacity: 0.9; }
/* feel pass L2: the landing's speed change beside the readout, 0.6 s */
#hud .speed em { font: 900 13px/1 system-ui, sans-serif; font-style: normal; margin-left: 6px; opacity: 0; color: var(--flash, #fff); }
#hud .speed.flash span { color: var(--flash, #fff); }
#hud .speed.flash em { opacity: 1; }
/* v2-circles2 V3: a jam's one small word (EARLY / LATE / GRAB LATE), bottom left above the boost, 0.9 s */
#hud .jamchip { position: absolute; left: var(--l); bottom: calc(var(--b) + 64px); font: 900 10px/1 system-ui, sans-serif; letter-spacing: 1px;
  background: var(--ink); color: #fff; padding: 4px 8px 3px 7px; border-left: 3px solid #8A8FA3; transform: skewX(-12deg); opacity: 0; pointer-events: none; }
#hud .jamchip.show { animation: jjjamchip 0.9s linear forwards; }
@keyframes jjjamchip { 0% { opacity: 0; translate: -6px 0; } 8% { opacity: 1; translate: 0 0; } 75% { opacity: 1; } 100% { opacity: 0; } }
#hud .boost { position: absolute; left: var(--l); bottom: calc(var(--b) + 28px); width: 120px; }
#hud .boost .bar { height: 9px; background: rgba(27,31,59,0.6); transform: skewX(-12deg); overflow: hidden; border: 1px solid rgba(255,255,255,0.35); }
#hud .boost .bar i { display: block; height: 100%; width: 100%; transform: scaleX(0); transform-origin: left center; background: linear-gradient(90deg, #FF7A1A, #FFC21A); }
#hud .boost .lbl { white-space: nowrap; font: 800 10px/1 system-ui, sans-serif; letter-spacing: 1px; margin-bottom: 3px; text-shadow: 0 1px 0 var(--ink); opacity: 0.85; }
#hud .boost.full .bar { box-shadow: 0 0 10px #FFC21A; animation: jjfull 0.6s ease-in-out infinite alternate; }
#hud .boost.full .lbl { color: #FFC21A; opacity: 1; }
#hud .boost.on .bar i { background: linear-gradient(90deg, #19D3F3, #FFFFFF); }
#hud .boost.on .bar { box-shadow: 0 0 14px #19D3F3; }
@keyframes jjfull { from { opacity: 1; } to { opacity: 0.7; } }
/* controls fix: the line's last second (LINE_FADE): the multiplier, chain and bar fade and blink, a hit restores them */
#hud .score.fading .mult, #hud .score.fading .chain.show, #hud .score.fading .timer-line { opacity: calc(1 - var(--fade, 0) * 0.7); animation: jjfade 0.25s steps(2) infinite; }
#hud .tricks.fading .timer i { background: #FF7A1A; }
@keyframes jjfade { 50% { filter: brightness(0.6); } }
#hud .chain { display: inline-block; margin-top: 5px; font-size: 16px; --accent: #FF2E88; opacity: 0; transition: opacity 0.15s, transform 0.12s cubic-bezier(.2,1.8,.4,1); }
#hud .chain.show { opacity: 1; }
#hud .chain.bump { transform: skewX(-12deg) scale(1.3); }
#hud .trickname { position: absolute; left: 50%; top: 84%; transform: translate(-50%, -50%) skewX(-12deg) scale(0.6); opacity: 0; text-align: center;
  font-size: 30px; color: #fff; -webkit-text-stroke: 1.5px var(--ink); text-shadow: 0 3px 0 var(--ink); white-space: nowrap;
  transition: transform 0.12s cubic-bezier(.2,1.7,.4,1), opacity 0.12s; }
#hud .trickname.on { opacity: 1; transform: translate(-50%, -50%) skewX(-12deg) scale(1); }
#hud .trickname b { font-weight: normal; color: var(--accent, #fff); }
#hud .trickname small { display: block; font: 800 13px/1.2 system-ui, sans-serif; -webkit-text-stroke: 0; color: #FF2E88; text-shadow: 0 1px 0 var(--ink), 0 0 3px var(--ink); letter-spacing: 1px; }
/* air plan S1: the score corner. The run total and medal pace small on top; the line total with ONE multiplier beside
   it (line x LINK); the reason it rose; the line clock under it (orange and blinking in its last second). The LINK bar,
   the chain chip and the lane word are gone (the chain shows on the trick name) */
#hud .score .run { font: 800 12px/1 system-ui, sans-serif; margin-bottom: 5px; text-shadow: 0 1px 0 var(--ink), 0 0 3px var(--ink); white-space: nowrap; }
#hud .score .run em { font-style: normal; margin-left: 6px; opacity: 0.9; }
#hud .score .run .pace { display: block; width: 110px; height: 3px; margin: 3px 0 0 auto; background: rgba(27,31,59,0.45); overflow: hidden; }
#hud .score .run .pace i { display: block; height: 100%; width: 100%; transform: scaleX(0); transform-origin: left center; background: var(--medal, #E08A4C); }
#hud .score .row { display: flex; align-items: center; justify-content: flex-end; gap: 6px; }
#hud .score .multx { font-size: 26px; line-height: 1; color: #B6F01E; -webkit-text-stroke: 1.2px var(--ink); text-shadow: 0 2px 0 var(--ink); display: inline-block;
  transition: transform 0.14s cubic-bezier(.2,1.8,.4,1), opacity 0.2s; }
#hud .score .multx.bump { transform: scale(1.3); }
/* pipe plan P6: the wall chain beside the line (WALLS x3), from the second wall of a run */
#hud .score .walls { display: none; margin-left: 6px; font: 900 13px/1 system-ui, sans-serif; color: #5FE6FF; -webkit-text-stroke: 0.8px var(--ink); text-shadow: 0 1px 0 var(--ink); vertical-align: middle; }
#hud .score .walls.show { display: inline-block; }
#hud .score .multx.reset { animation: jjreset 0.4s ease-out; }
@keyframes jjreset { 0% { color: #fff; transform: scale(1.4); } 100% { color: #B6F01E; transform: scale(1); } }
#hud .score .why { height: 14px; margin-top: 3px; font: 800 11px/14px system-ui, sans-serif; letter-spacing: 1px; color: #B6F01E; text-shadow: 0 1px 0 var(--ink), 0 0 3px var(--ink);
  opacity: 0; transform: translateX(8px); transition: opacity 0.15s, transform 0.15s; }
#hud .score .why.show { opacity: 1; transform: none; }
#hud .score .clock { width: 132px; height: 5px; margin: 4px 0 0 auto; background: rgba(27,31,59,0.5); transform: skewX(-12deg); overflow: hidden; visibility: hidden; }
#hud .score .clock i { display: block; height: 100%; width: 100%; transform: scaleX(0); transform-origin: left center; background: #fff; }
#hud .score.fading .clock i { background: #FF7A1A; animation: jjfade 0.25s steps(2) infinite; }
#hud .score .chain, #hud .score .link, #hud .tricks .timer { display: none; }
#hud .paused .mulbreak { margin: 4px 0 8px; font: 700 12px/1.4 system-ui, sans-serif; color: #C9D2F0; }
#hud .paused .mulbreak b { color: #B6F01E; font-weight: 800; }
#hud .finish .tip { margin-top: 4px; font: 800 11px/1.3 system-ui, sans-serif; color: #B6F01E; letter-spacing: 0.5px; }
/* air plan A1: the press while it is held, at the trick name's place; the underline is the charge (gold: a flick up is an OLLIE) */
#hud .presslive { position: absolute; left: 50%; top: 84%; transform: translate(-50%, -50%) skewX(-12deg); opacity: 0; transition: opacity 0.1s; text-align: center; white-space: nowrap;
  font-size: 20px; color: #fff; background: var(--ink); padding: 4px 12px 3px; border-left: 4px solid #1FC7D4; box-shadow: 0 2px 0 rgba(27,31,59,0.25); }
#hud .presslive > * { transform: skewX(12deg); }
#hud .presslive.on { opacity: 1; }
#hud .presslive b { font-weight: normal; }
#hud .presslive small { display: inline-block; font: 800 13px/1 system-ui, sans-serif; margin-left: 8px; color: #1FC7D4; }
#hud .presslive .arc { display: block; height: 4px; margin: 4px 0 1px; background: rgba(255,255,255,0.18); overflow: hidden; transform: none; }
#hud .presslive .arc i { display: block; height: 100%; width: 0%; background: #fff; }
#hud .presslive.gold .arc i { background: #FFC21A; box-shadow: 0 0 6px #FFC21A; }
#hud .grabhint { position: absolute; left: 0; top: 0; width: 0; height: 0; opacity: 0; transition: opacity 0.1s; }
#hud .grabhint.on { opacity: 1; }
#hud .grabhint span { position: absolute; transform: translate(-50%, -50%); font: 800 11px/1 system-ui, sans-serif; letter-spacing: 0.5px; white-space: nowrap;
  padding: 3px 6px; background: rgba(27,31,59,0.72); color: #C9D2F0; border-radius: 3px; }
#hud .grabhint span.sel { background: #B6F01E; color: var(--ink); }
#hud .grabhint .u { left: 0; top: -62px; } #hud .grabhint .d { left: 0; top: 62px; }
#hud .grabhint .l { left: -78px; top: 0; } #hud .grabhint .r { left: 78px; top: 0; }
#hud .grabhint .u::after { content: ' \\2191'; } #hud .grabhint .d::after { content: ' \\2193'; }
#hud .grabhint .l::before { content: '\\2190 '; } #hud .grabhint .r::after { content: ' \\2192'; }
#hud .grabhint .ul, #hud .grabhint .ur, #hud .grabhint .dl, #hud .grabhint .dr { font-size: 9px; opacity: 0.85; }
#hud .grabhint .ul { left: -62px; top: -44px; } #hud .grabhint .ur { left: 62px; top: -44px; }
#hud .grabhint .dl { left: -62px; top: 44px; } #hud .grabhint .dr { left: 62px; top: 44px; }
#hud .windpips { position: absolute; left: 0; top: 0; width: 0; height: 0; opacity: 0; transition: opacity 0.1s; pointer-events: none; }
#hud .windpips.on { opacity: 1; }
#hud .windpips i { position: absolute; width: 9px; height: 9px; margin: -5px 0 0 -5px; border-radius: 50%; border: 2px solid #fff; background: transparent; box-sizing: border-box; }
#hud .windpips i.lit { background: #B6F01E; border-color: #B6F01E; }
#hud .grabhint .cur { left: 0; top: -104px; font-size: 18px; font-family: "JJ Spray", system-ui, sans-serif; font-weight: normal; color: #B6F01E; background: var(--ink); padding: 4px 10px 3px; }
#hud .chain .pips { margin-left: 6px; letter-spacing: 1px; font: 800 12px system-ui, sans-serif; }
#hud .link { width: 132px; margin: 5px 0 0 auto; text-align: right; opacity: 0; transition: opacity 0.2s; }
#hud .link.show { opacity: 1; }
#hud .link .lbl { font: 800 11px/1 system-ui, sans-serif; letter-spacing: 1px; text-shadow: 0 1px 0 var(--ink); }
#hud .link .lbl b { color: #B6F01E; font-size: 13px; margin-left: 4px; }
#hud .link .lbl em { font-style: normal; margin-right: 6px; opacity: 0.85; }
#hud .link .bar { height: 5px; margin-top: 3px; background: rgba(27,31,59,0.55); transform: skewX(-12deg); overflow: hidden; }
#hud .link .bar i { display: block; height: 100%; width: 100%; transform: scaleX(0); transform-origin: left center; background: linear-gradient(90deg, #B6F01E, #19D3F3); }
#hud .finish .medal { font-size: 22px; letter-spacing: 2px; margin: 2px 0 4px; }
#hud .finish .medal.GOLD { color: #FFC21A; } #hud .finish .medal.SILVER { color: #DDE3F0; } #hud .finish .medal.BRONZE { color: #E08A4C; }
#hud .finish .more { font: 600 12px/1.5 system-ui, sans-serif; color: #C9D2F0; }
#hud .pop { position: absolute; left: 0; top: 0; transform: translate(-50%, -100%); white-space: nowrap; text-align: center;
  font-size: 18px; color: #fff; -webkit-text-stroke: 1px var(--ink); text-shadow: 0 2px 0 var(--ink); will-change: transform, opacity; }
#hud .pop small { display: block; font: 800 12px/1 system-ui, sans-serif; -webkit-text-stroke: 0; color: var(--accent, #fff); text-shadow: 0 1px 0 var(--ink), 0 0 3px var(--ink); }
#hud .pause { position: absolute; left: var(--l); top: var(--t); width: 38px; height: 38px; pointer-events: auto; border: 0; padding: 0;
  background: var(--ink); transform: skewX(-12deg); cursor: pointer; touch-action: manipulation; }
#hud .pause::before, #hud .pause::after { content: ''; position: absolute; top: 11px; width: 5px; height: 16px; background: #fff; }
#hud .pause::before { left: 12px; } #hud .pause::after { right: 12px; }
#hud .sled { position: absolute; right: var(--r); bottom: var(--b); width: 64px; height: 64px; pointer-events: auto; touch-action: none; border: 0; padding: 0; cursor: pointer;
  background: #8E94B8; color: var(--ink); opacity: 0.4; transform: skewX(-8deg); display: none; -webkit-tap-highlight-color: transparent; }
#hud .sled.on { display: block; }
#hud .sled svg { position: absolute; left: 12px; top: 8px; width: 40px; height: 30px; fill: var(--ink); transform: skewX(8deg); pointer-events: none; }
#hud .sled .lbl { position: absolute; left: 0; right: 0; bottom: 6px; text-align: center; font: 900 10px/1 system-ui, sans-serif; letter-spacing: 1px; transform: skewX(8deg); pointer-events: none; }
#hud .sled.ready { background: #B6F01E; opacity: 1; animation: sledpulse 1.4s ease-in-out infinite; }
#hud .sled.towing { background: #FFC21A; opacity: 1; }
#hud .sled.cool { background: #8E94B8; opacity: 0.6; }
#hud .sledwhy { position: absolute; right: var(--r); bottom: calc(var(--b) + 72px); font: 900 12px/1 system-ui, sans-serif; letter-spacing: 1px; color: #fff; text-shadow: 0 1px 0 var(--ink), 0 0 3px var(--ink); opacity: 0; transition: opacity 0.15s; pointer-events: none; white-space: nowrap; }
#hud .sledwhy.show { opacity: 1; }
#hud.hassled .tricks { right: calc(var(--r) + 76px); }
@keyframes sledpulse { 50% { box-shadow: 0 0 0 5px rgba(182,240,30,0.35); } }
#hud .grade { position: absolute; left: 50%; top: 23%; transform: translate(-50%, -50%) scale(0.7); opacity: 0; transition: transform 0.1s ease-out, opacity 0.12s; font-size: 22px; }
#hud .grade.show { opacity: 1; transform: translate(-50%, -50%) scale(1); }
#hud .grade.PERFECT { --accent: #FFC21A; } #hud .grade.CLEAN { --accent: #B6F01E; } #hud .grade.SKETCHY { --accent: #FF7A1A; }
#hud .stamp { position: absolute; left: 50%; top: 13%; transform: translate(-50%, -50%) rotate(-6deg) scale(1.8); opacity: 0;
  font-size: 40px; color: #FFC21A; -webkit-text-stroke: 2px var(--ink); text-shadow: 0 4px 0 var(--ink); white-space: nowrap; transition: transform 0.14s cubic-bezier(.2,1.6,.4,1), opacity 0.1s; }
#hud .stamp.show { opacity: 1; transform: translate(-50%, -50%) rotate(-6deg) scale(1); }
/* N1: the GOLD LINE banner (a GOLD target scored), in the PERFECT POP gold, with the target's name under it */
#hud .stamp.gold { text-shadow: 0 4px 0 var(--ink), 0 0 18px rgba(255, 194, 26, 0.85); }
#hud .stamp small { display: block; margin-top: 4px; font: 800 14px/1 system-ui, sans-serif; letter-spacing: 1px; color: #fff;
  -webkit-text-stroke: 0; text-shadow: 0 1px 0 var(--ink), 0 0 3px var(--ink); text-align: center; }
#hud .word { position: absolute; left: 50%; top: 31%; transform: translate(-50%, -50%) scale(0.7); opacity: 0; transition: transform 0.1s, opacity 0.12s; font-size: 16px; }
#hud .word.show { opacity: 1; transform: translate(-50%, -50%) scale(1); }
#hud .word { max-width: 88vw; white-space: normal; text-align: center; } /* air plan H1: a long hint wraps in portrait */
#hud .word > span { line-height: 1.15; }
#hud .zone { position: absolute; left: 50%; top: calc(env(safe-area-inset-top) + 19.5%); transform: translate(-50%, -8px); opacity: 0;
  transition: opacity 0.25s, transform 0.25s; font-size: 22px; letter-spacing: 1px; --accent: #19D3F3; }
#hud .zone.show { opacity: 1; transform: translate(-50%, 0); }
#hud .zone svg { width: 18px; height: 18px; vertical-align: -2px; margin-right: 7px; fill: var(--accent); }
#hud .zone svg:empty { display: none; }
#hud .zone small { display: block; font: 800 11px system-ui, sans-serif; letter-spacing: 1.5px; text-transform: uppercase; opacity: 0.8; margin-top: 1px; text-align: center; }
#hud .zone small:empty { display: none; }
#hud .finish { position: absolute; left: 50%; top: 38%; transform: translate(-50%, -50%) skewX(-8deg) scale(0.8); opacity: 0;
  transition: opacity 0.2s, transform 0.2s; background: var(--ink); padding: 10px 22px 12px; text-align: center; border-left: 5px solid #FF2E88; }
#hud .finish.show { opacity: 1; transform: translate(-50%, -50%) skewX(-8deg) scale(1); }
#hud .finish > * { transform: skewX(8deg); }
#hud .finish b { display: block; font-weight: normal; font-size: 30px; color: #FFC21A; }
#hud .finish small { display: block; font: 700 14px/1.5 system-ui, sans-serif; }
#hud .prompt { position: absolute; left: 50%; bottom: calc(env(safe-area-inset-bottom) + 22%); transform: translateX(-50%);
  text-align: center; font-size: 26px; color: #fff; -webkit-text-stroke: 1.2px var(--ink); text-shadow: 0 3px 0 var(--ink);
  animation: jjpulse 1.1s ease-in-out infinite; transition: opacity 0.25s; }
#hud .prompt small { display: block; width: max-content; margin: 6px auto 0; padding: 2px 12px; font: 700 13px/1.6 system-ui, sans-serif; -webkit-text-stroke: 0;
  background: rgba(27,31,59,0.62); border-radius: 12px; text-shadow: none; opacity: 0.95; }
#hud .prompt.gone { opacity: 0; animation: none; }
#hud.playing-off .score, #hud.playing-off .tricks { opacity: 0.85; }
#hud .paused { position: absolute; inset: 0; background: rgba(27,31,59,0.55); display: none; align-items: center; justify-content: center; pointer-events: auto; }
#hud .paused.show { display: flex; }
#hud .paused .panel { background: var(--ink); padding: 14px 20px 16px; transform: skewX(-6deg); max-width: 80vw; }
#hud .paused .panel > * { transform: skewX(6deg); }
#hud .paused h2 { margin: 0 0 8px; font-size: 26px; color: #FFC21A; font-weight: normal; }
#hud .paused ul { list-style: none; margin: 0; padding: 0; font: 700 13px/1.65 system-ui, sans-serif; }
#hud .paused li::before { content: '\\25A1'; margin-right: 8px; color: #8E94B8; }
#hud .paused li.done::before { content: '\\25A0'; color: #B6F01E; }
#hud .paused h3 { margin: 12px 0 4px; font-size: 16px; font-weight: normal; color: #fff; }
#hud .paused h3 small { font: 700 12px system-ui, sans-serif; color: #B6F01E; margin-left: 6px; }
#hud .paused .buttons { display: flex; gap: 10px; }
#hud .paused button { font: 20px "JJ Spray", system-ui, sans-serif; color: var(--ink); background: #FFC21A; border: 0; padding: 8px 16px 6px;
  transform: skewX(-12deg); cursor: pointer; touch-action: manipulation; box-shadow: 0 3px 0 rgba(0,0,0,0.35); }
#hud .paused button.restart { background: #fff; }
#hud .paused button.howto { background: #B6F01E; }
#hud .paused button.feel { background: #7FD8FF; }
#hud .paused button.exit { background: #FF2E88; color: #fff; }
/* v2-circles2 A2: SOUND / CUES / BUZZ, a second row of small buttons */
#hud .paused .settings { display: flex; gap: 8px; margin-top: 10px; justify-content: center; }
#hud .paused .settings button { font: 800 11px/1 system-ui, sans-serif; letter-spacing: 1px; padding: 6px 10px 5px; background: #fff; }
#hud .paused .settings button.off { background: #8E94B8; color: #fff; }
#hud .paused .perf { margin-top: 10px; font: 600 11px ui-monospace, Menlo, Consolas, monospace; color: #8E94B8; }
#hud .paused button.copyperf { margin-top: 6px; font: 700 11px ui-monospace, Menlo, Consolas, monospace; padding: 4px 8px; background: #8E94B8; transform: none; box-shadow: none; }
#hud .paused textarea.perfcopy { display: none; width: 100%; height: 64px; margin-top: 6px; font: 10px ui-monospace, Menlo, monospace; user-select: text; -webkit-user-select: text; }
#hud .paused textarea.perfcopy.show { display: block; }
/* active-reload plan R1 (owner decision 2): a tap draws a 10 px dot for 0.2 s, not a new circle */
#hud .touch { position: absolute; width: 10px; height: 10px; margin: -5px 0 0 -5px; border-radius: 50%; background: rgba(255,255,255,0.85);
  box-shadow: 0 0 0 1.5px rgba(27,31,59,0.35); opacity: 0; pointer-events: none; }
#hud .touch.on { animation: jjtouch 0.2s ease-out; }
@keyframes jjtouch { 0% { opacity: 0.9; } 100% { opacity: 0; } }
/* lane themes L4: the split banner (the ways at a lane sign, left to right) and the lane banner (the lane's stake) */
#hud .laneban { position: absolute; left: 50%; top: 31%; transform: translateX(-50%) skewX(-12deg) scale(0.8); opacity: 0; display: flex; gap: 6px;
  transition: opacity 0.18s, transform 0.18s cubic-bezier(.2,1.6,.4,1); pointer-events: none; white-space: nowrap; }
#hud .laneban.show { opacity: 1; transform: translateX(-50%) skewX(-12deg) scale(1); }
#hud .laneban > span { background: var(--c); color: var(--ink); padding: 4px 10px 3px; font: 900 15px/1.1 system-ui, sans-serif; letter-spacing: 0.5px;
  box-shadow: 0 2px 0 var(--ink); display: flex; flex-direction: column; align-items: center; }
#hud .laneban > span > * { transform: skewX(12deg); }
#hud .laneban small { font: 800 10px/1.2 system-ui, sans-serif; letter-spacing: 1px; opacity: 0.85; }
#hud .laneban.lane > span { font-size: 20px; padding: 5px 16px 4px; }
#hud .link em { color: var(--lane, #fff); }
#hud .tricks .chip small i { font-style: normal; color: var(--accent); margin-left: 4px; }
#hud .landstamp { position: absolute; left: 50%; top: 23%; transform: translate(-50%, -50%) scale(1.8); opacity: 0; text-align: center; white-space: nowrap;
  transition: transform 0.14s cubic-bezier(.2,1.6,.4,1), opacity 0.1s; }
#hud .landstamp.show { opacity: 1; transform: translate(-50%, -50%) scale(var(--s, 1)); }
#hud .landstamp b { display: block; font-weight: normal; -webkit-text-stroke: 2px var(--ink); text-shadow: 0 4px 0 var(--ink); }
#hud .landstamp small { display: block; font: 900 17px/1.1 system-ui, sans-serif; color: #fff; text-shadow: 0 2px 0 var(--ink), 0 0 4px var(--ink); margin-top: 2px; }
#hud .landstamp small:empty { display: none; }
#hud .landstamp.STOMPED b { font-size: 40px; color: #FFC21A; transform: rotate(-6deg); }
#hud .landstamp.PERFECT b, #hud .landstamp.CLEAN b, #hud .landstamp.GOOD b { font-size: 22px; color: #fff; -webkit-text-stroke: 1.2px var(--ink); text-shadow: 0 3px 0 var(--ink); }
#hud .landstamp.PERFECT b { color: #FFC21A; } #hud .landstamp.CLEAN b { color: #B6F01E; }
#hud .landstamp.SKETCHY b { font-size: 18px; color: #FF7A1A; -webkit-text-stroke: 1px var(--ink); text-shadow: 0 2px 0 var(--ink); }
#hud .landstamp.SKETCHY small { color: #A9AFC9; font-size: 14px; }
@media (orientation: portrait) { #hud .landstamp { top: 22%; } #hud .landstamp.STOMPED b { font-size: 34px; } }
#hud .corner { position: absolute; font: 800 11px/1 system-ui, sans-serif; letter-spacing: 1px; color: #B6F01E; opacity: 0; transition: opacity 0.15s;
  text-shadow: 0 1px 0 var(--ink), 0 0 3px var(--ink); padding: 3px 5px; }
#hud .corner.on { opacity: 0.95; }
#hud .corner.tick { font-size: 0; width: 12px; height: 12px; padding: 0; border: 0 solid #B6F01E; }
#hud .corner.tl { left: calc(var(--l) + 6px); top: 42%; } #hud .corner.tr { right: calc(var(--r) + 6px); top: 42%; }
#hud .corner.bl { left: calc(var(--l) + 6px); top: 68%; } #hud .corner.br { right: calc(var(--r) + 6px); top: 68%; }
#hud .corner.tick.tl { border-width: 3px 0 0 3px; } #hud .corner.tick.tr { border-width: 3px 3px 0 0; }
#hud .corner.tick.bl { border-width: 0 0 3px 3px; } #hud .corner.tick.br { border-width: 0 3px 3px 0; }
#hud .corner.pick { opacity: 1; color: #1B1F3B; background: #B6F01E; text-shadow: none; transition: none; }
#hud .corner.tick.pick { font-size: 0; }
@media (orientation: portrait) { #hud .laneban { top: 33%; } #hud .laneban > span { font-size: 12px; padding: 3px 6px 2px; } #hud .laneban.lane > span { font-size: 17px; } }
@media (max-height: 420px) { #hud .paused ul { columns: 2; column-gap: 18px; } #hud .paused .panel { max-width: 92vw; } }
@keyframes jjpulse { 0%, 100% { transform: translateX(-50%) scale(1); } 50% { transform: translateX(-50%) scale(1.07); } }
@media (orientation: portrait) { #hud .stamp { top: 15%; font-size: 32px; } #hud .grade { top: 22%; } #hud .word { top: 27%; } #hud .trickname, #hud .presslive { top: 80%; } }
${BAR_CSS}
${CIRCLE_CSS}
`;

const ACCENT = { spin: '#19D3F3', flip: '#FF2E88', grab: '#B6F01E', rail: '#FF7A1A', gap: '#FFC21A', wall: '#F5C518', ground: '#1FC7D4', other: '#FFFFFF' };
const POPUP = { TIME: 1.1, MAX: 4, RISE: 70 };
// the build's commit (vite define), shown in the pause panel and on the title prompt so a stale cached page is easy to spot
const BUILD_ID = typeof __JJ_BUILD__ !== 'undefined' ? __JJ_BUILD__ : 'dev';

export function configurePopups(o) { Object.assign(POPUP, o); }
// lane themes L4 (FABLE-LANE-THEMES-PLAN 3.4, H1): each lane by its theme's word and colour
const LANE_NAMES = { yard: 'FLOW', main: 'AIR', courts: 'STREET' };
const THEME_HEX = { FLOW: '#F5C518', AIR: '#FF4FA3', STREET: '#1FC7D4' };
const LANE_HEX = { yard: THEME_HEX.FLOW, main: THEME_HEX.AIR, courts: THEME_HEX.STREET };
const ARROW = { '-1': '\u25C0', 0: '\u25BC', 1: '\u25B6' };
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const MEDAL_HEX = { GOLD: '#FFC21A', SILVER: '#DDE3F0', BRONZE: '#E08A4C' };

// Zone themes Z2: the zone card's icon, a 20 x 20 glyph in the accent colour (identity `icon`)
export const ZONE_ICONS = {
  fir: '<path d="M10 1 4 9h3l-4 6h5v4h4v-4h5l-4-6h3z"/>',
  peak: '<path d="M1 18 8 5l3 5 2-3 6 11z"/>',
  gap: '<path d="M1 18V9l6 2v7zm12 0v-5l6-4v9zM3 6l5-3 4 3 5-2-1 3-4 1-4-2-4 2z"/>',
  gully: '<path d="M1 3h4l3 9h4l3-9h4l-5 15H6z"/>',
  arch: '<path d="M2 19V8a8 8 0 0116 0v11h-4V8a4 4 0 00-8 0v11z"/>',
  crane: '<path d="M3 19V4h2v2h13v2H5v11zm11-9h2v5h-2z"/>',
  block: '<path d="M2 19V7l5-3v4l5-3v4l6-3v13z"/>',
  court: '<path d="M3 3h14v8h-3v-2h1V5H5v4h1v2H3zm4 9h6l-1 7H8z"/>',
  fork: '<path d="M9 19v-7L4 6V1h2v4l4 4 4-4V1h2v5l-5 6v7z"/>',
  pipe: '<path d="M1 3h3v6a6 6 0 0012 0V3h3v6a9 9 0 01-18 0z"/>',
  flag: '<path d="M4 1h2v18H4zm3 1h11l-3 4 3 4H7z"/>',
  junk: '<path d="M2 18l3-9 5 3 3-7 5 13z"/>',
  arrow: '<path d="M10 19 2 9h5V1h6v8h5z"/>',
  sign: '<path d="M9 1h2v18H9zM3 3h10l3 2-3 2H3zm4 6h10v4H7l-3-2z"/>',
};

/**
 * Air plan H1: the upper-centre band's queue, without DOM (tests use it). One item at a time. An item
 * { run, ms, wait, hide }: `wait` items (hints, lane banners, zone cards) never start in the air nor within
 * QUIET_AFTER s of a landing, and queue behind each other; the others (notes: PERFECT POP, STOMPED...) show at
 * once, and put a waiting item that was showing back at the head of the queue with the time it had left.
 * step(dt, air) every frame.
 */
/**
 * Feel pass L2: the speed readout's flash for a landing event: { text, color, ms } on a PERFECT (or STOMPED) or SKETCHY
 * landing, null on CLEAN. The change is the landing speed against the take-off's (`takeIn`, sim m/s), in real km/h.
 */
export function speedFlashOf(e, takeIn, accent = '#fff') {
  if (!e || e.type !== 'land' || e.rail || !(takeIn > 0)) return null;
  const good = e.grade === 'PERFECT' || e.stomp === 'STOMPED', bad = e.grade === 'SKETCHY';
  if (!good && !bad) return null;
  const d = Math.round(realSpeed((e.speed - takeIn) * 3.6));
  if (good && d < LANDFX.FLASH_MIN_KMH) return null;
  return bad
    ? { text: d < 0 ? `${d} km/h` : 'SKETCHY', color: LANDFX.FLASH_SKETCHY, ms: LANDFX.FLASH * 1000 }
    : { text: `+${d} km/h`, color: accent, ms: LANDFX.FLASH * 1000 };
}
export const BAND = { QUIET_AFTER: 0.6, MAX: 4, MIN_REST: 0.4 };
export function createBandQueue(o = BAND) {
  const q = { items: [], cur: null, left: 0, hold: 0, air: false };
  q.drain = () => {
    if (q.left > 0 || q.air || q.hold > 0 || !q.items.length) return false;
    const it = q.items.shift();
    q.cur = it; q.left = it.ms / 1000; it.run();
    return true;
  };
  q.push = (item) => {
    if (!item.wait) {
      if (q.cur && q.cur.wait && q.left > o.MIN_REST) { if (q.cur.hide) q.cur.hide(); q.items.unshift({ ...q.cur, ms: q.left * 1000 }); }
      q.cur = item; q.left = item.ms / 1000; item.run();
      return true;
    }
    q.items.push(item);
    while (q.items.length > o.MAX) q.items.shift();
    return q.drain();
  };
  q.step = (dt, air) => {
    q.air = !!air;
    q.hold = air ? o.QUIET_AFTER : Math.max(0, q.hold - dt);
    q.left = Math.max(0, q.left - dt);
    if (q.left <= 0) q.cur = null;
    q.drain();
  };
  return q;
}

export function createHud({ onPause, onRestart, onGuide, onSetting, onMaps, onSled = null, sticky = false, peakStyle } = {}) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.id = 'hud';
  root.innerHTML = `
    <button class="pause" aria-label="Pause"></button>
    ${onSled ? '<button class="sled" aria-label="Snowmobile tow (T)"><svg viewBox="0 0 40 30"><path d="M3 20h5l3-8h10l3 5h9l4 3v4H3z"/><circle cx="12" cy="25" r="3.2"/><circle cx="28" cy="25" r="3.2"/></svg><span class="lbl">SLED</span></button><div class="sledwhy"></div>' : ''}
    <div class="score"><div class="run"><span>0</span><em></em><b class="pace"><i></i></b></div>
      <div class="row"><span class="multx">x1</span><div class="chip total"><span>0</span></div><span class="walls"></span></div>
      <div class="why"></div><div class="clock"><i></i></div><div><span class="chip mult"><span>x1</span></span></div>
      <div class="flow"><i></i></div><div class="flowword">FLOW</div><div class="banked"></div>
      <div><span class="chip chain"><span><i>CHAIN x1</i><em class="pips"></em></span></span></div>
      <div class="link"><div class="lbl"><em></em>LINE<b>x1</b></div><div class="bar"><i></i></div></div></div>
    <div class="tricks"><div class="timer"><i></i></div></div>
    <div class="speed"><span>0</span><small>km/h</small><em></em></div>
    <div class="jamchip"></div>
    <div class="boost"><div class="lbl">BOOST</div><div class="bar"><i></i></div></div>
    <div class="chip grade"><span></span></div>
    <div class="stamp"></div>
    <div class="landstamp"><b></b><small></small></div>
    ${BAR_HTML}
    ${circleHtml(peakStyle)}
    <div class="trickname"><b></b><small></small></div>
    <div class="presslive"><b></b><small></small><span class="arc"><i></i></span></div>
    <div class="corner tl"></div><div class="corner tr"></div><div class="corner bl"></div><div class="corner br"></div>
    <div class="windpips"></div><div class="grabhint"><span class="cur"></span><span class="u">METHOD</span><span class="d">TAIL</span><span class="l">MUTE</span><span class="r">STALEFISH</span><span class="ul"></span><span class="ur"></span><span class="dl"></span><span class="dr"></span></div>
    <div class="chip word"><span></span></div>
    <div class="chip zone"><span><svg viewBox="0 0 20 20"></svg><b></b><small></small></span></div>
    <div class="laneban"></div>
    <div class="finish"><b>FINISH</b><div class="medal"></div><small></small><div class="more"></div></div>
    <div class="prompt">TAP TO RIDE<small>drag to steer &middot; tap to pop &middot; flick in the air</small><small class="buildid">build ${BUILD_ID}</small></div>
    <div class="paused"><div class="panel"><h2>PAUSED</h2><small class="buildid">build ${BUILD_ID}</small>
      <div class="buttons"><button class="resume">RESUME</button><button class="restart">RESTART</button><button class="howto">HOW TO TRICK</button><button class="feel">CAMERA: CALM</button><button class="exit">&#9666; EXIT TO MAPS</button></div>
      <div class="settings"><button data-k="sound">SOUND: ON</button><button data-k="cues">CUES: ON</button><button data-k="buzz">BUZZ: ON</button><button data-k="anim">ANIM: NEW</button><button data-k="air">AIR: OLD</button><button data-k="cam">HIGH CAM: OFF</button></div>
      <div class="mulbreak"></div><h3>SPOTS <small></small></h3><ul></ul><div class="perf"></div><button class="copyperf">COPY PERF</button><textarea class="perfcopy" readonly></textarea></div></div>
    <div class="touch"></div><div class="touch"></div>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  // Per-frame writes go through these (perf plan stage 2): a write only when the value changed, since the browser
  // records a mutation (and may lay out and repaint) even for the same string. Bars are transform: scaleX, which
  // the compositor draws without a layout, rounded to 0.005.
  const txt = (el, v) => { if (el._jt !== v) { el._jt = v; el.textContent = v; } };
  const sty = (el, k, v) => { const c = el._js || (el._js = {}); if (c[k] !== v) { c[k] = v; el.style[k] = v; } };
  const cssVar = (el, k, v) => { const c = el._js || (el._js = {}); if (c[k] !== v) { c[k] = v; el.style.setProperty(k, v); } };
  const cls = (el, k, on) => { const c = el._jc || (el._jc = {}); if (c[k] !== on) { c[k] = on; el.classList.toggle(k, on); } };
  const bar = (el, k) => { const v = Math.round(Math.min(1, Math.max(0, k)) * 200) / 200; if (el._jb !== v) { el._jb = v; el.style.transform = `scaleX(${v})`; } };
  const speed = $('.speed span'), total = $('.score .total span'), mult = $('.score .mult'), multText = $('.score .mult span');
  const flowBar = $('.flow i'), flowBox = $('.flow'), flowWord = $('.flowword'), banked = $('.score .banked');
  const tricks = $('.tricks'), timer = $('.timer'), timerBar = $('.timer i'), scoreEl = $('.score');
  const grade = $('.grade'), gradeText = $('.grade span'), stamp = $('.stamp'), word = $('.word'), wordText = $('.word span');
  const laneBan = $('.laneban');
  const zone = $('.zone'), zoneText = $('.zone b'), zoneSub = $('.zone small'), zoneIcon = $('.zone svg'), finish = $('.finish'), finishText = $('.finish small');
  const prompt = $('.prompt'), paused = $('.paused'), spotsList = $('.paused ul');
  const perf = $('.paused .perf'), touchEls = [...root.querySelectorAll('.touch')];
  // the pause panel's COPY PERF: main.js answers the window event (it holds the perf overlay)
  $('.paused .copyperf').addEventListener('click', () => window.dispatchEvent(new Event('jj:perf-copy')));
  const barView = createBarView(root); // active-reload plan R1: the timing bar
  const peakView = createPeakView(root); // the PEAK timing circle by the rider (src/ui/timingCircles.js): a sweep, or a ring with ?peak=ring
  const landHudView = createRingView(root, '.pcirc.lc'); // the LAND circle's stand-in when the snow's cannot be seen
  let touchNext = 0;
  // air plan LF1: what flashes is hidden on the game's clock (hud.band), so the band's queue, the landing stamp and
  // what they show agree, also under a driven clock (tools)
  const hides = new Map();
  let clock = 0;
  const flash = (el, ms) => {
    el.classList.add('show');
    if (!sticky) hides.set(el, clock + ms / 1000); // sticky: frozen screenshots
  };
  // S3: the snowmobile button (Glacier only): a touch on it never reaches the gesture recogniser (as the pause button), and is one `sled` press for the step
  const sledBtn = onSled ? $('.sled') : null, sledWhy = onSled ? $('.sledwhy') : null;
  let sledWhyT = 0, sledFace = '';
  const sledLbl = sledBtn ? sledBtn.querySelector('.lbl') : null, SLED_FACES = ['ready', 'towing', 'cool'];
  if (sledBtn) {
    root.classList.add('hassled');
    sledBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); onSled(); });
    sledBtn.addEventListener('pointerup', (e) => { e.stopPropagation(); });
  }
  // a press pauses; held for LONG_PRESS_MS it toggles the ?perf=1 overlay instead (a window event, 'jj:perf')
  // and rides on, so the overlay can be opened on a phone without editing the address
  const LONG_PRESS_MS = 700;
  let longTimer = 0;
  const endPress = () => { clearTimeout(longTimer); longTimer = 0; };
  $('.pause').addEventListener('pointerdown', (e) => {
    e.stopPropagation(); e.preventDefault(); onPause && onPause(true);
    endPress();
    longTimer = setTimeout(() => { longTimer = 0; window.dispatchEvent(new Event('jj:perf')); onPause && onPause(false); }, LONG_PRESS_MS);
  });
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, endPress);
  // tap anywhere outside the panel, or RESUME, to ride on; RESTART opens the map menu to pick the spawn to restart at
  // (game.js: the game stays paused under the menu, a spawn tap restarts there, BACK returns to this menu)
  paused.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.target.closest('.perfcopy')) return; e.preventDefault(); if (e.target === paused || e.target.closest('.resume')) onPause && onPause(false); });
  $('.restart').addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); onRestart && onRestart(); });
  // controls fix: the "How to trick" guide, from the pause menu
  $('.howto').addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); onGuide && onGuide(); });
  // feel plan 3.4: switch between the calm flow camera and the arcade one (before the plan) to compare (main.js)
  const feelBtn = $('.feel');
  const feelLabel = (p) => { feelBtn.textContent = `CAMERA: ${String(p || 'calm').toUpperCase()}`; };
  feelLabel(FEEL.PROFILE);
  feelBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); window.dispatchEvent(new Event('jj:feel-toggle')); });
  window.addEventListener('jj:feel', (e) => feelLabel(e.detail));
  // EXIT TO MAPS: the map menu (src/ui/mapMenu.js, game.js), to change the map or the spawn point
  $('.exit').addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); onMaps && onMaps(); });
  // v2-circles2 A2: the three settings cycle on a press (game.js keeps and saves them)
  const setBtns = [...root.querySelectorAll('.paused .settings button')];
  for (const b of setBtns) b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); onSetting && onSetting(b.dataset.k); });

  const boostEl = $('.boost'), boostBar = $('.boost .bar i'), boostLbl = $('.boost .lbl');
  const chainEl = $('.chain'), chainText = $('.chain i'), chainPips = $('.chain .pips');
  const wallsEl = $('.score .walls'); let shownWalls = 0;
  const trickEl = $('.trickname'), trickText = $('.trickname b'), trickSub = $('.trickname small');
  const hintEl = $('.grabhint'), hintCur = $('.grabhint .cur'), hintDirs = { up: $('.grabhint .u'), down: $('.grabhint .d'), left: $('.grabhint .l'), right: $('.grabhint .r'),
    'up-left': $('.grabhint .ul'), 'up-right': $('.grabhint .ur'), 'down-left': $('.grabhint .dl'), 'down-right': $('.grabhint .dr') };
  const windEl = $('.windpips');
  let trickTimer = 0, hintKey = '', windKey = '';
  const linkEl = $('.link'), linkMul = $('.link b'), linkLane = $('.link em'), linkBar = $('.link .bar i');
  const medalEl = $('.finish .medal'), moreEl = $('.finish .more');
  const runEl = $('.score .run span'), runMedal = $('.score .run em'), paceEl = $('.score .run .pace'), paceBar = $('.score .run .pace i');
  const multX = $('.score .multx'), whyEl = $('.score .why'), clockEl = $('.score .clock'), clockBar = $('.score .clock i'), mulBreak = $('.paused .mulbreak');
  let shownMult = 1, whyTimer = 0, runCount = null, shownRun = -1, runTextAt = 0, medalAt = 0;
  let speedFlashT = 0;
  let shownSpeed = -1, shownTotal = -1, shownChain = -1, shownBoost = '';
  const liveEl = $('.presslive'), liveName = $('.presslive b'), liveSub = $('.presslive small'), liveArc = $('.presslive .arc i');
  let liveKey = '';
  // air plan LF1: the landing stamp (one word, the air's points counting up under it)
  const lsEl = $('.landstamp'), lsWord = $('.landstamp b'), lsNum = $('.landstamp small');
  let lsCount = null;
  // air plan H1: the four corner words (active-reload A4: with the timing bar; the grab ring is gone)
  const cornerEls = { tl: $('.corner.tl'), tr: $('.corner.tr'), bl: $('.corner.bl'), br: $('.corner.br') };
  let gTimer = 0, cornerKey = '';
  // two-thumb playtest: the lower corner words sit at 68% unless the score list (lower right) reaches up to them;
  // then both rise to just above the list, so INDY is never under a chip
  function placeLowCorners() {
    const { bl, br } = cornerEls;
    bl.style.top = br.style.top = '';
    const a = br.getBoundingClientRect(), b = tricks.getBoundingClientRect(), o = root.getBoundingClientRect();
    if (!chips.length || !(b.height > 0) || !(a.height > 0) || a.bottom + 6 <= b.top) return;
    bl.style.top = br.style.top = `${Math.max(0, b.top - o.top - a.height - 8)}px`;
  }
  // air plan H1: the upper-centre band (notes, hints, lane banners, zone cards), one at a time, quiet in the air
  const bandQ = createBandQueue();
  const pops = []; // fun pass 1g: score pop-ups riding with the rider
  const chips = [];
  const hud = {
    root,
    setSpeed(kmh) { const v = Math.round(kmh); if (v !== shownSpeed) { speed.textContent = String(v); shownSpeed = v; } },
    /** Feel pass L2: flash the speed readout with a landing's change ({ text, color, ms } from speedFlashOf). */
    speedFlash(f) {
      if (!f) return;
      const box = speed.parentNode, em = box.querySelector('em');
      em.textContent = f.text; box.style.setProperty('--flash', f.color); box.classList.add('flash');
      clearTimeout(speedFlashT); speedFlashT = setTimeout(() => box.classList.remove('flash'), f.ms);
    },
    /** Line score, multiplier, Flow and the line timer, every frame. */
    setLine({ total: t, mult: m, flow, flowOn, timer: tf, open, fade = 0, style = 0, run = null, shown = null, pace = null }) {
      const fading = open && fade > 0;
      cls(scoreEl, 'fading', fading);
      cls(tricks, 'fading', fading);
      if (fading) cssVar(scoreEl, '--fade', fade.toFixed(2));
      const v = Math.round(t);
      if (v !== shownTotal) { total.textContent = fmt(v); shownTotal = v; }
      // trick depth 3.4: the style the line has earned so far, paid at the bank (air plan S1: the multiplier itself
      // is the one number beside the total)
      txt(multText, style > 0 ? `STYLE +${Math.round(style * 100)}%` : '');
      sty(mult, 'visibility', open && style > 0 ? 'visible' : 'hidden');
      // air plan S1: one multiplier, line x LINK (`shown`; the line multiplier alone without it)
      const sm = shown ?? m;
      txt(multX, `x${sm % 1 ? sm.toFixed(1) : sm}`);
      sty(multX, 'opacity', open && sm > 1 ? '1' : '0');
      sty(total.parentElement, 'opacity', open ? '1' : '0.45');
      if (sm < shownMult - 1e-9 && !open) { multX.classList.remove('reset'); void multX.offsetWidth; multX.classList.add('reset'); }
      shownMult = sm;
      // the run total counts up over COUNT_MS when it jumps (a bank), and the pace to the next medal; the numbers
      // change at most 10 times a second (the final value at once)
      if (run !== null) {
        const now = performance.now();
        if (!runCount || runCount.to !== run) runCount = { from: runCount ? runCount.cur : run, to: run, t0: now, cur: runCount ? runCount.cur : run };
        const k = Math.min(1, (now - runCount.t0) / 500);
        runCount.cur = runCount.from + (runCount.to - runCount.from) * (sticky ? 1 : k * (2 - k));
        const rv = Math.round(runCount.cur);
        const tick = sticky || now >= runTextAt || rv === runCount.to;
        if (rv !== shownRun && tick) { runEl.textContent = `RUN ${fmt(rv)}`; shownRun = rv; runTextAt = now + 100; }
        const medal = pace ? `${pace.medal} ${Math.floor(pace.k * 100)}%` : 'GOLD!';
        if (medal !== runMedal._jt && (sticky || now >= medalAt || !pace)) { txt(runMedal, medal); medalAt = now + 100; }
        cssVar(paceEl, '--medal', MEDAL_HEX[pace ? pace.medal : 'GOLD']);
        bar(paceBar, pace ? pace.k : 1);
      }
      bar(flowBar, flow / 100);
      cls(flowBox, 'on', flowOn);
      cls(flowWord, 'on', flowOn);
      sty(timer, 'visibility', open ? 'visible' : 'hidden');
      bar(timerBar, tf);
      // the line clock: full while safe, drains to the bank (the line's own timer: LINE_OPEN then LINE_FADE)
      sty(clockEl, 'visibility', open ? 'visible' : 'hidden');
      bar(clockBar, tf);
    },
    /** Air plan S1: the multiplier rose: it bumps, and the reason slides out under it for 0.8 s. */
    multUp(why) {
      multX.classList.remove('bump'); void multX.offsetWidth; multX.classList.add('bump');
      setTimeout(() => multX.classList.remove('bump'), 140);
      whyEl.textContent = `+${why}`;
      whyEl.classList.add('show');
      clearTimeout(whyTimer);
      if (!sticky) whyTimer = setTimeout(() => whyEl.classList.remove('show'), 800);
    },
    /** Air plan S1: the pause menu's breakdown of the multiplier. */
    setMulBreak(text) { mulBreak.textContent = text || ''; },
    /** Fun pass 1d: the boost meter (0..1), the burst's share left (0..1, 0 when none). */
    setBoost(meter, burst = 0) {
      const full = meter >= 1 && burst <= 0, on = burst > 0;
      const key = `${(on ? burst : meter).toFixed(3)}|${full}|${on}`;
      if (key === shownBoost) return;
      shownBoost = key;
      bar(boostBar, on ? burst : meter);
      boostEl.classList.toggle('full', full);
      boostEl.classList.toggle('on', on);
      boostLbl.textContent = on ? 'BOOST!' : full ? 'BOOST  ·  DOUBLE TAP' : 'BOOST';
    },
    /** Pipe plan P6: the walls in the current run of pipe walls, `WALLS xN` from the second (hidden under 2). */
    setWalls(n) {
      if (n === shownWalls) return;
      shownWalls = n;
      wallsEl.textContent = n >= 2 ? `WALLS x${n}` : '';
      wallsEl.classList.toggle('show', n >= 2);
    },
    /** Fun pass 1d: the trick chain multiplier (hidden at x1); bumps when it rises. Controls fix: with its steps as pips. */
    setChain(mult, steps = 0, max = 4) {
      if (mult === shownChain) return;
      const up = mult > shownChain;
      shownChain = mult;
      chainText.textContent = `CHAIN x${mult % 1 ? mult.toFixed(1) : mult}`;
      chainPips.textContent = steps > 0 ? '\u25CF'.repeat(Math.min(steps, max)) + '\u25CB'.repeat(Math.max(0, max - steps)) : '';
      chainEl.classList.toggle('show', mult > 1);
      if (up && mult > 1) { chainEl.classList.add('bump'); setTimeout(() => chainEl.classList.remove('bump'), 140); }
    },
    /**
     * Air plan A1: the press while it is held: { name, secs (-1: no clock), pts, charge 0..1, gold } or null. The
     * name and its time and points count up live; the underline fills with the charge.
     */
    pressLive(p) {
      const key = p ? `${p.name}|${p.secs < 0 ? '' : p.secs.toFixed(1)}|${Math.round(p.pts)}|${p.charge.toFixed(2)}|${p.gold}` : '';
      if (key === liveKey) return;
      liveKey = key;
      liveEl.classList.toggle('on', !!p);
      if (!p) return;
      liveName.textContent = p.name;
      liveSub.textContent = p.secs < 0 ? '' : `${p.secs.toFixed(1)} s  +${fmt(p.pts)}`;
      liveArc.style.width = `${(Math.min(1, Math.max(0, p.charge)) * 100).toFixed(0)}%`;
      liveEl.classList.toggle('gold', !!p.gold);
    },
    /** Controls fix: a trick's name, large, the moment it starts (and the chain it scores at underneath). */
    trickName(text, accent = '#fff', sub = '', ms = 1000) {
      trickText.textContent = text;
      trickEl.style.setProperty('--accent', accent);
      trickSub.textContent = sub;
      trickEl.classList.remove('on'); void trickEl.offsetWidth; trickEl.classList.add('on');
      clearTimeout(trickTimer);
      if (!sticky) trickTimer = setTimeout(() => trickEl.classList.remove('on'), ms);
    },
    /** Active-reload plan R1: the timing bar (src/ui/timingBar.js); s from its controller, null hides it. */
    timingBar(s) { barView.draw(s); },
    /** The PEAK timing circle (src/ui/timingCircles.js createPeakView); null hides it. */
    peakCircle(s) { peakView.draw(s); },
    /** The LAND timing circle drawn by the rider (when the one on the snow cannot be seen); null hides it. */
    landCircle(s) { landHudView.draw(s); },
    /**
     * Air plan H1, active-reload plan A4 (the grab ring is gone): the corner words with the timing bar's lime block.
     * corners { tl, tr, bl, br } grab names or null; words: names (else ticks).
     */
    grabCorners(corners, words = true) {
      const ck = corners ? `${words ? 1 : 0}|${Object.values(corners).join()}` : '';
      if (ck === cornerKey) return;
      cornerKey = ck;
      for (const [k, el] of Object.entries(cornerEls)) {
        if (el.classList.contains('pick')) continue;
        el.classList.toggle('on', !!ck);
        el.classList.toggle('tick', !!ck && !words);
        if (ck) el.textContent = corners[k] || '';
      }
      if (ck) placeLowCorners();
    },
    /** Air plan H1: a tap grabbed in the corner `k` ('tl', 'tr', 'bl', 'br'): it flashes lime. */
    grabPick(k) {
      const el = cornerEls[k];
      for (const c of Object.values(cornerEls)) c.classList.remove('pick');
      if (el) { el.classList.add('pick', 'on'); }
      clearTimeout(gTimer);
      gTimer = setTimeout(() => { for (const c of Object.values(cornerEls)) c.classList.remove('pick', 'on'); cornerKey = ''; }, 350);
    },
    /**
     * Controls fix: while a hold is on in the air, the four grab drags around where the hold began (`at`, CSS px),
     * the one picked lit, and the grab's name above. null hides it.
     */
    grabHint(h) {
      // h: { at, name, labels: { up, down, left, right } (what each drag picks from here), sel: the drag picked }
      const key = h ? `${Math.round(h.at.x)},${Math.round(h.at.y)}|${h.sel}|${h.name}|${Object.values(h.labels || {}).join()}` : '';
      if (key === hintKey) return;
      hintKey = key;
      hintEl.classList.toggle('on', !!h);
      if (!h) return;
      const x = Math.min(innerWidth - 110, Math.max(110, h.at.x)), y = Math.min(innerHeight - 80, Math.max(130, h.at.y));
      hintEl.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
      hintCur.textContent = h.name;
      for (const [k, el] of Object.entries(hintDirs)) {
        if (h.labels && h.labels[k]) el.textContent = h.labels[k];
        el.style.display = h.labels && !h.labels[k] ? 'none' : ''; // (a blank label hides its word: the live grab name alone)
        el.classList.toggle('sel', k === h.sel);
      }
    },
    /**
     * Throw and Hold E2: the winding thumb's pips, in an arc 46 px above it: `lit` of `max` (one more each half circle of a
     * spin, circle of a flip). null hides them.
     */
    windPips(w) {
      const key = w && w.max > 0 ? `${Math.round(w.at.x / 4)},${Math.round(w.at.y / 4)}|${w.lit}|${w.max}` : '';
      if (key === windKey) return;
      windKey = key;
      windEl.classList.toggle('on', !!key);
      if (!key) return;
      const n = Math.min(8, w.max);
      while (windEl.children.length < n) windEl.appendChild(document.createElement('i'));
      const x = Math.min(innerWidth - 60, Math.max(60, w.at.x)), y = Math.max(70, w.at.y - 46);
      windEl.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
      for (let i = 0; i < windEl.children.length; i++) {
        const el = windEl.children[i];
        el.style.display = i < n ? '' : 'none';
        if (i < n) {
          const a = n === 1 ? 0 : -0.9 + (1.8 * i) / (n - 1); // radians off straight up, an arc
          el.style.left = `${(Math.sin(a) * 38).toFixed(1)}px`; el.style.top = `${(-Math.cos(a) * 14 + 14).toFixed(1)}px`;
          el.classList.toggle('lit', i < w.lit);
        }
      }
    },
    /** Fun pass 1e: the LINE link multiplier, its timer (0..1) and the lane's name. */
    setLink(mult, timer, lane) {
      cls(linkEl, 'show', mult > 1 || !!lane);
      txt(linkMul, `x${mult % 1 ? mult.toFixed(2).replace(/0$/, '') : mult}`);
      txt(linkLane, lane ? LANE_NAMES[lane] : '');
      cssVar(linkEl, '--lane', LANE_HEX[lane] || '#fff');
      bar(linkBar, timer);
    },
    /** Fun pass 1g: a pop-up over the rider (points and a name), kept for FEEL.POPUP_TIME. */
    popup(text, sub = '', accent = '#FFC21A') {
      const el = document.createElement('div');
      el.className = 'pop';
      el.style.setProperty('--accent', accent);
      el.textContent = text;
      if (sub) { const sm = document.createElement('small'); sm.textContent = sub; el.appendChild(sm); }
      root.appendChild(el);
      // to the upper right of the rider, clear of the centred grade and notes; a second one staggers
      pops.push({ el, age: 0, dx: 90 + (pops.length % 2) * 26 });
      while (pops.length > POPUP.MAX) pops.shift().el.remove();
    },
    /** S3: the button's face from the rider's `sled` state: 'off' (greyed), 'ready', 'towing' (LET GO), 'cool' (cooldown); `why` a refusal's text, shown for 1.2 s. */
    setSled(face, why = '') {
      if (!sledBtn) return;
      if (face !== sledFace) { // (the DOM only on a change: this runs every frame)
        sledFace = face;
        sledBtn.classList.toggle('on', face !== 'hidden');
        for (const c of SLED_FACES) sledBtn.classList.toggle(c, face === c);
        sledLbl.textContent = face === 'towing' ? 'LET GO' : 'SLED';
      }
      if (why) { sledWhy.textContent = why; sledWhy.classList.add('show'); sledWhyT = clock + 1.2; }
      else if (sledWhyT && clock >= sledWhyT) { sledWhy.classList.remove('show'); sledWhyT = 0; }
    },
    /** Every frame: move the pop-ups with the rider's screen point (x, y in CSS px; null when off screen). */
    updatePopups(dt, at) {
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i];
        p.age += dt;
        const k = p.age / POPUP.TIME;
        if (k >= 1 || !at) { if (k >= 1) { p.el.remove(); pops.splice(i, 1); } else p.el.style.opacity = '0'; continue; }
        const rise = POPUP.RISE * (1 - Math.pow(1 - Math.min(1, k * 1.6), 2)), sc = k < 0.12 ? 0.6 + 4 * k : 1.08 - 0.08 * Math.min(1, k * 2);
        p.el.style.transform = `translate(${(at[0] + p.dx).toFixed(1)}px, ${(at[1] - rise - i * 4).toFixed(1)}px) translate(-50%, -100%) scale(${sc.toFixed(3)})`;
        p.el.style.opacity = String(k > 0.75 ? (1 - k) / 0.25 : 1);
      }
    },
    /** A scoring entry: a chip in the lower-right list (the last four, newest at the bottom). */
    entry({ name, family, pts, staked = 0, lane = null }) {
      const c = document.createElement('div');
      c.className = 'chip';
      c.style.setProperty('--accent', ACCENT[family] || '#fff');
      c.innerHTML = `<span></span>`;
      c.firstChild.textContent = name;
      const s = document.createElement('small');
      s.textContent = fmt(pts);
      // lane themes L4: a staked entry shows its lane's multiplier in the lane's colour
      if (staked && staked !== 1) { const t = document.createElement('i'); t.textContent = `x${staked}`; t.style.color = LANE_HEX[lane] || '#fff'; s.appendChild(t); }
      c.firstChild.appendChild(s);
      tricks.insertBefore(c, timer);
      chips.push(c);
      while (chips.length > 4) chips.shift().remove();
      if (cornerKey) placeLowCorners();
    },
    /** The line banked: clear the list and show the banked total under the score for a moment. */
    bank({ total: t, line = t, style = 0 }) {
      banked.textContent = style > 0 ? `+${fmt(line)} + STYLE ${fmt(style)}` : `+${fmt(t)}`;
      banked.style.opacity = '1';
      if (!sticky) setTimeout(() => { banked.style.opacity = '0'; }, 1500);
      // air plan S1: the bank moment, a stamp (the run total counts up in setLine, the multiplier flashes back to x1)
      hud.stamp(`BANKED ${fmt(t)}`);
      for (const c of chips.splice(0)) { c.style.opacity = '0'; setTimeout(() => c.remove(), 300); }
    },
    /**
     * Air plan LF1: the landing's one beat. kind STOMPED, PERFECT, CLEAN, GOOD or SKETCHY; word what it says
     * ("STOMPED x3", "LOCKED", "CLEAN · AIR"); pts the air's points, counted up over `count` s; scale (a rail lock 0.6).
     */
    landStamp({ kind, word: w = kind, pts = 0, count = 0.35, scale = 1, ms = 1100 }) {
      lsEl.className = `landstamp ${kind}`;
      lsEl.style.setProperty('--s', String(scale));
      lsWord.textContent = w;
      // the count-up runs on the game's clock (hud.band), from a third of the total
      const total = Math.round(pts);
      lsCount = total > 0 && !sticky && count > 0 ? { total, t: 0, dur: count } : null;
      lsNum.textContent = total > 0 ? `+${fmt(lsCount ? total / 3 : total)}` : '';
      lsEl.classList.remove('show'); void lsEl.offsetWidth;
      flash(lsEl, ms);
    },
    grade(g) { gradeText.textContent = g; grade.className = `chip grade ${g}`; flash(grade, 800); },
    stamp(text) { stamp.textContent = text; stamp.classList.remove('gold'); flash(stamp, 1200); },
    /** N1: GOLD LINE, with the GOLD target's name under it (it replaces the plain THREAD, OVER or SCRAP LINE). */
    gold(label, name = '') {
      stamp.textContent = label;
      if (name) { const sub = document.createElement('small'); sub.textContent = name.toUpperCase(); stamp.appendChild(sub); }
      stamp.classList.add('gold');
      flash(stamp, 1400);
    },
    /** A small word in the centre for things that are not scored (the rail style changing, a carve). */
    /** v2-circles2 V3: a jam's small chip bottom left ('EARLY', 'LATE', 'GRAB LATE'), 0.9 s. */
    jamWord(text) { const c = $('.jamchip'); c.textContent = text; c.classList.remove('show'); void c.offsetWidth; c.classList.add('show'); },
    note(text, ms = 700) { bandQ.push({ ms, run: () => { wordText.textContent = text; flash(word, ms); }, hide: () => word.classList.remove('show') }); },
    /** Air plan H1: a hint in the same spot, but it waits for the ground (and for anything showing there). */
    hint(text, ms = 2000) { bandQ.push({ ms, wait: true, run: () => { wordText.textContent = text; flash(word, ms); }, hide: () => word.classList.remove('show') }); },
    /** Air plan H1: every frame, with whether the rider is in the air: the band's queue moves on. */
    band(dt, air) {
      clock += dt;
      for (const [el, t] of hides) if (clock >= t) { el.classList.remove('show'); hides.delete(el); }
      bandQ.step(dt, air);
      if (lsCount) { // air plan LF1: the landing stamp's count-up
        lsCount.t += dt;
        const k = Math.min(1, lsCount.t / lsCount.dur);
        lsNum.textContent = `+${fmt(lsCount.total * (1 / 3 + (2 / 3) * (1 - Math.pow(1 - k, 3))))}`;
        if (k >= 1) lsCount = null;
      }
    },
    get bandQueue() { return bandQ; },
    word(text, ms = 1200) { hud.stamp(text, ms); },
    /** Park v2: the zone's name, small at the top, as the rider enters it. Zone themes Z2: with the zone's sub-line
     *  under it and its icon (ZONE_ICONS) before it; `ms` is how long it shows. */
    zone(name, sub = '', icon = '', ms = 1500) {
      if (typeof sub === 'number') { ms = sub; sub = ''; }
      bandQ.push({ ms, wait: true, hide: () => zone.classList.remove('show'), run: () => {
        zoneText.textContent = name; zoneSub.textContent = sub || ''; zoneIcon.innerHTML = ZONE_ICONS[icon] || '';
        flash(zone, ms);
      } });
    },
    /** Lane themes L4: at a lane sign, its ways left to right ([theme, dir, name]), each in its theme's colour. */
    split(ways, ms = 2200) { bandQ.push({ ms, wait: true, hide: () => laneBan.classList.remove('show'), run: () => hud.splitNow(ways, ms) }); },
    splitNow(ways, ms) {
      laneBan.className = 'laneban split';
      laneBan.innerHTML = '';
      for (const [theme, dir, name] of ways) {
        const el = document.createElement('span');
        el.style.setProperty('--c', THEME_HEX[theme] || '#fff');
        const b = document.createElement('b'); b.textContent = `${dir < 0 ? ARROW[-1] + ' ' : ''}${name}${dir > 0 ? ' ' + ARROW[1] : dir === 0 ? ' ' + ARROW[0] : ''}`;
        const sm = document.createElement('small'); sm.textContent = theme;
        el.append(b, sm);
        laneBan.appendChild(el);
      }
      flash(laneBan, ms);
    },
    /** Lane themes L4: entering a lane, "FLOW LINE" and what it pays (layout/themes.js STAKE_WORDS). */
    lane(theme, stakes = '', ms = 1800) { bandQ.push({ ms, wait: true, hide: () => laneBan.classList.remove('show'), run: () => hud.laneNow(theme, stakes, ms) }); },
    laneNow(theme, stakes, ms) {
      laneBan.className = 'laneban lane';
      laneBan.innerHTML = '';
      const el = document.createElement('span');
      el.style.setProperty('--c', THEME_HEX[theme] || '#fff');
      const b = document.createElement('b'); b.textContent = `${theme} LINE`;
      const sm = document.createElement('small'); sm.textContent = stakes;
      el.append(b, sm);
      laneBan.appendChild(el);
      flash(laneBan, ms);
    },
    /** Park v2: the finish card at the arch: the run's time, top speed and score. */
    finish({ time, top, total: t, medal = null, bestLine = 0, bestLane = null, lane = null, tags = null, bestEntry = null, tricks: nTricks = 0, different = 0, peak = 1, tip = null, hits = null, arcs = null }, ms = 5000) {
      const m = Math.floor(time / 60), sec = (time - m * 60).toFixed(1).padStart(4, '0');
      finishText.textContent = `${m}:${sec}  ·  top ${Math.round(top)} km/h  ·  ${fmt(t)}`;
      // fun pass 1e/1f: the medal, the best line, the lane that scored most and the tags per lane
      medalEl.textContent = medal ? `${medal} MEDAL` : 'NO MEDAL';
      medalEl.className = `medal ${medal || ''}`;
      const parts = [];
      if (bestLine) parts.push(`best line ${fmt(bestLine)}${bestLane ? ` (${LANE_NAMES[bestLane]})` : ''}`);
      if (lane) parts.push(`most points: ${LANE_NAMES[lane]}`);
      moreEl.textContent = parts.join('  ·  ');
      if (tags) {
        const d = document.createElement('div');
        d.textContent = 'tags  ' + Object.entries(tags).map(([k, v]) => `${LANE_NAMES[k] || k} ${v[0]}/${v[1]}`).join('  ·  ');
        moreEl.appendChild(d);
      }
      // air plan S1: the best entry, the tricks, the multiplier's peak, and one tip from what the run did not use
      const add = (cls, text) => { const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = text; moreEl.appendChild(d); };
      if (bestEntry) add('', `BEST: ${bestEntry.name} ${fmt(bestEntry.pts)}`);
      if (nTricks) add('', `TRICKS ${nTricks} (${different} different)  ·  MULTIPLIER PEAK x${peak % 1 ? peak.toFixed(1) : peak}`);
      // collisions stage C6 (plan 2.4): the run's hits (smacks and knockbacks), a count only: no bonus, no penalty
      if (hits !== null) add('', `HITS ${hits}`);
      if (arcs) add('', arcs); // the target layer: ARCS n/N (ever done on this map) and FOUND n/N
      if (tip) add('tip', tip);
      flash(finish, ms);
    },
    hidePrompt() { prompt.classList.add('gone'); },
    /** The frame counter line in the pause menu (real frames per second, render scale, tier). */
    /** v2-circles2 A2: the SOUND / CUES / BUZZ labels; `buzz` false hides BUZZ (no haptics on this device). */
    setSettings(st, { buzz = true } = {}) {
      for (const b of setBtns) {
        const k = b.dataset.k, on = st[k] !== false;
        b.textContent = k === 'anim' ? `ANIM: ${on ? 'NEW' : 'OLD'}` : k === 'air' ? `AIR: ${on ? 'SHREDDERS' : 'OLD'}` : k === 'cam' ? `HIGH CAM: ${on ? 'ON' : 'OFF'}` : `${k.toUpperCase()}: ${on ? 'ON' : 'OFF'}`; b.classList.toggle('off', !on);
        if (k === 'buzz') b.style.display = buzz ? '' : 'none';
        if (k === 'cam') b.style.display = st.cam === null || st.cam === undefined ? 'none' : '';
      }
    },
    setPerf(text) { if (perf.textContent !== text) perf.textContent = text; },
    /** COPY PERF (perf plan stage 0): 'COPIED' on the button, or the line in a text box to copy by hand. */
    perfCopied(text, ok) {
      const b = $('.paused .copyperf'), t = $('.paused .perfcopy');
      b.textContent = ok ? 'COPIED' : 'COPY PERF';
      t.classList.toggle('show', !ok);
      if (!ok) { t.value = text; t.focus(); t.select(); }
    },
    /** A dot where a finger lands, drawn the same frame: every touch shows at once, whatever it turns into. */
    touch(x, y, at = performance.now()) {
      const el = touchEls[touchNext++ % touchEls.length];
      el.classList.remove('on');
      el.style.left = `${x}px`; el.style.top = `${y}px`;
      void el.offsetWidth; // restart the animation
      el.classList.add('on');
      hud.lastTouchAt = performance.now();
      hud.touchLatency = hud.lastTouchAt - at; // from the touch event to the ring (checks)
    },
    lastTouchAt: -1,
    touchLatency: -1,
    get promptVisible() { return !prompt.classList.contains('gone'); },
    showPause(on, spots) {
      paused.classList.toggle('show', on);
      if (on && spots) {
        spotsList.innerHTML = '';
        for (const s of spots) { const li = document.createElement('li'); li.textContent = s.label; if (s.done) li.className = 'done'; spotsList.appendChild(li); }
        $('.paused h3 small').textContent = `${spots.filter((s) => s.done).length} / ${spots.length}`;
      }
    },
  };
  return hud;
}
