/**
 * Unified Desktop (WASD + Mouse Drag + Space) & Android Touch
 * (Floating Left Thumbstick + Right Drag Look + Fly Button) Input Manager.
 */
export class InputManager {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.keys = new Set();
    this.moveX = 0;
    this.moveY = 0;
    this.lookX = 0;
    this.lookY = 0;
    this.flyHeld = false;
    this.flyJustPressed = false;

    this._pendingLookX = 0;
    this._pendingLookY = 0;
    this._mouseDragging = false;
    this._lastMouseX = 0;
    this._lastMouseY = 0;

    // Touch state
    this._stickTouchId = null;
    this._stickOriginX = 0;
    this._stickOriginY = 0;
    this._stickX = 0;
    this._stickY = 0;
    this._lookTouchId = null;
    this._lastLookX = 0;
    this._lastLookY = 0;

    this._bindKeyboard();
    this._bindMouse();
    this._bindTouch();
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && !this.keys.has('Space')) {
        this.flyJustPressed = true;
      }
      if (e.code === 'KeyN' && !e.repeat && this.callbacks.onToggleDayNight) {
        this.callbacks.onToggleDayNight();
      }
      if (e.code === 'KeyM' && !e.repeat && this.callbacks.onToggleAudio) {
        this.callbacks.onToggleAudio();
      }
      if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat && this.callbacks.onCycleSpeed) {
        this.callbacks.onCycleSpeed();
      }
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.flyHeld = false;
    });
  }

  _bindMouse() {
    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0 || e.button === 2) {
        this._mouseDragging = true;
        this._lastMouseX = e.clientX;
        this._lastMouseY = e.clientY;
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!this._mouseDragging) return;
      const dx = e.clientX - this._lastMouseX;
      const dy = e.clientY - this._lastMouseY;
      this._lastMouseX = e.clientX;
      this._lastMouseY = e.clientY;
      this._pendingLookX += dx * 0.0055;
      this._pendingLookY += dy * 0.0045;
    });

    window.addEventListener('mouseup', () => {
      this._mouseDragging = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _bindTouch() {
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (isTouchDevice) {
      document.body.classList.add('is-touch');
    }

    const stickZone = document.getElementById('touch-stick-zone');
    const stickBase = document.getElementById('touch-stick-base');
    const stickKnob = document.getElementById('touch-stick-knob');
    const lookZone = document.getElementById('touch-look-zone');
    const btnFly = document.getElementById('btn-fly');

    const maxR = 44;

    if (stickZone && stickBase && stickKnob) {
      stickZone.addEventListener('touchstart', (e) => {
        document.body.classList.add('is-touch');
        if (this._stickTouchId !== null) return;
        const t = e.changedTouches[0];
        this._stickTouchId = t.identifier;
        const rect = stickBase.getBoundingClientRect();
        this._stickOriginX = rect.left + rect.width * 0.5;
        this._stickOriginY = rect.top + rect.height * 0.5;
        stickBase.classList.add('active');
        this._updateStick(t.clientX, t.clientY, maxR, stickKnob);
        e.preventDefault();
      }, { passive: false });

      stickZone.addEventListener('touchmove', (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this._stickTouchId) {
            this._updateStick(t.clientX, t.clientY, maxR, stickKnob);
            e.preventDefault();
          }
        }
      }, { passive: false });

      const endStick = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this._stickTouchId) {
            this._stickTouchId = null;
            this._stickX = 0;
            this._stickY = 0;
            stickBase.classList.remove('active');
            stickKnob.style.transform = 'translate(0px, 0px)';
          }
        }
      };
      stickZone.addEventListener('touchend', endStick);
      stickZone.addEventListener('touchcancel', endStick);
    }

    if (lookZone) {
      lookZone.addEventListener('touchstart', (e) => {
        if (this._lookTouchId !== null) return;
        const t = e.changedTouches[0];
        this._lookTouchId = t.identifier;
        this._lastLookX = t.clientX;
        this._lastLookY = t.clientY;
        e.preventDefault();
      }, { passive: false });

      lookZone.addEventListener('touchmove', (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this._lookTouchId) {
            const dx = t.clientX - this._lastLookX;
            const dy = t.clientY - this._lastLookY;
            this._lastLookX = t.clientX;
            this._lastLookY = t.clientY;
            this._pendingLookX += dx * 0.0068;
            this._pendingLookY += dy * 0.0052;
            e.preventDefault();
          }
        }
      }, { passive: false });

      const endLook = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this._lookTouchId) {
            this._lookTouchId = null;
          }
        }
      };
      lookZone.addEventListener('touchend', endLook);
      lookZone.addEventListener('touchcancel', endLook);
    }

    if (btnFly) {
      const pressFly = (e) => {
        e.preventDefault();
        if (!this._btnFlyHeld) {
          this.flyJustPressed = true;
        }
        this._btnFlyHeld = true;
      };
      const releaseFly = () => {
        this._btnFlyHeld = false;
      };
      btnFly.addEventListener('touchstart', pressFly, { passive: false });
      btnFly.addEventListener('touchend', releaseFly);
      btnFly.addEventListener('touchcancel', releaseFly);
      btnFly.addEventListener('mousedown', pressFly);
      window.addEventListener('mouseup', releaseFly);
    }
  }

  _updateStick(clientX, clientY, maxR, knob) {
    let dx = clientX - this._stickOriginX;
    let dy = clientY - this._stickOriginY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    this._stickX = dx / maxR;
    this._stickY = -dy / maxR; // Up on stick = positive forward
    knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  }

  sample() {
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;

    const kLen = Math.hypot(kx, ky);
    if (kLen > 1) {
      kx /= kLen;
      ky /= kLen;
    }

    this.moveX = Math.abs(this._stickX) > 0.05 ? this._stickX : kx;
    this.moveY = Math.abs(this._stickY) > 0.05 ? this._stickY : ky;

    this.lookX = this._pendingLookX;
    this.lookY = this._pendingLookY;
    this._pendingLookX = 0;
    this._pendingLookY = 0;

    this.flyHeld = this.keys.has('Space') || Boolean(this._btnFlyHeld);
    const justPressed = this.flyJustPressed;
    this.flyJustPressed = false;

    return {
      moveX: this.moveX,
      moveY: this.moveY,
      lookX: this.lookX,
      lookY: this.lookY,
      flyHeld: this.flyHeld,
      flyJustPressed: justPressed
    };
  }
}
