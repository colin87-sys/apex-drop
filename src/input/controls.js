// APEX DROP — Unified Keyboard + Floating-Thumb Mobile Touch + Mouse Controls

// Air tricks v2 jump flick: at least this far up inside this window, and this many times steeper than sideways
const FLICK_UP = 34;
const FLICK_MS = 150;
const FLICK_STEEP = 1.2;

export class InputController {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();

    // One-shot frame latches (cleared after each simulation step)
    // 1 = original handling, 2 = per-vehicle handling v2 (set by main.js from ?handling=)
    this.handling = 1;

    this.latched = {
      jumpPressed: false,
      tapPressed: false,
      deployPressed: false, // flight: open the wingsuit (taps, the jump button, Space; never a drag)
      downFlick: false,
      grabPressed: false,
      stompPressed: false,
      apexPressed: false,
      smartSwap: false,
      cycleVehicle: false,
      emote: false,
      swapVehicle: null,
      prewind: false,
      recentred: false,
    };

    // Touch / virtual button overrides
    this.touchSteer = 0;
    this.touchPitch = 0;
    this.touchBoost = false;
    this.touchGrab = false;
    this.touchJumpHeld = false;
    this.touchManual = false;

    // Multi-touch state: Finger 1 = floating direction/pitch stick, Finger 2 = auto-Boost/Nitro (+ quick-tap Jump)
    this.pointerActive = false;
    this.pointerId = null;
    this.anchorX = 0;
    this.anchorY = 0;
    this.startX = 0;
    this.startY = 0;
    this.swipeConsumed = false;
    this.lastX = 0;
    this.lastY = 0;
    this.reanchorUntil = 0;
    this.moveHist = []; // recent finger positions [t, x, y] for the takeoff flick check
    // Input debug counters (?inputdebug=1)
    this.dbg = { downs: 0, ignored: 0, lastIgnored: '', lastIgnoredAt: 0, reanchors: 0, lastReanchorAt: 0, lastReanchorHeld: false, lastTakeoff: '' };
    this._yHist = []; // recent {y, t} samples for down-flick detection
    this._lastDownFlickT = -1e9;

    this.secondPointerId = null;
    this.secondTouchBoost = false;
    this.secondStartX = 0;
    this.secondStartY = 0;
    this.secondStartTime = 0;
    this.secondX = 0;
    this.secondY = 0;
    this._moveT = 0;
    this._secondMoveT = 0;
    // Whichever finger moves is the stick, and a boost finger held through the takeoff isn't read as a grab in
    // the air
    this.secondCarried = false;
    // jib=2 on a rail (main sets it each frame): a touch pops the moment the finger lands, not when it lifts, so a
    // pop timed to the gold zone isn't late by the length of the tap. The finger's release then fires nothing.
    this.railTapOnDown = false;
    this._downTapId = null;

    this.onPauseToggle = null;
    this.onMuteToggle = null;
    this.onStartOrRestart = null;
    this.isGameplayActive = () => true;

