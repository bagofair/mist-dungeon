import { DIALOGUES } from '../data/dialogues.js';

export class DialogueController {
  constructor({ frame, dialogueBox, dialogueText, audio, controls }) {
    this.frame = frame;
    this.dialogueBox = dialogueBox;
    this.dialogueText = dialogueText;
    this.audio = audio;
    this.controls = controls;
    this._timer = null;
    this._onTap = null;
    this._bound = false;
  }

  get isActive() {
    return Boolean(this._onTap);
  }

  play(linesOrSceneKey, onDone) {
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
        box.classList.add('hidden');
        box.classList.remove('voice-ethereal', 'dialogue-top');
        this._onTap = null;
        onDone?.();
        return;
      }
      lastTapAt = performance.now();
      const entry = lines[idx];
      const isObj = entry && typeof entry === 'object';
      const text = isObj ? entry.text : entry;
      const style = isObj ? entry.style : null;
      const isVoice = style === 'voice';
      const isTop = style === 'top';

      box.classList.toggle('voice-ethereal', isVoice);
      box.classList.toggle('dialogue-top', isTop);
      fullText = `"${text}"`;
      textEl.textContent = '';
      box.classList.remove('hidden');

      let charIdx = 0;
      isTyping = true;
      this._timer = window.setInterval(() => {
        charIdx += 1;
        textEl.textContent = fullText.slice(0, charIdx);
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
    }

    this._onTap = () => {
      const now = performance.now();
      if (now - lastTapAt < 120) return;
      lastTapAt = now;

      if (isTyping) {
        stopTyping();
        textEl.textContent = fullText;
        return;
      }

      idx += 1;
      showLine();
    };

    showLine();
  }

  cancel() {
    this._stopTyping();
    this._onTap = null;
    if (this.dialogueBox) {
      this.dialogueBox.classList.add('hidden');
      this.dialogueBox.classList.remove('voice-ethereal', 'dialogue-top');
    }
  }

  _stopTyping() {
    if (this._timer) {
      window.clearInterval(this._timer);
      this._timer = null;
    }
  }
}
