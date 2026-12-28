import * as THREE from 'three';
import { DIALOGUES } from '../data/dialogues.js';

const BUBBLE_EDGE_MARGIN = 12;
const BUBBLE_TOP_MARGIN = 76;
const BUBBLE_TAIL_GAP = 12;
const TAIL_EDGE_PAD = 18;

export class DialogueController {
  constructor({ frame, dialogueBox, dialogueText, audio, controls, camera = null }) {
    this.frame = frame;
    this.dialogueBox = dialogueBox;
    this.dialogueText = dialogueText;
    this.audio = audio;
    this.controls = controls;
    this.camera = camera;

    this._speakers = new Map();
    this._activeSpeakers = null;
    this._activeLine = null;
    this._worldVec = new THREE.Vector3();
    this._projVec = new THREE.Vector3();

    this._timer = null;
    this._onTap = null;
    this._bound = false;
  }

  get isActive() {
    return Boolean(this._onTap);
  }

  setCamera(camera) {
    this.camera = camera;
  }

  /**
   * Register a 3D speaker anchor for overhead chat bubbles.
   * `provider` can be:
   * - `{ object3D, offsetY?, label? }`
   * - `{ x, y, z, offsetY?, label? }`
   * - a function `() => ({ object3D, offsetY?, label? } | { x, y, z, offsetY?, label? } | null)`
   */
  registerSpeaker(id, provider) {
    if (!id || !provider) return;
    this._speakers.set(id, provider);
  }

  unregisterSpeaker(id) {
    this._speakers.delete(id);
  }

  play(linesOrSceneKey, onDone, options = {}) {
    const rawLines =
      typeof linesOrSceneKey === 'string' ? DIALOGUES[linesOrSceneKey] : linesOrSceneKey;
    const lines = Array.isArray(rawLines)
      ? rawLines.filter((entry) => {
          const text = entry && typeof entry === 'object' ? entry.text : entry;
          return typeof text === 'string' && text.length > 0;
        })
      : [];

    const box = this.dialogueBox;
    const textEl = this.dialogueText;
    if (!box || !textEl || lines.length === 0) {
      onDone?.();
      return;
    }

    this._stopTyping();
    this.controls.setEnabled(false);
    this._activeSpeakers = options.speakers || null;

    let idx = 0;
    let lastTapAt = 0;
    let isTyping = false;
    let fullText = '';

    const stopTyping = () => {
      this._stopTyping();
      isTyping = false;
    };

    const showLine = () => {
      stopTyping();
      if (idx >= lines.length) {
        this._hideBox();
        this._onTap = null;
        this._activeLine = null;
        this._activeSpeakers = null;
        onDone?.();
        return;
      }

      lastTapAt = performance.now();
      const entry = lines[idx];
      const isObj = entry && typeof entry === 'object';
      const text = isObj ? entry.text : entry;
      const style = isObj ? entry.style : null;
      const isVoice = style === 'voice' || (isObj && entry.speaker === 'voice');
      const speakerId = isVoice ? 'voice' : (isObj && entry.speaker ? entry.speaker : 'player');
      const offsetYOverride = isObj && typeof entry.offsetY === 'number' ? entry.offsetY : null;

      this._activeLine = {
        speakerId,
        isVoice,
        offsetYOverride,
      };

      box.classList.toggle('voice-ethereal', isVoice);
      box.classList.toggle('dialogue-top', false);
      box.classList.toggle('speaker-player', !isVoice && speakerId === 'player');
      box.classList.toggle('speaker-npc', !isVoice && speakerId !== 'player');
      box.dataset.speaker = speakerId;

      fullText = text;
      textEl.textContent = '';
      box.classList.remove('hidden');
      this.update();

      let charIdx = 0;
      isTyping = true;
      this._timer = window.setInterval(() => {
        charIdx += 1;
        textEl.textContent = fullText.slice(0, charIdx);
        this.update();
        const ch = fullText[charIdx - 1];
        if (ch && ch !== ' ' && charIdx % 2 === 1) {
          this.audio.playDialogueBlip(isVoice);
        }
        if (charIdx >= fullText.length) {
          stopTyping();
        }
      }, 28);
    };

    if (!this._bound && this.frame) {
      this._bound = true;
      // Tap anywhere on the game viewport: first tap finishes typing, second tap advances
      this.frame.addEventListener(
        'pointerdown',
        (e) => {
          if (!this._onTap) return;
          e.stopPropagation();
          e.preventDefault();
          this.audio.unlock();
          this._onTap();
        },
        { capture: true }
      );
      window.addEventListener(
        'keydown',
        (e) => {
          if (!this._onTap || e.code !== 'Space' || e.repeat) return;
          e.stopPropagation();
          e.preventDefault();
          this.audio.unlock();
          this._onTap();
        },
        { capture: true }
      );
    }

    this._onTap = () => {
      const now = performance.now();
      if (now - lastTapAt < 120) return;
      lastTapAt = now;

      if (isTyping) {
        stopTyping();
        textEl.textContent = fullText;
        this.update();
        return;
      }

      idx += 1;
      showLine();
    };

    showLine();
  }

