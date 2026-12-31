const BASE = import.meta.env.BASE_URL;
const VERSION_QS = typeof __APP_VERSION__ !== 'undefined' ? `?v=${encodeURIComponent(__APP_VERSION__)}` : '';

const SFX_PATHS = {
  swing1: `${BASE}audio/swing_1.m4a${VERSION_QS}`,
  swing2: `${BASE}audio/swing_2.m4a${VERSION_QS}`,
  hit: `${BASE}audio/hit.m4a${VERSION_QS}`,
  clash: `${BASE}audio/clash.m4a${VERSION_QS}`,
  goblinLaugh: `${BASE}audio/goblin_laugh.m4a${VERSION_QS}`,
  goblinDeath1: `${BASE}audio/goblin_death_1.m4a${VERSION_QS}`,
  goblinDeath2: `${BASE}audio/goblin_death_2.m4a${VERSION_QS}`,
  ouch: `${BASE}audio/ouch.m4a${VERSION_QS}`,
  walk: `${BASE}audio/walk.m4a${VERSION_QS}`,
  walkWet: `${BASE}audio/walk_wet.m4a${VERSION_QS}`,
  clashShield: `${BASE}audio/clash_shield.m4a${VERSION_QS}`,
  chestOpen: `${BASE}audio/chest_open.m4a${VERSION_QS}`,
  menuUiOpen: `${BASE}audio/menu_ui_open.m4a${VERSION_QS}`,
  startGame: `${BASE}audio/start_game.m4a${VERSION_QS}`,
  playerDead: `${BASE}audio/player_dead.m4a${VERSION_QS}`,
  theme: `${BASE}audio/theme.m4a${VERSION_QS}`,
  groundSlam: `${BASE}audio/ground_slam.m4a${VERSION_QS}`,
  trollGrowl: `${BASE}audio/troll_growl.m4a${VERSION_QS}`,
  suspense: `${BASE}audio/suspense.m4a${VERSION_QS}`,
  rain: `${BASE}audio/rain.m4a${VERSION_QS}`,
  birdFly: `${BASE}audio/bird_fly.m4a${VERSION_QS}`,
  raven: `${BASE}audio/raven.m4a${VERSION_QS}`,
  upgrade: `${BASE}audio/upgrade.m4a${VERSION_QS}`,
  fire: `${BASE}audio/fire.m4a${VERSION_QS}`,
};

export function getAudioAssetCount() {
  return Object.keys(SFX_PATHS).length;
}

