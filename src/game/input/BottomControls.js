import { INPUT } from '../config.js';

// Handles the bottom portrait control region:
// - Drag anywhere in the bottom zone -> floating virtual thumbstick movement
// - Quick swipe/flick in the bottom zone -> instant directional dash!
// - Also supports optional keyboard WASD/Arrows + Space/Shift for easy desktop testing.
export class BottomControls {
  constructor({ controlZone, joystickEl, knobEl, hintEl, streakEl, onDash, onInteract }) {
    this.controlZone = controlZone;
    this.joystickEl = joystickEl;
    this.knobEl = knobEl;
    this.hintEl = hintEl;
    this.streakEl = streakEl;
    this.onDash = onDash;
    this.onInteract = onInteract;

    this.activePointerId = null;
    this.startX = 0;
    this.startY = 0;
    this.startTime = 0;
    this.dashFiredThisGesture = false;
    this.samples = [];

    this.moveX = 0;
    this.moveZ = 0;
    this.enabled = true;

    this.keys = new Set();
    this._bindEvents();
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.activePointerId = null;
      this.moveX = 0;
      this.moveZ = 0;
      this.keys.clear();
      this.joystickEl.classList.add('hidden');
    }
    this.controlZone.classList.toggle('disabled', !this.enabled);
  }

  _bindEvents() {
    this.controlZone.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    window.addEventListener('pointermove', (e) => this._onPointerMove(e));
    window.addEventListener('pointerup', (e) => this._onPointerUp(e));
    window.addEventListener('pointercancel', (e) => this._onPointerUp(e));

    window.addEventListener('keydown', (e) => this._onKeyDown(e));
    window.addEventListener('keyup', (e) => this._onKeyUp(e));
  }

  _onPointerDown(e) {
    if (!this.enabled || this.activePointerId !== null) return;
    e.preventDefault();
    this.onInteract?.();

    const rect = this.controlZone.getBoundingClientRect();
    this.activePointerId = e.pointerId;
    this.startX = e.clientX;
    this.startY = e.clientY;
    this.startTime = performance.now();
    this.dashFiredThisGesture = false;
    this.samples = [{ x: e.clientX, y: e.clientY, t: this.startTime }];

    if (this.hintEl) this.hintEl.classList.add('dimmed');

    // Position floating joystick centered at pointer touch point inside controlZone
    this.joystickEl.style.left = `${e.clientX - rect.left}px`;
    this.joystickEl.style.top = `${e.clientY - rect.top}px`;
    this.knobEl.style.transform = `translate(-50%, -50%)`;
    this.joystickEl.classList.remove('hidden');

    this.moveX = 0;
    this.moveZ = 0;
  }

  _onPointerMove(e) {
    if (e.pointerId !== this.activePointerId) return;

    const now = performance.now();
    const dx = e.clientX - this.startX;
    const dy = e.clientY - this.startY;
    const dist = Math.hypot(dx, dy);

    // Keep short rolling history for snappy mid-drag flick detection
    this.samples.push({ x: e.clientX, y: e.clientY, t: now });
    const cutoff = now - 160;
    while (this.samples.length > 2 && this.samples[0].t < cutoff) {
      this.samples.shift();
    }

    // Update virtual thumbstick knob
    const maxR = INPUT.joystickMaxRadius;
    const clampedDist = Math.min(maxR, dist);
    const nx = dist > 0.001 ? dx / dist : 0;
    const ny = dist > 0.001 ? dy / dist : 0;

    this.knobEl.style.transform = `translate(calc(-50% + ${nx * clampedDist}px), calc(-50% + ${ny * clampedDist}px))`;

    const normMag = clampedDist / maxR;
    if (normMag < INPUT.deadzone) {
      this.moveX = 0;
      this.moveZ = 0;
    } else {
      const scaled = (normMag - INPUT.deadzone) / (1 - INPUT.deadzone);
      this.moveX = nx * scaled;
      this.moveZ = ny * scaled;
    }

    // Instant quick-swipe dash detection during the initial fast flick
    const elapsed = now - this.startTime;
    if (!this.dashFiredThisGesture && elapsed <= INPUT.swipeInstantWindowMs && dist >= INPUT.swipeMinDistance) {
      const velocity = (dist / Math.max(16, elapsed)) * 1000;
      if (velocity >= INPUT.swipeMinVelocity) {
        this._triggerDash(dx, dy, e.clientX, e.clientY);
      }
    }
  }

  _onPointerUp(e) {
    if (e.pointerId !== this.activePointerId) return;

    const now = performance.now();
    const dx = e.clientX - this.startX;
    const dy = e.clientY - this.startY;
    const dist = Math.hypot(dx, dy);
    const elapsed = now - this.startTime;

    // Fallback: quick tap-swipe release within swipeMaxDurationMs
    if (!this.dashFiredThisGesture && elapsed <= INPUT.swipeMaxDurationMs && dist >= INPUT.swipeMinDistance) {
      this._triggerDash(dx, dy, e.clientX, e.clientY);
    } else if (!this.dashFiredThisGesture && this.samples.length >= 2) {
      // Also allow a quick flick near release while already dragging
      const ref = this.samples[0];
      const fdx = e.clientX - ref.x;
      const fdy = e.clientY - ref.y;
      const fdist = Math.hypot(fdx, fdy);
      const fdt = Math.max(16, now - ref.t);
      const fvel = (fdist / fdt) * 1000;
      if (fdist >= INPUT.swipeMinDistance * 1.1 && fvel >= INPUT.swipeMinVelocity * 1.35) {
        this._triggerDash(fdx, fdy, e.clientX, e.clientY);
      }
    }

    this.activePointerId = null;
    this.moveX = 0;
    this.moveZ = 0;
    this.joystickEl.classList.add('hidden');
  }

  _triggerDash(dx, dy, endX, endY) {
    const len = Math.hypot(dx, dy);
    if (len < 0.001) return;
    this.dashFiredThisGesture = true;
    const nx = dx / len;
    const ny = dy / len;

    this._showStreak(this.startX, this.startY, endX, endY);
    this.onDash?.(nx, ny);
  }

  _showStreak(sx, sy, ex, ey) {
    if (!this.streakEl) return;
    const rect = this.controlZone.getBoundingClientRect();
    const x1 = sx - rect.left;
    const y1 = sy - rect.top;
    const dx = ex - sx;
    const dy = ey - sy;
    const len = Math.min(130, Math.max(54, Math.hypot(dx, dy)));
    const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

    this.streakEl.classList.remove('hidden');
    this.streakEl.style.left = `${x1}px`;
    this.streakEl.style.top = `${y1}px`;
    this.streakEl.style.width = `${len}px`;
    this.streakEl.style.transform = `rotate(${angleDeg}deg)`;
    // Retrigger animation cleanly
    this.streakEl.style.animation = 'none';
    void this.streakEl.offsetWidth;
    this.streakEl.style.animation = '';

    window.clearTimeout(this._streakTimer);
    this._streakTimer = window.setTimeout(() => {
      this.streakEl.classList.add('hidden');
    }, 280);
  }

  _onKeyDown(e) {
    if (!this.enabled) return;
    const code = e.code;
    if (
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft'].includes(
        code
      )
    ) {
      this.onInteract?.();
      if (this.hintEl) this.hintEl.classList.add('dimmed');
    }

    this.keys.add(code);

    if ((code === 'Space' || code === 'ShiftLeft') && !e.repeat) {
      e.preventDefault();
      const vec = this.getMoveVector();
      if (vec.mag > 0.05) {
        this.onDash?.(vec.x / vec.mag, vec.z / vec.mag);
      } else {
        this.onDash?.(null, null); // dash along current facing
      }
    }
  }

  _onKeyUp(e) {
    this.keys.delete(e.code);
  }

  getMoveVector() {
    if (!this.enabled) return { x: 0, z: 0, mag: 0 };
    let x = this.moveX;
    let z = this.moveZ;

    // Optional keyboard fallback
    let kx = 0;
    let kz = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kz += 1;

    if (kx !== 0 || kz !== 0) {
      const kLen = Math.hypot(kx, kz);
      x = kx / kLen;
      z = kz / kLen;
    }

    const mag = Math.min(1, Math.hypot(x, z));
    return { x, z, mag };
  }
}