    this._bindKeyboard();
    this._bindTouch();
  }

  _clearAllInputs() {
    this.keys.clear();
    this.touchSteer = 0;
    this.touchPitch = 0;
    this.touchBoost = false;
    this.touchGrab = false;
    this.touchJumpHeld = false;
    this.touchManual = false;
    this.pointerActive = false;
    this.pointerId = null;
    this.swipeConsumed = false;
    this.secondPointerId = null;
    this.secondTouchBoost = false;
  }

  _bindKeyboard() {
    window.addEventListener(
      'keydown',
      (e) => {
        const code = e.code;
        if (
          code === 'Space' ||
          code === 'ArrowUp' ||
          code === 'ArrowDown' ||
          code === 'ArrowLeft' ||
          code === 'ArrowRight' ||
          code === 'Tab'
        ) {
          e.preventDefault();
        }

        // Always register held state even on repeat (e.g. key held across focus transitions)
        this.keys.add(code);
        if (e.repeat) return;

        if (code === 'Escape' || code === 'KeyP') {
          if (this.onPauseToggle) this.onPauseToggle();
          return;
        }
        if (code === 'KeyM') {
          if (this.onMuteToggle) this.onMuteToggle();
          return;
        }
        if (
          code === 'Enter' ||
          code === 'Space' ||
          code === 'KeyA' ||
          code === 'KeyD' ||
          code === 'KeyW' ||
          code === 'ArrowLeft' ||
          code === 'ArrowRight' ||
          code === 'ArrowUp'
        ) {
          if (this.onStartOrRestart && this.onStartOrRestart()) {
            return;
          }
        }

        if (code === 'Space') {
          this.latched.jumpPressed = true;
          this.latched.deployPressed = true;
          this.latched.grabPressed = true;
        }
        if (code === 'KeyJ' || code === 'KeyX' || code === 'KeyK') {
          this.latched.grabPressed = true;
        }
        if (code === 'KeyS' || code === 'ArrowDown') {
          // One-shot stomp tap in air; holding S/ArrowDown outputs pitch = -1 for Manual/Butter/Wheelie!
          this.latched.stompPressed = true;
        }
        if (code === 'KeyF' || code === 'KeyC') {
          this.latched.apexPressed = true;
        }
        if (code === 'KeyQ') {
          this.latched.smartSwap = true;
        }
        if (code === 'KeyE' || code === 'Tab') {
          this.latched.cycleVehicle = true;
        }
        if (code === 'KeyT') this.latched.emote = true; // character taunt (?anim=2)
        if (code === 'Digit1') this.latched.swapVehicle = 'board';
        if (code === 'Digit2') this.latched.swapVehicle = 'ski';
        if (code === 'Digit3') this.latched.swapVehicle = 'bike';
        if (code === 'Digit4') this.latched.swapVehicle = 'wing';
      },
      { passive: false }
    );

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this._clearAllInputs();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this._clearAllInputs();
    });
  }

  _bindTouch() {
    // Listen on window so steering never drops if finger drifts over HUD labels,
    // while ignoring interactive buttons, slide-to-swap dock, and tappable radar lanes!
    window.addEventListener('pointerdown', (e) => {
      if (!this.isGameplayActive()) return;
      const uiHit =
        e.target && e.target.closest && e.target.closest('button, .apx-overlay, .apx-vehicle-dock, .apx-radar-lane');
      if (uiHit) {
        this.dbg.ignored++;
        this.dbg.lastIgnored = uiHit.className ? String(uiHit.className).split(' ')[0] : uiHit.tagName.toLowerCase();
        this.dbg.lastIgnoredAt = performance.now();
        return;
      }
      this.dbg.downs++;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      // 1st finger anywhere on screen -> floating direction & pitch stick
      if (!this.pointerActive) {
        this.pointerActive = true;
        this.pointerId = e.pointerId;
        this.anchorX = e.clientX;
        this.anchorY = e.clientY;
        this.startX = e.clientX;
        this.startY = e.clientY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this._yHist.length = 0;
        this._yHist.push({ y: e.clientY, t: performance.now() });
        this.swipeConsumed = false;
        this._downT = performance.now();
        this._capture(e);
        this.moveHist.length = 0;
        this.moveHist.push([performance.now(), e.clientX, e.clientY]);
        this._railDownTap(e.pointerId);
        return;
      }

      // 2nd finger anywhere on screen -> automatic Nitro Boost (+ air Grab), quick tap = Jump!
      if (this.secondPointerId === null && e.pointerId !== this.pointerId) {
        this.secondPointerId = e.pointerId;
        this.secondTouchBoost = true;
        this.secondStartX = e.clientX;
        this.secondStartY = e.clientY;
        this.secondStartTime = performance.now();
        this.secondX = e.clientX;
        this.secondY = e.clientY;
        this._capture(e);
        this.secondCarried = false;
        this._railDownTap(e.pointerId);
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (this.secondPointerId !== null && e.pointerId === this.secondPointerId) {
        this.secondX = e.clientX;
        this.secondY = e.clientY;
        this._secondMoveT = performance.now();
      }
      // v2: the boost finger starts moving (it went down first, or the steering thumb lifted): it becomes the stick
      // and the other finger keeps boosting. Otherwise a swipe with the "wrong" thumb did nothing.
      if (e.pointerId === this.secondPointerId && e.pointerId !== this.pointerId) {
        if (Math.hypot(e.clientX - this.secondStartX, e.clientY - this.secondStartY) < 14) return;
        // ...but never while the steering thumb is pushed: it is holding a trick (or a carve), and a resting boost
        // finger that shifts a little must not take the stick away mid-spin
        if (this.pointerActive && Math.max(Math.abs(this.touchSteer), Math.abs(this.touchPitch)) >= 0.2) return;
        const oldId = this.pointerActive ? this.pointerId : null;
        const now = performance.now();
        this.pointerActive = true;
        this.pointerId = e.pointerId;
        this.anchorX = this.startX = this.secondStartX;
        this.anchorY = this.startY = this.secondStartY;
        this.moveHist.length = 0;
        this.moveHist.push([now - 1, this.secondStartX, this.secondStartY]);
        this.swipeConsumed = false;
        this.reanchorUntil = 0;
        this.dbg.swaps = (this.dbg.swaps || 0) + 1;
        if (oldId !== null) {
          this.secondPointerId = oldId;
          this.secondTouchBoost = true;
          this.secondStartX = this.lastX;
          this.secondStartY = this.lastY;
          this.secondStartTime = now - 1000; // its release is not a quick tap
          this.secondCarried = true;
          this.secondX = this.lastX;
          this.secondY = this.lastY;
          this._secondMoveT = this._moveT;
        } else {
          this.secondPointerId = null;
          this.secondTouchBoost = false;
        }
      }
      if (!this.pointerActive || e.pointerId !== this.pointerId) return;
      this._moveT = performance.now();
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      const tNow = performance.now();
      this.moveHist.push([tNow, e.clientX, e.clientY]);
      while (this.moveHist.length > 2 && tNow - this.moveHist[1][0] > 320) this.moveHist.shift();
      // Air tricks v2: for a moment after takeoff the anchor follows the thumb, so the tail of the jump swipe
      // (or of a carve into the lip) can't commit a flip or spin by accident
      if (performance.now() < this.reanchorUntil) {
        this.anchorX = e.clientX;
        this.anchorY = e.clientY;
        this.touchSteer = 0;
        this.touchPitch = 0;
        return;
      }
      const dx = e.clientX - this.anchorX;
      const dy = e.clientY - this.anchorY;

      // v2: quick downward flick (>= 30px within 120ms) -> MTB timed pump intent
      if (this.handling === 2) {
        const now = performance.now();
        this._yHist.push({ y: e.clientY, t: now });
        while (this._yHist.length > 0 && now - this._yHist[0].t > 120) this._yHist.shift();
        if (this._yHist.length > 0 && e.clientY - this._yHist[0].y >= 30 && now - this._lastDownFlickT > 250) {
          this.latched.downFlick = true;
          this._lastDownFlickT = now;
          this._yHist.length = 0;
        }
      }

      // Floating-anchor responsive steering (deadzone 5px, full carve at 54px, anchor follows far drags!)
      // Always stays 100% independent of vertical drag so players can carve freely while in Manual/Butter!
      const maxSpan = 54;
      if (Math.abs(dx) > maxSpan) {
        this.anchorX = e.clientX - Math.sign(dx) * maxSpan;
      }
      if (Math.abs(dx) < 5) {
        this.touchSteer = 0;
      } else {
        const raw = Math.max(-1, Math.min(1, dx / maxSpan));
        // Subtle tactile curve for crisp micro-carves + snappy full lock
        this.touchSteer = Math.sign(raw) * Math.pow(Math.abs(raw), 0.92);
      }

      // Vertical drag (completely independent of horizontal steering so carving never locks out!):
      // - Dragging UP (dy < -10) smoothly ramps touchPitch toward +1 (Wingsuit flare / frontflip)
      // - Dragging DOWN (dy > 10) smoothly ramps touchPitch toward -1 (Wingsuit dive / Manual/Butter/Wheelie)
      // - Swipe UP (dy < -36) fires Ollie/Jump (air v2: only a quick up flick, see _upFlick); swipe DOWN (dy > 50) fires Stomp!
      // - anchorY is NEVER hard-reset on swipe so holding thumb up or down sustains full +1 / -1 pitch!
      const pitchDeadzone = 10;
      const pitchFullSpan = 46;
      if (dy > pitchDeadzone) {
        this.touchPitch = -Math.min(1, (dy - pitchDeadzone) / (pitchFullSpan - pitchDeadzone));
        if (dy > 90) {
          this.anchorY = e.clientY - 90;
        }
      } else if (dy < -pitchDeadzone) {
        this.touchPitch = Math.min(1, (-dy - pitchDeadzone) / (pitchFullSpan - pitchDeadzone));
        if (dy < -90) {
          this.anchorY = e.clientY + 90;
        }
      } else {
        this.touchPitch = 0;
        // Returning near neutral re-arms swipes within the same touch gesture
        this.swipeConsumed = false;
      }

      if (!this.swipeConsumed && dy < -36 && this._upFlick(tNow)) {
        this.latched.jumpPressed = true;
        this.swipeConsumed = true;
      } else if (!this.swipeConsumed && dy > 50) {
        this.latched.stompPressed = true;
        this.swipeConsumed = true;
      }
    });

    const endPtr = (e) => {
      // Handle 2nd finger (auto-Nitro / quick-tap Jump) release
      if (this.secondPointerId !== null && e.pointerId === this.secondPointerId) {
        const dur = performance.now() - this.secondStartTime;
        const dist = Math.hypot(e.clientX - this.secondStartX, e.clientY - this.secondStartY);
        if (this._downTapId === e.pointerId || this.railTapOnDown) {
          this._downTapId = null; // on a rail the finger landing is the tap: a release never is
        } else if (dur < 220 && dist < 24) {
          // A quick 2nd-finger tap: pop on the ground / switch-up on a rail (the sim decides)
          this.latched.tapPressed = true;
          this.latched.deployPressed = true;
          this.latched.grabPressed = true;
        }
        this.secondPointerId = null;
        this.secondTouchBoost = false;
        this.secondCarried = false;
        return;
      }

      if (!this.pointerActive || e.pointerId !== this.pointerId) return;
      const totalDx = Math.abs(e.clientX - this.startX);
      const totalDy = Math.abs(e.clientY - this.startY);
      // Crisp tap anywhere on slope/air -> Ollie / Grab / Grind Switch-Up! (the sim decides by mode)
      if (this._downTapId === e.pointerId || this.railTapOnDown) {
        this._downTapId = null; // on a rail the finger landing is the tap: a release never is
      } else if (totalDx < 16 && totalDy < 16) {
        this.latched.tapPressed = true;
        this.latched.deployPressed = true;
        this.latched.grabPressed = true;
      }
      this.pointerActive = false;
      this.pointerId = null;
      this.touchSteer = 0;
      this.touchPitch = 0;
      this.swipeConsumed = false;
    };
    window.addEventListener('pointerup', endPtr);
    window.addEventListener('pointercancel', endPtr);
    window.addEventListener('lostpointercapture', (e) => {
      // capture is only lost without a pointerup when the browser drops the finger: treat it as a release
      if (e.pointerId === this.pointerId || e.pointerId === this.secondPointerId) this._dropPointer(e.pointerId);
    });

    // Safety net: the touch list is the truth about which fingers are on the glass. If a pointerup never
    // arrived (an iOS system gesture, a webview sheet swipe, a finger lifted off a node the HUD replaced),
    // the stick would stay pinned to its last steer and every new finger would count as the 2nd (Nitro).
    // On every touch start/end, drop tracked fingers that no touch is near; a finger that has just
    // landed takes over steering if the steering finger turned out to be stale.
    const staleIds = (touches) => {
      const near = (x, y) => {
        for (let i = 0; i < touches.length; i++) {
          if (Math.hypot(touches[i].clientX - x, touches[i].clientY - y) < 80) return true;
        }
        return false;
      };
      return {
        first: this.pointerActive && !near(this.lastX, this.lastY) ? this.pointerId : null,
        second: this.secondPointerId !== null && !near(this.secondX, this.secondY) ? this.secondPointerId : null,
      };
    };
    // A new finger: pointerdown has already filed it, so act now.
    window.addEventListener(
      'touchstart',
      (e) => {
        if (!e.touches) return;
        const st = staleIds(e.touches);
        if (st.first !== null) {
          this._dropPointer(st.first);
          // the finger that just went down was taken as the 2nd (Nitro): it is really the new stick
          if (st.second === null && this.secondPointerId !== null && performance.now() - this.secondStartTime < 250) {
            this._promoteSecond();
          }
        }
        if (st.second !== null) this._dropPointer(st.second);
      },
      { capture: true, passive: true }
    );
    // A finger left: its own pointerup normally lands first, so only clear what is still unanswered a
    // moment later and has not moved since (a moving finger is alive whatever the snapshot said).
    const onTouchEnd = (e) => {
      if (!e.touches) return;
      const st = staleIds(e.touches);
      if (st.first === null && st.second === null) return;
      const t = performance.now();
      setTimeout(() => {
        if (st.first !== null && st.first === this.pointerId && this._moveT < t) this._dropPointer(st.first);
        if (st.second !== null && st.second === this.secondPointerId && this._secondMoveT < t) this._dropPointer(st.second);
      }, 80);
    };
    window.addEventListener('touchend', onTouchEnd, { capture: true, passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { capture: true, passive: true });
  }

  /**
   * Air tricks v2: a jump needs a deliberate upward flick, not a thumb drifting up while it steers. The thumb must
   * have travelled up at least FLICK_UP px within the last FLICK_MS, mostly straight up (a diagonal or sideways drag
   * stays a steer, and in the air a spin or corkscrew).
   */
  _upFlick(now) {
    // from where the thumb was FLICK_MS ago (or where it touched down, if that was more recent)
    let from = this.moveHist[0] || null;
    for (const p of this.moveHist) {
      if (now - p[0] >= FLICK_MS) from = p;
      else break;
    }
    if (!from) return false;
    const dx = this.lastX - from[1];
    const dy = this.lastY - from[2];
    return -dy >= FLICK_UP && -dy >= Math.abs(dx) * FLICK_STEEP;
  }

  /** On a jib=2 rail a finger landing is the tap (see railTapOnDown). */
  _railDownTap(id) {
    if (!this.railTapOnDown) return;
    this.latched.tapPressed = true;
    this._downTapId = id;
    this.dbg.lastRailDownTap = performance.now();
  }

  /** Keep a gameplay finger's up/cancel coming to window even if the node it landed on leaves the page. */
  _capture(e) {
    if (e.pointerType !== 'touch') return;
    const root = document.documentElement;
    try {
      if (root.setPointerCapture) root.setPointerCapture(e.pointerId);
    } catch {}
  }

  /** Forget a finger without firing its tap (it was lost, not lifted). */
  _dropPointer(id) {
    if (id === null || id === undefined) return;
    if (this.secondPointerId !== null && id === this.secondPointerId) {
      this.secondPointerId = null;
      this.secondTouchBoost = false;
      this.secondCarried = false;
    }
    if (this.pointerActive && id === this.pointerId) {
      this.pointerActive = false;
      this.pointerId = null;
      this.touchSteer = 0;
      this.touchPitch = 0;
      this.swipeConsumed = false;
    }
  }

  /** The 2nd finger becomes the steering stick, anchored where it is now. */
  _promoteSecond() {
    this.pointerActive = true;
    this.pointerId = this.secondPointerId;
    this.anchorX = this.startX = this.lastX = this.secondX;
    this.anchorY = this.startY = this.lastY = this.secondY;
    this._yHist.length = 0;
    if (this.moveHist) {
      this.moveHist.length = 0;
      this.moveHist.push([performance.now(), this.secondX, this.secondY]);
    }
    this.reanchorUntil = 0;
    this.swipeConsumed = false;
    this.touchSteer = 0;
    this.touchPitch = 0;
    this._downT = this.secondStartTime;
    this.secondCarried = false;
    this.secondPointerId = null;
    this.secondTouchBoost = false;
  }

  /**
   * Air tricks v2, called at takeoff (and on a mid-air vehicle swap with takeoff=false). Three cases:
   * - A sideways flick in the last moment before the lip (22 px+ inside 250 ms): that is the trick, so the stick
   *   keeps reading it and the sim is told it was a fresh push (prewind). Thumbs start the swipe as they hit the lip.
   * - An upward flick (the jump swipe): re-centre, and keep following the thumb while that swipe finishes, so its
   *   tail can't commit a backflip by accident.
   * - A thumb at rest or carving slowly: re-centre once, so a held carve reads as neutral and the next push counts in full.
   */
  reanchorStick(takeoff = true, kicker = false) {
    const now = performance.now();
    this._yHist.length = 0;
    this.dbg.reanchors++;
    this.dbg.lastReanchorAt = now;
    this.dbg.lastReanchorHeld = this.pointerActive;
    this.reanchorUntil = 0;
    // a boost finger already down at takeoff keeps boosting but isn't a grab (press a new finger to grab)
    if (takeoff && this.secondPointerId !== null) this.secondCarried = true;
    if (!this.pointerActive) {
      this.dbg.lastTakeoff = 'no thumb down';
      return;
    }
    // Net thumb travel over the last 250 ms (from where the thumb was 250 ms ago)
    let from = this.moveHist[0] || null;
    for (const p of this.moveHist) {
      if (now - p[0] >= 250) from = p;
      else break;
    }
    const dx = from ? this.lastX - from[1] : 0;
    const dy = from ? this.lastY - from[2] : 0;
    const flick = Math.hypot(dx, dy) >= 22;
    if (takeoff && flick && Math.abs(dx) >= Math.abs(dy) * 1.2) {
      // Keep the anchor so the stick reads the flick; push it out to a full commit if the anchor had drifted
      const sx = this.lastX - this.anchorX;
      if (Math.sign(sx) !== Math.sign(dx) || Math.abs(sx) < 30) this.anchorX = this.lastX - Math.sign(dx) * 30;
      this.touchSteer = Math.sign(dx) * Math.min(1, Math.abs(this.lastX - this.anchorX) / 54);
      this.touchPitch = 0;
      this.anchorY = this.lastY;
      this.swipeConsumed = true;
      this.latched.prewind = true;
      this.dbg.lastTakeoff = `flick ${Math.round(dx)}px kept as the trick`;
      return;
    }
    // Off a kicker or boss lip (owner 2026-12-03): a drag up through the lip is the pop AND the backflip, so the
    // stick keeps reading it (held up, it counts more flips). An ollie's swipe up off flat snow stays a plain jump.
    if (takeoff && kicker && flick && dy < 0 && -dy >= Math.abs(dx) * 1.2) {
      const sy = this.lastY - this.anchorY;
      if (sy > -30) this.anchorY = this.lastY + 30;
      this.touchPitch = Math.min(1, Math.max(0, (this.anchorY - this.lastY - 10) / 36));
      this.touchSteer = 0;
      this.anchorX = this.lastX;
      this.swipeConsumed = true;
      this.latched.prewind = true;
      this.dbg.lastTakeoff = `up drag ${Math.round(-dy)}px kept as the backflip`;
      return;
    }
    this.anchorX = this.lastX;
    this.anchorY = this.lastY;
    this.touchSteer = 0;
    this.touchPitch = 0;
    this.swipeConsumed = true;
    // The stick is at centre now, so tell the sim: a swipe still moving through the lip can then count from here
    // (the sim otherwise waits to see the thumb at centre, and a thumb that never stops is never seen there)
    this.latched.recentred = takeoff;
    if (flick && dy < 0) {
      this.reanchorUntil = now + 90;
      this.dbg.lastTakeoff = 'jump swipe, re-centred';
    } else {
      this.dbg.lastTakeoff = flick ? 'flick re-centred' : 'thumb re-centred';
    }
  }

  /** 2nd finger counts as held (Nitro on ground / grab in air). v2 waits 160ms so quick taps never flash Nitro. */
  _secondHeld() {
    if (this.secondPointerId === null || !this.secondTouchBoost) return false;
    if (this.handling !== 2) return true;
    return performance.now() - this.secondStartTime >= 160;
  }

  triggerSwap(vehicleId) {
    this.latched.swapVehicle = vehicleId;
  }

  triggerSmartSwap() {
    this.latched.smartSwap = true;
  }

  triggerCycleVehicle() {
    this.latched.cycleVehicle = true;
  }

  triggerApex() {
    this.latched.apexPressed = true;
  }

  setTouchJump(down) {
    if (down && !this.touchJumpHeld) {
      this.latched.jumpPressed = true;
      this.latched.deployPressed = true;
      this.latched.grabPressed = true;
    }
    this.touchJumpHeld = !!down;
    this.touchGrab = !!down;
  }

  setTouchBoost(down) {
    this.touchBoost = !!down;
  }

  setTouchManual(down) {
    if (down && !this.touchManual) {
      this.latched.stompPressed = true;
    }
    this.touchManual = !!down;
  }

  setTouchFlip(dir) {
    this.touchPitch = dir;
    if (dir < 0) this.latched.stompPressed = true;
  }

  sample() {
    let steer = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer += 1;
    if (steer === 0 && Math.abs(this.touchSteer) > 0.04) steer = this.touchSteer;

    let pitch = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) pitch += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) pitch -= 1;
    if (pitch === 0) {
      if (this.touchManual) pitch = -1;
      else if (Math.abs(this.touchPitch) > 0.05) pitch = this.touchPitch;
    }

    const jumpHeld = this.keys.has('Space') || this.touchJumpHeld;
    // a deliberate grab (keys / grab button), as opposed to the second-finger boost that also grabs in the air
    const grabExplicit = this.keys.has('KeyJ') || this.keys.has('KeyX') || this.keys.has('KeyK') || this.touchGrab;
    const grab = grabExplicit || (this._secondHeld() && !this.secondCarried);
    const boost =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.touchBoost ||
      this._secondHeld();

    const snapshot = {
      steer,
      pitch,
      jumpHeld,
      grab,
      grabExplicit,
      boost,
      jumpPressed: this.latched.jumpPressed,
      tapPressed: this.latched.tapPressed,
      deployPressed: this.latched.deployPressed,
      downFlick: this.latched.downFlick,
      grabPressed: this.latched.grabPressed,
      stompPressed: this.latched.stompPressed,
      apexPressed: this.latched.apexPressed,
      smartSwap: this.latched.smartSwap,
      cycleVehicle: this.latched.cycleVehicle,
      emote: this.latched.emote,
      swapVehicle: this.latched.swapVehicle,
      prewind: this.latched.prewind,
      recentred: this.latched.recentred,
      stickHeld: this.pointerActive, // the steering thumb is on the glass (air v2: keeps a trick counting)
    };

    // Reset one-shot latches
    this.latched.jumpPressed = false;
    this.latched.tapPressed = false;
    this.latched.deployPressed = false;
    this.latched.downFlick = false;
    this.latched.grabPressed = false;
    this.latched.stompPressed = false;
    this.latched.apexPressed = false;
    this.latched.smartSwap = false;
    this.latched.cycleVehicle = false;
    this.latched.emote = false;
    this.latched.swapVehicle = null;
    this.latched.prewind = false;
    this.latched.recentred = false;

    return snapshot;
  }
}