// Web Audio SFX player with M4A (AAC) asset support and procedural gothic synth fallback.
export class GothicAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.buffers = {};
    this._rawPromises = {};
    this._decodePromises = {};
    this._decoding = false;
    this._themeDesired = false;
    this._themeVolume = 0.35;
    this._themeSource = null;
    this._themeGain = null;
    this._suspenseDesired = false;
    this._suspenseVolume = 0.28;
    this._suspenseSource = null;
    this._suspenseGain = null;
    this._rainDesired = false;
    this._rainVolume = 0.26;
    this._rainSource = null;
    this._rainGain = null;
    this._fireDesired = false;
    this._fireVolume = 0.34;
    this._fireSource = null;
    this._fireGain = null;
    this._preloadRaw();
    this._bindLifecycle();
  }

  _bindLifecycle() {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const suspendAudio = () => {
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    };

    const resumeAudio = () => {
      if (!this.muted && this.ctx && this.ctx.state === 'suspended' && document.visibilityState === 'visible') {
        this.ctx.resume().catch(() => {});
      }
    };

    document.addEventListener('visibilitychange', () => {
      if (document.hidden || document.visibilityState === 'hidden') {
        suspendAudio();
      } else {
        resumeAudio();
      }
    });

    window.addEventListener('pagehide', suspendAudio);
    window.addEventListener('pageshow', resumeAudio);
  }

  _ensureContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch {
          return null;
        }
      }
    }
    return this.ctx;
  }

  _preloadRaw() {
    if (typeof fetch !== 'function') return;
    this._ensureContext();
    for (const [key, url] of Object.entries(SFX_PATHS)) {
      const rawPromise = fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .catch(() => null);
      this._rawPromises[key] = rawPromise;
      // Decode immediately as each file finishes downloading so audio is ready before loading ends.
      if (this.ctx) {
        this._decodeKey(key, rawPromise);
      }
    }
  }

  _decodeKey(key, rawPromise = this._rawPromises[key]) {
    if (!this.ctx || !rawPromise) return Promise.resolve(null);
    if (this.buffers[key]) return Promise.resolve(this.buffers[key]);
    if (this._decodePromises[key]) return this._decodePromises[key];

    const decodePromise = rawPromise
      .then((arr) => {
        if (!arr || !this.ctx || this.buffers[key]) return this.buffers[key] || null;
        // Slice a copy in case decodeAudioData detaches the buffer
        return this.ctx
          .decodeAudioData(arr.slice(0))
          .then((decoded) => {
            this.buffers[key] = decoded;
            if (key === 'theme' && this._themeDesired && !this._themeSource && !this.muted) {
              this._startThemeLoop();
            }
            if (key === 'suspense' && this._suspenseDesired && !this._suspenseSource && !this.muted) {
              this._startSuspenseLoop();
            }
            if (key === 'rain' && this._rainDesired && !this._rainSource && !this.muted) {
              this._startRainLoop();
            }
            if (key === 'fire' && this._fireDesired && !this._fireSource && !this.muted) {
              this._startFireLoop();
            }
            return decoded;
          })
          .catch(() => null);
      })
      .catch(() => null);

    this._decodePromises[key] = decodePromise;
    return decodePromise;
  }

  async waitForPreload(onAssetLoaded) {
    this._ensureContext();
    const entries = Object.entries(this._rawPromises);
    if (entries.length === 0) return;

    // Wait for both download AND AudioBuffer decode before letting the loading screen finish.
    await Promise.all(
      entries.map(([key, rawPromise]) => {
        const readyPromise = this.ctx ? this._decodeKey(key, rawPromise) : rawPromise;
        return Promise.resolve(readyPromise).finally(() => {
          onAssetLoaded?.();
        });
      })
    );
  }

  _decodeAll() {
    if (!this.ctx) return;
    this._decoding = true;
    for (const [key, promise] of Object.entries(this._rawPromises)) {
      if (this.buffers[key] || this._decodePromises[key]) continue;
      this._decodeKey(key, promise);
    }
  }

  unlock() {
    if (this.muted) return;
    if (!this._ensureContext()) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this._decodeAll();
    if (this._themeDesired && !this._themeSource && this.buffers.theme) {
      this._startThemeLoop();
    }
    if (this._suspenseDesired && !this._suspenseSource && this.buffers.suspense) {
      this._startSuspenseLoop();
    }
    if (this._rainDesired && !this._rainSource && this.buffers.rain) {
      this._startRainLoop();
    }
    if (this._fireDesired && !this._fireSource && this.buffers.fire) {
      this._startFireLoop();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this._stopThemeNode(0.05);
      this._stopSuspenseNode(0.05);
      this._stopRainNode(0.05);
      this._stopFireNode(0.05);
    } else {
      this.unlock();
      if (this._themeDesired && !this._themeSource && this.buffers.theme) {
        this._startThemeLoop();
      }
      if (this._suspenseDesired && !this._suspenseSource && this.buffers.suspense) {
        this._startSuspenseLoop();
      }
      if (this._rainDesired && !this._rainSource && this.buffers.rain) {
        this._startRainLoop();
      }
      if (this._fireDesired && !this._fireSource && this.buffers.fire) {
        this._startFireLoop();
      }
    }
    return this.muted;
  }

  _playBuffer(key, volume = 0.7, playbackRate = 1.0, { waitIfDecoding = false } = {}) {
    if (this.muted || !this.ctx) return false;

    const startBuffer = (buffer) => {
      if (this.muted || !this.ctx || !buffer) return;
      const playNow = () => {
        if (this.muted || !this.ctx) return;
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.playbackRate.value = playbackRate;

        const gain = this.ctx.createGain();
        gain.gain.value = volume;

        src.connect(gain).connect(this.ctx.destination);
        src.start(this.ctx.currentTime);
      };

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().then(playNow).catch(() => {});
      } else {
        playNow();
      }
    };

    const buffer = this.buffers[key];
    if (buffer) {
      startBuffer(buffer);
      return true;
    }

    if (waitIfDecoding) {
      this._decodeAll();
      const pending = this._decodePromises[key];
      if (pending) {
        pending.then((decoded) => {
          if (decoded) startBuffer(decoded);
        });
        return true;
      }
    }

    return false;
  }

  _noiseBuffer(duration = 0.25) {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  playSwordSwing(direction = 1) {
    if (this.muted || !this.ctx) return;
    const key = direction >= 0 ? 'swing1' : 'swing2';
    if (this._playBuffer(key, 0.55)) return;

    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.2);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.17);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(now);
  }

  playHit(isCrit = false) {
    if (this.muted || !this.ctx) return;
    const pitch = (isCrit ? 1.06 : 1.0) * (0.75 + Math.random() * 0.5);
    if (this._playBuffer('hit', isCrit ? 0.85 : 0.65, pitch)) return;

    const now = this.ctx.currentTime;

    // Low thud
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isCrit ? 190 : 145, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);

    const thudGain = this.ctx.createGain();
    thudGain.gain.setValueAtTime(isCrit ? 0.34 : 0.24, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(thudGain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);

    // Gritty steel scrape
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.12);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = isCrit ? 1600 : 1100;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(isCrit ? 0.18 : 0.11, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    src.connect(filter).connect(nGain).connect(this.ctx.destination);
    src.start(now);
  }

  playDash() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.22);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.08);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.2);
    filter.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(now);
  }

  playGoblinAggro() {
    if (this.muted || !this.ctx) return;
    if (this._playBuffer('goblinLaugh', 0.65)) return;

    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.linearRampToValueAtTime(340, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.26);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 780;
    filter.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(filter).connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  playGoblinDeath() {
    if (this.muted || !this.ctx) return;
    const key = Math.random() < 0.5 ? 'goblinDeath1' : 'goblinDeath2';
    const pitch = 0.75 + Math.random() * 0.5;
    if (this._playBuffer(key, 0.7, pitch)) return;

    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.42);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.4);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    osc.connect(filter).connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  playSwordClash() {
    if (this.muted || !this.ctx) return;
    const pitch = 0.75 + Math.random() * 0.5;
    if (this._playBuffer('clash', 0.75, pitch)) return;

    const now = this.ctx.currentTime;

    // Subtle crisp steel-on-steel clink
    const freqs = [1320, 2120];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.9, now + 0.16);

      const g = this.ctx.createGain();
      const peak = idx === 0 ? 0.1 : 0.055;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16 + idx * 0.03);

      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    });

    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.07);
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3000;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.11, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    src.connect(hp).connect(nGain).connect(this.ctx.destination);
    src.start(now);
  }

  playShieldBlock() {
    if (this.muted || !this.ctx) return;
    const pitch = 0.75 + Math.random() * 0.5;
    if (this._playBuffer('clashShield', 0.8, pitch)) return;
    this.playSwordClash();
  }

  playStun() {
    if (this.muted || !this.ctx) return;
    const pitch = 0.75 + Math.random() * 0.5;
    if (this._playBuffer('clash', 0.85, pitch)) return;

    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.28);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  playPlayerHurt() {
    if (this.muted || !this.ctx) return;
    const hitPitch = 0.75 + Math.random() * 0.5;
    const ouchPitch = 0.75 + Math.random() * 0.5;
    const playedHit = this._playBuffer('hit', 0.65, hitPitch);
    const playedOuch = this._playBuffer('ouch', 0.75, ouchPitch);
    if (playedHit || playedOuch) return;

    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 460;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(filter).connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playBonfire() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    [293.66, 440, 587.33].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + i * 0.06);
      gain.gain.linearRampToValueAtTime(0.11, now + i * 0.06 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.65);

      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.68);
    });
  }

  playWalkStep() {
    if (this.muted || !this.ctx) return;
    const pitch = 0.75 + Math.random() * 0.5;
    if (this._playBuffer('walk', 0.22, pitch)) return;

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.06);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380 * pitch;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.042, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(now);
  }

  playPuddleStep() {
    if (this.muted || !this.ctx) return;
    const pitch = 0.75 + Math.random() * 0.5;
    if (this._playBuffer('walkWet', 0.42, pitch)) return;

    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.09);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.08);
    filter.Q.value = 2.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(now);
  }

  playDialogueBlip(isVoice = false) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = isVoice ? 'sine' : 'triangle';
    const baseFreq = isVoice ? 260 + Math.random() * 40 : 420 + Math.random() * 70;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.78, now + 0.032);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isVoice ? 0.16 : 0.14, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  playChestOpen() {
    if (this.muted || !this.ctx) return;
    if (this._playBuffer('chestOpen', 0.7, 1.0, { waitIfDecoding: true })) return;

    const now = this.ctx.currentTime;

    // Wooden latch creak
    const creak = this.ctx.createOscillator();
    creak.type = 'sawtooth';
    creak.frequency.setValueAtTime(140, now);
    creak.frequency.exponentialRampToValueAtTime(240, now + 0.14);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 3.0;

    const cGain = this.ctx.createGain();
    cGain.gain.setValueAtTime(0.001, now);
    cGain.gain.linearRampToValueAtTime(0.09, now + 0.03);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    creak.connect(filter).connect(cGain).connect(this.ctx.destination);
    creak.start(now);
    creak.stop(now + 0.18);

    // Subtle metallic chime reveal
    [392, 523.25, 659.25].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + 0.06 + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.095, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  playMenuOpen() {
    if (this.muted || !this.ctx) return;
    this._playBuffer('menuUiOpen', 0.55, 1.0, { waitIfDecoding: true });
  }

  playStartGame() {
    if (this.muted || !this.ctx) return;
    this._playBuffer('startGame', 0.75, 1.0, { waitIfDecoding: true });
  }

  playPlayerDead() {
    if (this.muted || !this.ctx) return;
    this._playBuffer('playerDead', 0.75, 1.0, { waitIfDecoding: true });
  }

  playTheme(volume = 0.35) {
    this._themeVolume = volume;
    this._themeDesired = true;
    if (this.muted || !this.ctx) return;
    if (!this._themeSource && this.buffers.theme) {
      this._startThemeLoop();
    }
  }

  stopTheme(fadeSeconds = 0.45) {
    this._themeDesired = false;
    this._stopThemeNode(fadeSeconds);
  }

  _startThemeLoop() {
    if (this.muted || !this.ctx || !this.buffers.theme || this._themeSource) return;
    const startNow = () => {
      if (this.muted || !this.ctx || !this._themeDesired || !this.buffers.theme || this._themeSource) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers.theme;
      src.loop = true;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(this._themeVolume, now + 0.6);

      src.connect(gain).connect(this.ctx.destination);
      src.start(now);

      this._themeSource = src;
      this._themeGain = gain;
    };

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(startNow).catch(() => {});
    } else {
      startNow();
    }
  }

  _stopThemeNode(fadeSeconds = 0.3) {
    const src = this._themeSource;
    const gain = this._themeGain;
    this._themeSource = null;
    this._themeGain = null;
    if (!src || !this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      if (gain && fadeSeconds > 0) {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + fadeSeconds);
        src.stop(now + fadeSeconds + 0.03);
      } else {
        src.stop(now);
      }
    } catch {
      // Ignore if already stopped
    }
  }

  playPotionDrink() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const t = now + i * 0.05;
      osc.frequency.setValueAtTime(freq, t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  playTrollRoar() {
    if (this.muted || !this.ctx) return;
    const pitch = 0.88 + Math.random() * 0.2;
    if (this._playBuffer('trollGrowl', 0.88, pitch)) return;

    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.linearRampToValueAtTime(142, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(54, now + 0.55);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + 0.55);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    osc.connect(filter).connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  playTrollSlam(isHeavy = false) {
    if (this.muted || !this.ctx) return;
    const pitch = (isHeavy ? 0.92 : 1.0) * (0.78 + Math.random() * 0.44);
    if (this._playBuffer('groundSlam', isHeavy ? 0.95 : 0.78, pitch)) return;

    const now = this.ctx.currentTime;

    // Procedural fallback if groundSlam buffer is not yet decoded
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isHeavy ? 115 : 95, now);
    osc.frequency.exponentialRampToValueAtTime(26, now + (isHeavy ? 0.42 : 0.28));

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(isHeavy ? 0.48 : 0.34, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.45 : 0.3));

    osc.connect(subGain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + (isHeavy ? 0.48 : 0.32));

    // Low rumble crunch
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(isHeavy ? 0.38 : 0.24);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(isHeavy ? 340 : 280, now);
    lp.frequency.exponentialRampToValueAtTime(85, now + (isHeavy ? 0.36 : 0.22));

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(isHeavy ? 0.32 : 0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.38 : 0.24));

    src.connect(lp).connect(nGain).connect(this.ctx.destination);
    src.start(now);
  }

  playEliteGrowl() {
    if (this.muted || !this.ctx) return;
    const growlPitch = 0.85 + Math.random() * 0.25;
    this._playBuffer('trollGrowl', 0.72, growlPitch);
  }

  playTrollSwing() {
    if (this.muted || !this.ctx) return;

    // Occasionally play the troll growl sound on attacks with slight pitch variation
    if (Math.random() < 0.42) {
      const growlPitch = 0.85 + Math.random() * 0.25;
      this._playBuffer('trollGrowl', 0.72, growlPitch);
    }

    const swingKey = Math.random() < 0.5 ? 'swing1' : 'swing2';
    const swingPitch = 0.34 + Math.random() * 0.1;
    if (this._playBuffer(swingKey, 0.85, swingPitch)) return;

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.38);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(85, now + 0.34);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.34, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.37);

    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(now);
  }

  playTrollDeath() {
    if (this.muted || !this.ctx) return;
    const key = Math.random() < 0.5 ? 'goblinDeath1' : 'goblinDeath2';
    this._playBuffer(key, 0.82, 0.45);
    this.playTrollSlam(true);
  }

  playSuspense(volume = 0.28) {
    this._suspenseVolume = volume;
    this._suspenseDesired = true;
    if (this.muted || !this.ctx) return;
    if (!this._suspenseSource && this.buffers.suspense) {
      this._startSuspenseLoop();
    }
  }

  stopSuspense(fadeSeconds = 0.6) {
    this._suspenseDesired = false;
    this._stopSuspenseNode(fadeSeconds);
  }

  _startSuspenseLoop() {
    if (this.muted || !this.ctx || !this.buffers.suspense || this._suspenseSource) return;
    const startNow = () => {
      if (this.muted || !this.ctx || !this._suspenseDesired || !this.buffers.suspense || this._suspenseSource) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers.suspense;
      src.loop = true;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(this._suspenseVolume, now + 1.0);

      src.connect(gain).connect(this.ctx.destination);
      src.start(now);

      this._suspenseSource = src;
      this._suspenseGain = gain;
    };

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(startNow).catch(() => {});
    } else {
      startNow();
    }
  }

  _stopSuspenseNode(fadeSeconds = 0.45) {
    const src = this._suspenseSource;
    const gain = this._suspenseGain;
    this._suspenseSource = null;
    this._suspenseGain = null;
    if (!src || !this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      if (gain && fadeSeconds > 0) {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + fadeSeconds);
        src.stop(now + fadeSeconds + 0.03);
      } else {
        src.stop(now);
      }
    } catch {
      // Ignore if already stopped
    }
  }

  playRain(volume = 0.26) {
    this._rainVolume = volume;
    this._rainDesired = true;
    if (this.muted || !this.ctx) return;
    if (!this._rainSource && this.buffers.rain) {
      this._startRainLoop();
    }
  }

  stopRain(fadeSeconds = 0.8) {
    this._rainDesired = false;
    this._stopRainNode(fadeSeconds);
  }

  _startRainLoop() {
    if (this.muted || !this.ctx || !this.buffers.rain || this._rainSource) return;
    const startNow = () => {
      if (this.muted || !this.ctx || !this._rainDesired || !this.buffers.rain || this._rainSource) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers.rain;
      src.loop = true;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(this._rainVolume, now + 0.9);

      src.connect(gain).connect(this.ctx.destination);
      src.start(now);

      this._rainSource = src;
      this._rainGain = gain;
    };

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(startNow).catch(() => {});
    } else {
      startNow();
    }
  }

  _stopRainNode(fadeSeconds = 0.6) {
    const src = this._rainSource;
    const gain = this._rainGain;
    this._rainSource = null;
    this._rainGain = null;
    if (!src || !this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      if (gain && fadeSeconds > 0) {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + fadeSeconds);
        src.stop(now + fadeSeconds + 0.03);
      } else {
        src.stop(now);
      }
    } catch {
      // Ignore if already stopped
    }
  }

  playBirdFly() {
    if (this.muted || !this.ctx) return;
    const pitch = 0.9 + Math.random() * 0.25;
    this._playBuffer('birdFly', 0.62, pitch);
  }

  playRaven() {
    if (this.muted || !this.ctx) return;
    const pitch = 0.85 + Math.random() * 0.3;
    this._playBuffer('raven', 0.58, pitch);
  }

  playRavenFlyAway(cawChance = 0.45) {
    this.playBirdFly();
    if (Math.random() < cawChance) {
      this.playRaven();
    }
  }

  playUpgrade() {
    if (this.muted || !this.ctx) return;
    this._playBuffer('upgrade', 0.72, 1.0, { waitIfDecoding: true });
  }

  playFire(volume = 0.34) {
    this._fireVolume = volume;
    this._fireDesired = true;
    if (this.muted || !this.ctx) return;
    if (!this._fireSource && this.buffers.fire) {
      this._startFireLoop();
    }
  }

  stopFire(fadeSeconds = 0.55) {
    this._fireDesired = false;
    this._stopFireNode(fadeSeconds);
  }

  _startFireLoop() {
    if (this.muted || !this.ctx || !this.buffers.fire || this._fireSource) return;
    const startNow = () => {
      if (this.muted || !this.ctx || !this._fireDesired || !this.buffers.fire || this._fireSource) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers.fire;
      src.loop = true;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(this._fireVolume, now + 0.5);

      src.connect(gain).connect(this.ctx.destination);
      src.start(now);

      this._fireSource = src;
      this._fireGain = gain;
    };

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(startNow).catch(() => {});
    } else {
      startNow();
    }
  }

  _stopFireNode(fadeSeconds = 0.45) {
    const src = this._fireSource;
    const gain = this._fireGain;
    this._fireSource = null;
    this._fireGain = null;
    if (!src || !this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      if (gain && fadeSeconds > 0) {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + fadeSeconds);
        src.stop(now + fadeSeconds + 0.03);
      } else {
        src.stop(now);
      }
    } catch {
      // Ignore if already stopped
    }
  }
}