  /**
   * Projects the active speaker's 3D world position onto the viewport each frame.
   * Safe to call every frame even when no dialogue is active.
   */
  update() {
    const box = this.dialogueBox;
    const line = this._activeLine;
    if (!box || !line || !this.isActive) return;

    if (line.isVoice) {
      this._clearBubblePosition();
      return;
    }

    const anchor = this._resolveSpeakerAnchor(line.speakerId);
    if (!anchor || !this.camera || !this.frame) {
      this._clearBubblePosition();
      return;
    }

    const offsetY = line.offsetYOverride ?? anchor.offsetY ?? 1.75;
    if (anchor.object3D) {
      anchor.object3D.getWorldPosition(this._worldVec);
      this._worldVec.y += offsetY;
    } else if (
      typeof anchor.x === 'number' &&
      typeof anchor.y === 'number' &&
      typeof anchor.z === 'number'
    ) {
      this._worldVec.set(anchor.x, anchor.y + offsetY, anchor.z);
    } else {
      this._clearBubblePosition();
      return;
    }

    this._projVec.copy(this._worldVec).project(this.camera);
    if (this._projVec.z > 1) {
      this._clearBubblePosition();
      return;
    }

    const rect = this.frame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const anchorX = (this._projVec.x * 0.5 + 0.5) * rect.width;
    const anchorY = (-this._projVec.y * 0.5 + 0.5) * rect.height;

    // Ensure bubble mode class is active before measuring width/height
    box.classList.add('is-bubble');
    const bubbleW = box.offsetWidth || 220;
    const bubbleH = box.offsetHeight || 64;
    const halfW = bubbleW * 0.5;

    const minCenterX = BUBBLE_EDGE_MARGIN + halfW;
    const maxCenterX = Math.max(minCenterX, rect.width - BUBBLE_EDGE_MARGIN - halfW);
    const centerX = Math.max(minCenterX, Math.min(maxCenterX, anchorX));

    // Position the bottom edge of the bubble just above the anchor with room for the tail
    const targetBottomY = anchorY - BUBBLE_TAIL_GAP;
    const minBottomY = BUBBLE_TOP_MARGIN + bubbleH;
    const maxBottomY = Math.max(minBottomY, rect.height - BUBBLE_EDGE_MARGIN);
    const bottomY = Math.max(minBottomY, Math.min(maxBottomY, targetBottomY));

    // Keep the downward tail pointing directly at the speaker's head even when horizontally clamped
    const rawTailX = halfW + (anchorX - centerX);
    const tailX = Math.max(TAIL_EDGE_PAD, Math.min(bubbleW - TAIL_EDGE_PAD, rawTailX));

    box.style.left = `${centerX.toFixed(1)}px`;
    box.style.top = `${bottomY.toFixed(1)}px`;
    box.style.bottom = 'auto';
    box.style.setProperty('--tail-x', `${tailX.toFixed(1)}px`);
  }

  cancel() {
    this._stopTyping();
    this._onTap = null;
    this._activeLine = null;
    this._activeSpeakers = null;
    this._hideBox();
  }

  _resolveSpeakerAnchor(speakerId) {
    if (!speakerId) return null;
    const provider = this._activeSpeakers?.[speakerId] ?? this._speakers.get(speakerId);
    if (!provider) return null;
    return typeof provider === 'function' ? provider() : provider;
  }

  _clearBubblePosition() {
    const box = this.dialogueBox;
    if (!box) return;
    box.classList.remove('is-bubble');
    box.style.left = '';
    box.style.top = '';
    box.style.bottom = '';
    box.style.removeProperty('--tail-x');
  }

  _hideBox() {
    if (!this.dialogueBox) return;
    this.dialogueBox.classList.add('hidden');
    this.dialogueBox.classList.remove(
      'voice-ethereal',
      'dialogue-top',
      'is-bubble',
      'speaker-player',
      'speaker-npc'
    );
    delete this.dialogueBox.dataset.speaker;
    this._clearBubblePosition();
  }

  _stopTyping() {
    if (this._timer) {
      window.clearInterval(this._timer);
      this._timer = null;
    }
  }
}
