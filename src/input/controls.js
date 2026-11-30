// APEX DROP — Unified Keyboard + Floating-Thumb Mobile Touch + Mouse Controls

export class InputController {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();

    // One-shot frame latches (cleared after each simulation step)
    this.latched = {
      jumpPressed: false,
      grabPressed: false,
      stompPressed: false,
      apexPressed: false,
      smartSwap: false,
      cycleVehicle: false,
      swapVehicle: null,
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
    // Input debug counters (?inputdebug=1)
    this.dbg = { downs: 0, ignored: 0, lastIgnored: '', lastIgnoredAt: 0, reanchors: 0, lastReanchorAt: 0, lastReanchorHeld: false };

    this.secondPointerId = null;
    this.secondTouchBoost = false;
    this.secondStartX = 0;
    this.secondStartY = 0;
    this.secondStartTime = 0;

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
        this.swipeConsumed = false;
        return;
      }

      // 2nd finger anywhere on screen -> automatic Nitro Boost (+ air Grab), quick tap = Jump!
      if (this.secondPointerId === null && e.pointerId !== this.pointerId) {
        this.secondPointerId = e.pointerId;
        this.secondTouchBoost = true;
        this.secondStartX = e.clientX;
        this.secondStartY = e.clientY;
        this.secondStartTime = performance.now();
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.pointerActive || e.pointerId !== this.pointerId) return;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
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
      // - Quick swipe UP (dy < -44) fires Ollie/Jump; quick swipe DOWN (dy > 50) fires Stomp!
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

      if (!this.swipeConsumed && dy < -36) {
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
        if (dur < 220 && dist < 24) {
          this.latched.jumpPressed = true;
          this.latched.grabPressed = true;
        }
        this.secondPointerId = null;
        this.secondTouchBoost = false;
        return;
      }

      if (!this.pointerActive || e.pointerId !== this.pointerId) return;
      const totalDx = Math.abs(e.clientX - this.startX);
      const totalDy = Math.abs(e.clientY - this.startY);
      // Crisp tap anywhere on slope/air -> Ollie / Grab / Grind Switch-Up!
      if (totalDx < 16 && totalDy < 16) {
        this.latched.jumpPressed = true;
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
  }

  /**
   * Air tricks v2: re-centre the floating stick on the thumb at takeoff, so a carve or swipe held through the lip
   * reads as neutral and a trick needs a fresh push. Keys are unaffected (the sim requires a pass through neutral).
   */
  reanchorStick() {
    this.dbg.reanchors++;
    this.dbg.lastReanchorAt = performance.now();
    this.dbg.lastReanchorHeld = this.pointerActive;
    if (!this.pointerActive) return;
    this.reanchorUntil = performance.now() + 80;
    this.anchorX = this.lastX;
    this.anchorY = this.lastY;
    this.touchSteer = 0;
    this.touchPitch = 0;
    this.swipeConsumed = true;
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
    const grab =
      this.keys.has('KeyJ') ||
      this.keys.has('KeyX') ||
      this.keys.has('KeyK') ||
      this.touchGrab ||
      this.secondTouchBoost;
    const boost =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.touchBoost ||
      this.secondTouchBoost;

    const snapshot = {
      steer,
      pitch,
      jumpHeld,
      grab,
      boost,
      jumpPressed: this.latched.jumpPressed,
      grabPressed: this.latched.grabPressed,
      stompPressed: this.latched.stompPressed,
      apexPressed: this.latched.apexPressed,
      smartSwap: this.latched.smartSwap,
      cycleVehicle: this.latched.cycleVehicle,
      swapVehicle: this.latched.swapVehicle,
    };

    // Reset one-shot latches
    this.latched.jumpPressed = false;
    this.latched.grabPressed = false;
    this.latched.stompPressed = false;
    this.latched.apexPressed = false;
    this.latched.smartSwap = false;
    this.latched.cycleVehicle = false;
    this.latched.swapVehicle = null;

    return snapshot;
  }
}
