import * as THREE from 'three';
import { CAMERA, CASTLE, CHEST, CLASH, FILIK, FORK, GOBLIN, ORIANNA, PLAYER, TROLL, WEATHER, WORLD } from './config.js';
import {
  getTextureAssetCount,
  getUiImageAssetCount,
  loadGothicTextures,
  preloadUiImages,
} from './textures.js';
import { getAudioAssetCount, GothicAudio } from './audio.js';
import { ForestWorld } from './world/ForestWorld.js';
import { Player } from './entities/Player.js';
import { Filik } from './entities/Filik.js';
import { Orianna } from './entities/Orianna.js';
import { Arrow } from './entities/Arrow.js';
import { BottomControls } from './input/BottomControls.js';
import { Effects } from './systems/Effects.js';
import { resolveEntityPair, resolveWorldBounds } from './systems/Collision.js';
import {
  checkSwordClash,
  resolveGoblinAttack,
  resolvePlayerSwordSwing,
  resolveTrollAttack,
} from './systems/Combat.js';
import { LevelDirector } from './systems/LevelDirector.js';
import { PointLightPool } from './systems/LightPool.js';
import { prewarmSceneAssets } from './systems/warmup.js';
import { clearSave, loadPrefs, loadSave, writePrefs, writeSave } from './save.js';
import {
  BOON_POOL,
  buildDiaryEntry,
  formatOrdinal,
  getExpectedFireLevel,
  getFireNumberForLevel,
} from './data/boons.js';
import { cloneEquipment, sanitizeEquipment } from './data/equipment.js';
import { VALID_FALLEN_IDS } from './data/fallenSoldiers.js';
import { DialogueController } from './ui/DialogueController.js';
import { MenuController } from './ui/MenuController.js';

const PLAYER_ONLY_LAYER = 1;

export class Game {
  constructor(dom) {
    this.dom = dom;
    this.audio = new GothicAudio();
    this.menu = new MenuController(dom);
    this.dialogue = null;
    this.levelDirector = null;

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.running = false;
    this.rafId = null;

    this.pendingBonfire = null;
    this.pendingChestLoot = null;
    this.statusMenuOpen = false;
    this.debugLevelOpen = false;
    this.immortalMode = false;
    this.oneHitKill = false;
    this._debugLevelPrevControlsEnabled = false;
    this._pendingNextLevel = null;
    this.seenFirstBonfire = false;
    this.seenSecondBonfire = false;
    this.seenSecondBonfireAfterRest = false;
    this.seenThirdBonfire = false;
    this.seenThirdBonfireAfterRest = false;
    this.seenFourthBonfire = false;
    this.seenFourthBonfireAfterRest = false;
    this.seenFifthBonfire = false;
    this.seenFifthBonfireAfterRest = false;
    this.seenSixthBonfire = false;
    this.seenSixthBonfireAfterRest = false;
    this.seenSeventhBonfire = false;
    this.seenSeventhBonfireAfterRest = false;
    this.seenEighthBonfire = false;
    this.seenEighthBonfireAfterRest = false;
    this.seenNinthBonfire = false;
    this.seenNinthBonfireAfterRest = false;
    this.seenTenthBonfire = false;
    this.seenTenthBonfireAfterRest = false;
    this.seenFirstReviveWithFilik = false;
    this._pendingAfterRestDialogue = null;
    this._pendingFilikJoin = false;
    this._pendingOriannaJoin = false;
    this._pendingBetaEnd = false;
    this.seenIntro = false;
    this.hasDiedOnce = false;
    this.filikJoined = false;
    this.filik = null;
    this.oriannaJoined = false;
    this.orianna = null;
    this.playerShieldHp = 0;
    this.playerShieldTimer = 0;
    this._lastPlayerHpDecrease = 0;
    this._deathFocusActive = false;
    this._deathOrbitAngle = 0;
    this._deathOrbitRadius = 0;
    this._deathLookAtY = 0.5;
    this._deathBodyPos = new THREE.Vector3();
    this._deathBlackout = 0;
    this._deathBlackoutTarget = 0;
    this._deathTimer = null;
    this._deathTapHandler = null;
    this._fadeScene = null;
    this._fadeCamera = null;
    this._fadeMat = null;
    this.bonfireCheckpoint = null;
    this.diaryEntries = [];
    this.interactedBodyIds = new Set();
    this.arrows = [];

    // Vertical level progression
    this.level = 1;
    this.levelState = 'travel'; // 'travel' | 'combat' | 'rest'
    this.progressZ = 0;
    this.levelTriggerZ = WORLD.firstTriggerZ;
    this.forwardLimitZ = -Infinity;

    this.player = null;
    this.world = null;
    this.effects = null;
    this.controls = null;
    this.textures = null;
    this._puddleState = new Map();
    this._bushState = new Map();
    this.immersiveMode = false;
    this._enemyHpBars = new Map();
    this._interactTooltips = new Map();
    this._hpProjVec = new THREE.Vector3();

    // Camera target smoothing
    this.camTarget = new THREE.Vector3(0, 0.8, CAMERA.lookAheadZ);
    this.camPos = new THREE.Vector3(0, CAMERA.offsetY, CAMERA.offsetZ + CAMERA.lookAheadZ);
    this._forkCutscene = null;
  }

  get enemies() {
    return this.levelDirector ? this.levelDirector.enemies : [];
  }

  async init() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.dom.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.95;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#242d34');
    this.scene.fog = new THREE.FogExp2('#242d34', 0.026);

    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, 9 / 16, 0.5, 65);
    this.handleResize();

    const totalAssets = Math.max(
      1,
      getTextureAssetCount() + getUiImageAssetCount() + getAudioAssetCount()
    );
    let loadedAssets = 0;
    const reportAssetLoaded = () => {
      loadedAssets += 1;
      const pct = Math.min(100, Math.round((loadedAssets / totalAssets) * 100));
      if (this.dom.loadingBarFill) {
        this.dom.loadingBarFill.style.width = `${pct}%`;
      }
      if (this.dom.loadingPct) {
        this.dom.loadingPct.textContent = `${pct}%`;
      }
    };

    const fontsReady = document.fonts?.ready
      ? Promise.race([
          document.fonts.ready,
          new Promise((resolve) => window.setTimeout(resolve, 1500)),
        ])
      : Promise.resolve();

    const [textures] = await Promise.all([
      loadGothicTextures(this.renderer, reportAssetLoaded),
      preloadUiImages(reportAssetLoaded),
      this.audio.waitForPreload(reportAssetLoaded),
      fontsReady,
    ]);
    this.textures = textures;

    this.world = new ForestWorld(this.textures, Date.now() & 0xffffffff);
    this.world.onRavenFly = () => {
      this.audio.playRavenFlyAway();
    };
    this.scene.add(this.world.group);
    this.world.update(0, 0, this.camTarget, { x: 0, z: 0 });

    this.effects = new Effects(this.scene, this.dom.fxLayer);

    // Core Player
    this.player = new Player(this.textures);
    const basePlayerDamage = this.player.damage.bind(this.player);
    this.player.damage = (amount, ...rest) => {
      const prevHp = this.player.hp;
      this._lastPlayerHpDecrease = 0;
      const remaining = this._absorbWithPlayerShield(amount);
      if (remaining <= 0) return false;
      if (this.immortalMode) {
        return false;
      }
      const killed = basePlayerDamage(remaining, ...rest);
      this._lastPlayerHpDecrease = Math.max(0, prevHp - this.player.hp);
      return killed;
    };
    const baseInstantKillChance = this.player.getInstantKillChance?.bind(this.player);
    this.player.getInstantKillChance = () => {
      if (this.oneHitKill) return 1.0;
      return baseInstantKillChance ? baseInstantKillChance() : 0;
    };
    this.scene.add(this.player.model.root);
    this._wirePlayerHooks();

    // Full-screen WebGL fade-to-black veil drawn behind the isolated player model on death
    this._fadeScene = new THREE.Scene();
    this._fadeCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this._fadeMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const fadeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this._fadeMat);
    fadeQuad.position.z = -0.5;
    fadeQuad.frustumCulled = false;
    this._fadeScene.add(fadeQuad);

    // Dedicated bottom portrait controls
    this.controls = new BottomControls({
      controlZone: this.dom.controlZone,
      joystickEl: this.dom.joystickEl,
      knobEl: this.dom.knobEl,
      hintEl: this.dom.hintEl,
      streakEl: this.dom.streakEl,
      onInteract: () => this.audio.unlock(),
      onDash: (dx, dz) => {
        this.audio.unlock();
        this.player.triggerDash(dx, dz);
      },
    });

    this.dialogue = new DialogueController({
      frame: this.dom.frame,
      dialogueBox: this.dom.dialogueBox,
      dialogueText: this.dom.dialogueText,
      audio: this.audio,
      controls: this.controls,
      camera: this.camera,
    });
    this.dialogue.registerSpeaker('player', () =>
      this.player?.model?.root
        ? {
            object3D: this.player.model.root,
            offsetY: this.player.alive ? 1.88 : 0.85,
          }
        : null
    );
    this.dialogue.registerSpeaker('bolgan', () => {
      const bonfireWithBolgan = this.pendingBonfire?.woundedMan
        ? this.pendingBonfire
        : this.levelDirector?.activeBonfire?.woundedMan
          ? this.levelDirector.activeBonfire
          : [...(this.levelDirector?.bonfires || [])].reverse().find((b) => b.woundedMan);
      return bonfireWithBolgan?.woundedMan?.root
        ? { object3D: bonfireWithBolgan.woundedMan.root, offsetY: 1.32 }
        : null;
    });
    this.dialogue.registerSpeaker('filik', () => {
      if (this.filik?.model?.root) {
        return { object3D: this.filik.model.root, offsetY: 1.78 };
      }
      const bonfireWithFilik = this.pendingBonfire?.filik
        ? this.pendingBonfire
        : this.levelDirector?.activeBonfire?.filik
          ? this.levelDirector.activeBonfire
          : [...(this.levelDirector?.bonfires || [])].reverse().find((b) => b.filik);
      return bonfireWithFilik?.filik?.root
        ? { object3D: bonfireWithFilik.filik.root, offsetY: 1.78 }
        : null;
    });
    this.dialogue.registerSpeaker('orianna', () => {
      if (this.orianna?.model?.root) {
        return { object3D: this.orianna.model.root, offsetY: 1.82 };
      }
      return this.levelDirector?.orianna?.model?.root
        ? { object3D: this.levelDirector.orianna.model.root, offsetY: 1.82 }
        : null;
    });

    this.levelDirector = new LevelDirector({
      scene: this.scene,
      world: this.world,
      textures: this.textures,
      createGoblinHooks: (goblin) => this._wireGoblinHooks(goblin),
      createTrollHooks: (troll) => this._wireTrollHooks(troll),
    });

    this._bindHudButtons();
    this._bindPersistence();
    window.addEventListener('resize', () => this.handleResize());

    const prefs = loadPrefs();
    this.hasDiedOnce = prefs.hasDiedOnce;
    this.seenIntro = prefs.seenIntro;
    this.seenFirstClear = prefs.seenFirstClear;
    this.seenFirstBonfire = prefs.seenFirstBonfire;
    this.seenSecondBonfire = prefs.seenSecondBonfire;
    this.seenSecondBonfireAfterRest = prefs.seenSecondBonfireAfterRest;
    this.seenThirdBonfire = prefs.seenThirdBonfire;
    this.seenThirdBonfireAfterRest = prefs.seenThirdBonfireAfterRest;
    this.seenFourthBonfire = prefs.seenFourthBonfire;
    this.seenFourthBonfireAfterRest = prefs.seenFourthBonfireAfterRest;
    this.seenFifthBonfire = prefs.seenFifthBonfire;
    this.seenFifthBonfireAfterRest = prefs.seenFifthBonfireAfterRest;
    this.seenSixthBonfire = prefs.seenSixthBonfire;
    this.seenSixthBonfireAfterRest = prefs.seenSixthBonfireAfterRest;
    this.seenSeventhBonfire = prefs.seenSeventhBonfire;
    this.seenSeventhBonfireAfterRest = prefs.seenSeventhBonfireAfterRest;
    this.seenEighthBonfire = Boolean(prefs.seenEighthBonfire);
    this.seenEighthBonfireAfterRest = Boolean(prefs.seenEighthBonfireAfterRest);
    this.seenNinthBonfire = Boolean(prefs.seenNinthBonfire);
    this.seenNinthBonfireAfterRest = Boolean(prefs.seenNinthBonfireAfterRest);
    this.seenTenthBonfire = Boolean(prefs.seenTenthBonfire);
    this.seenTenthBonfireAfterRest = Boolean(prefs.seenTenthBonfireAfterRest);
    this.seenFirstReviveWithFilik = prefs.seenFirstReviveWithFilik;
    this.seenFirstRevive = prefs.seenFirstRevive;
    this.seenFirstFork = prefs.seenFirstFork;
    this.immersiveMode = Boolean(prefs.immersiveMode);
    this.effects.immersiveMode = this.immersiveMode;
    if (this.dom.chkImmersive) {
      this.dom.chkImmersive.checked = this.immersiveMode;
    }
    if (prefs.muted) {
      this.audio.muted = true;
      this.dom.btnMute?.classList.add('muted');
    }

    const resumed = this._restoreProgress();

    this.menu.updateHud(this.player);
    this.controls.setEnabled(false);

    // Fixed PointLight pool keeps NUM_POINT_LIGHTS strictly constant (zero mid-game shader recompiles)
    this.lightPool = new PointLightPool(this.scene, 8);
    // Pre-populate 6 goblin pool slots so Level 21+ packs never construct rigs mid-run
    this.levelDirector.prewarmPools(6);

    // Pre-compile shaders and run one off-reveal render pass covering all models, props, and biomes
    await prewarmSceneAssets({
      renderer: this.renderer,
      scene: this.scene,
      camera: this.camera,
      textures: this.textures,
      world: this.world,
    });

    this.dom.introFade?.classList.add('fade-out');
    await this.onBeforeRevealTitle?.();
    window.setTimeout(() => {
      this.dom.loadingOverlay?.classList.add('loaded');
    }, 180);

    this.running = true;
    this.clock.start();
    this._loop();

    const hasBonfireSave = resumed && Boolean(this.bonfireCheckpoint || this.fireCount > 0);
    if (hasBonfireSave) {
      this.dom.btnContinue?.classList.remove('hidden');
      if (this.dom.continueDesc) {
        this.dom.continueDesc.textContent = `${formatOrdinal(this.fireCount || 1)} fire`;
      }
    } else {
      this.dom.btnContinue?.classList.add('hidden');
    }

    if (!this.dom.titleScreen) {
      this._startGameFlow(hasBonfireSave);
    } else {
      this.audio.playTheme();
    }
  }

  _startGameFlow(isContinue) {
    this.dom.titleScreen?.classList.add('dismissed');
    this.audio.playSuspense();
    if (this.rainLevelsRemaining > 0) {
      this.audio.playRain();
    } else {
      this.audio.stopRain();
    }

    if (isContinue) {
      this.player.refreshLantern();
      this._saveProgress();
    }

    if (isContinue && this.fireCount >= CASTLE.betaEndFireNumber) {
      window.setTimeout(() => {
        this._openBetaEndModal();
      }, 650);
    } else if (isContinue || this.seenIntro) {
      window.setTimeout(() => {
        this.controls.setEnabled(true);
        if (isContinue && this.fireCount > 0) {
          this.showToast(`Resumed · ${formatOrdinal(this.fireCount)} fire`, 1.8);
        } else if (isContinue && this.level > 1) {
          this.showToast(`Resumed · Level ${this.level}`, 1.8);
        } else if (!isContinue) {
          this.showToast('Into the Mist', 1.35);
        }
      }, 1150);
    } else {
      window.setTimeout(() => {
        this.dialogue.play('intro', () => {
          this.seenIntro = true;
          this._savePrefs();
          this._saveProgress();
          this.controls.setEnabled(true);
        });
      }, 1300);
    }
  }

  _ensureFilikCompanion(x = null, z = null) {
    if (!this.filik) {
      this.filik = new Filik(this.textures);
      this.filik.onShootArrow = (filik, angle) => {
        if (!this.player.alive) return;
        const spawnX = filik.x + Math.sin(angle) * 0.52;
        const spawnZ = filik.z + Math.cos(angle) * 0.52;
        const arrow = new Arrow(spawnX, spawnZ, angle, {
          owner: 'ally',
          speed: FILIK.arrowSpeed,
          maxDist: FILIK.arrowMaxDist,
          damage: FILIK.arrowDamage,
        });
        this.scene.add(arrow.mesh);
        this.arrows.push(arrow);
        this.audio.playSwordSwing(1);
      };
      this.scene.add(this.filik.model.root);
    }
    const targetX = x ?? this.player.x + FILIK.followOffsetX;
    const targetZ = z ?? this.player.z + FILIK.followOffsetZ;
    this.filik.resetAt(targetX, targetZ, this.player.facing);
  }

  _removeFilikCompanion() {
    if (!this.filik) return;
    if (this.filik.model?.root) {
      this.scene.remove(this.filik.model.root);
    }
    this.filik.dispose();
    this.filik = null;
  }

  _ensureOriannaCompanion(x = null, z = null) {
    if (!this.orianna) {
      this.orianna = new Orianna(this.textures);
      this.scene.add(this.orianna.model.root);
    }
    this.orianna.setJoined(true);
    const targetX = x ?? this.player.x + ORIANNA.followOffsetX;
    const targetZ = z ?? this.player.z + ORIANNA.followOffsetZ;
    this.orianna.resetAt(targetX, targetZ, this.player.facing);
  }

  _removeOriannaCompanion() {
    if (!this.orianna) return;
    if (this.orianna.model?.root) {
      this.scene.remove(this.orianna.model.root);
    }
    this.orianna.dispose();
    this.orianna = null;
  }

  _rescueCompanionIfTooFar(companion, offsetX, offsetZ, maxDist, obstacles, backLimitZ) {
    if (!companion || !companion.alive || !this.player?.alive) return false;
    const dist = Math.hypot(companion.x - this.player.x, companion.z - this.player.z);
    if (dist <= maxDist) return false;

    const halfW = this.levelDirector.getWalkHalfWidthAtZ(this.player.z);
    const targetX = Math.max(-halfW + 0.8, Math.min(halfW - 0.8, this.player.x + offsetX));
    const targetZ = this.player.z + offsetZ;
    companion.resetAt(targetX, targetZ, this.player.facing);
    resolveWorldBounds(
      companion,
      obstacles,
      this.levelDirector.getWalkHalfWidthAtZ(companion.z),
      this.forwardLimitZ,
      backLimitZ + 4.0
    );
    companion.syncTransform();
    return true;
  }

  _clearPlayerShield(immediate = true) {
    this.playerShieldHp = 0;
    this.playerShieldTimer = 0;
    this.effects?.clearMagicShield?.(immediate);
  }

  _absorbWithPlayerShield(amount) {
    if (this.playerShieldHp <= 0 || amount <= 0) return amount;
    const absorbed = Math.min(this.playerShieldHp, amount);
    this.playerShieldHp = Math.max(0, this.playerShieldHp - absorbed);
    const remaining = amount - absorbed;

    const rect = this.dom.frame?.getBoundingClientRect();
    if (this.playerShieldHp <= 0) {
      this.playerShieldTimer = 0;
      this.effects?.breakMagicShield?.(this.player);
      if (rect) {
        this.effects?.spawnFloatingText?.(
          this.camera,
          rect,
          this.player.x,
          2.08,
          this.player.z,
          'SHIELD BREAK',
          'callout'
        );
      }
    } else {
      this.effects?.triggerMagicShieldHit?.();
      if (rect) {
        this.effects?.spawnFloatingText?.(
          this.camera,
          rect,
          this.player.x,
          2.08,
          this.player.z,
          `SHIELD -${Math.round(absorbed)}`,
          'callout'
        );
      }
    }
    return remaining;
  }

  _maybeTriggerOriannaSupport() {
    if (!this.oriannaJoined || !this.orianna || !this.player?.alive) return false;
    if (Math.random() >= ORIANNA.supportChance) return false;

    const rect = this.dom.frame?.getBoundingClientRect();
    if (Math.random() < 0.5) {
      // Magic Shield (30 HP, auto-expires after 4s)
      this.playerShieldHp = Math.max(this.playerShieldHp, ORIANNA.shieldHp);
      this.playerShieldTimer = ORIANNA.shieldDuration;
      this.effects?.spawnMagicShield?.(this.player, ORIANNA.shieldDuration);
      this.orianna.triggerCast(1.1);
      if (rect) {
        this.effects?.spawnFloatingText?.(
          this.camera,
          rect,
          this.player.x,
          2.22,
          this.player.z,
          `SHIELD +${ORIANNA.shieldHp}`,
          'callout'
        );
      }
      return 'shield';
    }

    // Small Healing (20 HP)
    const before = this.player.hp;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + ORIANNA.healHp);
    const actualHeal = Math.round(this.player.hp - before);
    this.effects?.spawnHealEffect?.(this.player);
    this.orianna.triggerCast(1.1);
    if (rect && actualHeal > 0) {
      this.effects?.spawnFloatingText?.(
        this.camera,
        rect,
        this.player.x,
        2.22,
        this.player.z,
        `+${actualHeal} HP`,
        'heal'
      );
    }
    this.menu.updateHud(this.player);
    return 'heal';
  }

  _savePrefs() {
    writePrefs({
      muted: this.audio.muted,
      immersiveMode: this.immersiveMode,
      hasDiedOnce: this.hasDiedOnce,
      seenIntro: this.seenIntro,
      seenFirstClear: this.seenFirstClear,
      seenFirstBonfire: this.seenFirstBonfire,
      seenSecondBonfire: this.seenSecondBonfire,
      seenSecondBonfireAfterRest: this.seenSecondBonfireAfterRest,
      seenThirdBonfire: this.seenThirdBonfire,
      seenThirdBonfireAfterRest: this.seenThirdBonfireAfterRest,
      seenFourthBonfire: this.seenFourthBonfire,
      seenFourthBonfireAfterRest: this.seenFourthBonfireAfterRest,
      seenFifthBonfire: this.seenFifthBonfire,
      seenFifthBonfireAfterRest: this.seenFifthBonfireAfterRest,
      seenSixthBonfire: this.seenSixthBonfire,
      seenSixthBonfireAfterRest: this.seenSixthBonfireAfterRest,
      seenSeventhBonfire: this.seenSeventhBonfire,
      seenSeventhBonfireAfterRest: this.seenSeventhBonfireAfterRest,
      seenEighthBonfire: this.seenEighthBonfire,
      seenEighthBonfireAfterRest: this.seenEighthBonfireAfterRest,
      seenNinthBonfire: this.seenNinthBonfire,
      seenNinthBonfireAfterRest: this.seenNinthBonfireAfterRest,
      seenTenthBonfire: this.seenTenthBonfire,
      seenTenthBonfireAfterRest: this.seenTenthBonfireAfterRest,
      seenFirstReviveWithFilik: this.seenFirstReviveWithFilik,
      seenFirstRevive: this.seenFirstRevive,
      seenFirstFork: this.seenFirstFork,
    });
  }

  _saveProgress() {
    if (!this.player || !this.player.alive) return;
    writeSave({
      level: this.level,
      fireCount: this.fireCount,
      hp: Math.round(this.player.hp),
      lanternTimer: this.player.lanternTimer,
      rainLevelsRemaining: this.rainLevelsRemaining || 0,
      boons: { ...this.player.boons },
      equipment: cloneEquipment(this.player.equipment),
      diaryEntries: this.diaryEntries,
      interactedBodyIds: Array.from(this.interactedBodyIds),
      seenFirstBonfire: this.seenFirstBonfire,
      seenSecondBonfire: this.seenSecondBonfire,
      seenSecondBonfireAfterRest: this.seenSecondBonfireAfterRest,
      seenThirdBonfire: this.seenThirdBonfire,
      seenThirdBonfireAfterRest: this.seenThirdBonfireAfterRest,
      seenFourthBonfire: this.seenFourthBonfire,
      seenFourthBonfireAfterRest: this.seenFourthBonfireAfterRest,
      seenFifthBonfire: this.seenFifthBonfire,
      seenFifthBonfireAfterRest: this.seenFifthBonfireAfterRest,
      seenSixthBonfire: this.seenSixthBonfire,
      seenSixthBonfireAfterRest: this.seenSixthBonfireAfterRest,
      seenSeventhBonfire: this.seenSeventhBonfire,
      seenSeventhBonfireAfterRest: this.seenSeventhBonfireAfterRest,
      seenEighthBonfire: this.seenEighthBonfire,
      seenEighthBonfireAfterRest: this.seenEighthBonfireAfterRest,
      seenNinthBonfire: this.seenNinthBonfire,
      seenNinthBonfireAfterRest: this.seenNinthBonfireAfterRest,
      seenTenthBonfire: this.seenTenthBonfire,
      seenTenthBonfireAfterRest: this.seenTenthBonfireAfterRest,
      seenFirstReviveWithFilik: this.seenFirstReviveWithFilik,
      filikJoined: this.filikJoined,
      oriannaJoined: this.oriannaJoined,
      seenIntro: this.seenIntro,
      seenFirstClear: this.seenFirstClear,
      seenFirstRevive: this.seenFirstRevive,
      seenFirstFork: this.seenFirstFork,
      bonfireCheckpoint: this.bonfireCheckpoint,
    });
  }

  _restoreProgress() {
    const saved = loadSave();
    if (!saved) return false;

    if (typeof saved.lanternTimer === 'number' && Number.isFinite(saved.lanternTimer)) {
      this.player.lanternTimer = Math.max(0, Math.min(PLAYER.lanternDuration, saved.lanternTimer));
    }

    if (typeof saved.rainLevelsRemaining === 'number' && Number.isFinite(saved.rainLevelsRemaining)) {
      const insideCastle = this.world?.biome === 'castle_interior' || this.level >= CASTLE.interiorStartLevel;
      this.rainLevelsRemaining = insideCastle ? 0 : Math.max(0, Math.floor(saved.rainLevelsRemaining));
      this.world.setRaining(this.rainLevelsRemaining > 0);
    }

    if (saved.boons && typeof saved.boons === 'object') {
      for (const boon of BOON_POOL) {
        const val = Number(saved.boons[boon.id]);
        if (Number.isFinite(val) && val >= 0) {
          this.player.boons[boon.id] = Math.min(boon.max, Math.floor(val));
        }
      }
    }

    this.player.equipment = sanitizeEquipment(saved.equipment);

    this.interactedBodyIds = new Set(
      Array.isArray(saved.interactedBodyIds)
        ? saved.interactedBodyIds.filter((id) => typeof id === 'string' && VALID_FALLEN_IDS.has(id))
        : []
    );

    if (Array.isArray(saved.diaryEntries)) {
      this.diaryEntries = saved.diaryEntries.filter(
        (e) => e && typeof e.title === 'string' && Array.isArray(e.bullets)
      );
      if (this.diaryEntries.length > 0) {
        this.dom.btnDiary?.classList.remove('hidden');
      }
    }

    const savedFireCount =
      typeof saved.fireCount === 'number' && Number.isFinite(saved.fireCount)
        ? Math.max(0, Math.floor(saved.fireCount))
        : 0;
    this.fireCount = Math.max(savedFireCount, this.diaryEntries.length);
    this.level = this.fireCount > 0 ? this.fireCount * WORLD.bonfireEvery + 1 : 1;
    this.levelState = 'travel';
    this.levelTriggerZ = WORLD.firstTriggerZ;
    this.player.hp =
      this.fireCount > 0
        ? this.player.maxHp
        : Math.max(1, Math.min(this.player.maxHp, saved.hp));

    const restoredBiome = this._getBiomeForLevel(this.level);
    if (restoredBiome === 'castle_interior') {
      this.rainLevelsRemaining = 0;
      this.world.setRaining(false);
    }
    if (restoredBiome !== 'forest') {
      this.world.setBiome(restoredBiome);
    }

    if (this.fireCount > 0 || this.diaryEntries.length > 0) {
      this.levelDirector.spawnReviveBonfire(
        1.6,
        1.2,
        this.diaryEntries.length === 3 || this.fireCount === 3
      );
    }

    this.seenFirstBonfire = this.seenFirstBonfire || Boolean(saved.seenFirstBonfire);
    this.seenSecondBonfire = this.seenSecondBonfire || Boolean(saved.seenSecondBonfire);
    this.seenSecondBonfireAfterRest =
      this.seenSecondBonfireAfterRest || Boolean(saved.seenSecondBonfireAfterRest);
    this.seenThirdBonfire = this.seenThirdBonfire || Boolean(saved.seenThirdBonfire);
    this.seenThirdBonfireAfterRest =
      this.seenThirdBonfireAfterRest || Boolean(saved.seenThirdBonfireAfterRest);
    this.seenFourthBonfire = this.seenFourthBonfire || Boolean(saved.seenFourthBonfire);
    this.seenFourthBonfireAfterRest =
      this.seenFourthBonfireAfterRest || Boolean(saved.seenFourthBonfireAfterRest);
    this.seenFifthBonfire = this.seenFifthBonfire || Boolean(saved.seenFifthBonfire);
    this.seenFifthBonfireAfterRest =
      this.seenFifthBonfireAfterRest || Boolean(saved.seenFifthBonfireAfterRest);
    this.seenSixthBonfire = this.seenSixthBonfire || Boolean(saved.seenSixthBonfire);
    this.seenSixthBonfireAfterRest =
      this.seenSixthBonfireAfterRest || Boolean(saved.seenSixthBonfireAfterRest);
    this.seenSeventhBonfire = this.seenSeventhBonfire || Boolean(saved.seenSeventhBonfire);
    this.seenSeventhBonfireAfterRest =
      this.seenSeventhBonfireAfterRest || Boolean(saved.seenSeventhBonfireAfterRest);
    this.seenEighthBonfire = this.seenEighthBonfire || Boolean(saved.seenEighthBonfire);
    this.seenEighthBonfireAfterRest =
      this.seenEighthBonfireAfterRest || Boolean(saved.seenEighthBonfireAfterRest);
    this.seenNinthBonfire = this.seenNinthBonfire || Boolean(saved.seenNinthBonfire);
    this.seenNinthBonfireAfterRest =
      this.seenNinthBonfireAfterRest || Boolean(saved.seenNinthBonfireAfterRest);
    this.seenTenthBonfire = this.seenTenthBonfire || Boolean(saved.seenTenthBonfire);
    this.seenTenthBonfireAfterRest =
      this.seenTenthBonfireAfterRest || Boolean(saved.seenTenthBonfireAfterRest);
    this.seenFirstReviveWithFilik =
      this.seenFirstReviveWithFilik || Boolean(saved.seenFirstReviveWithFilik);
    this.filikJoined = Boolean(saved.filikJoined) || this.fireCount >= 5;
    if (this.filikJoined) {
      this._ensureFilikCompanion();
    }
    this.oriannaJoined = Boolean(saved.oriannaJoined) || this.fireCount >= 8;
    if (this.oriannaJoined) {
      this._ensureOriannaCompanion();
    }
    this.seenIntro = this.seenIntro || Boolean(saved.seenIntro);
    this.seenFirstClear = this.seenFirstClear || Boolean(saved.seenFirstClear);
    this.seenFirstRevive = this.seenFirstRevive || Boolean(saved.seenFirstRevive);
    this.seenFirstFork = this.seenFirstFork || Boolean(saved.seenFirstFork);
    if (saved.bonfireCheckpoint && typeof saved.bonfireCheckpoint === 'object') {
      this.bonfireCheckpoint = saved.bonfireCheckpoint;
    }
    return true;
  }

  _bindPersistence() {
    window.addEventListener('pagehide', () => this._saveProgress());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this._saveProgress();
      }
    });
  }

  _resumeAfterDiary() {
    if (this._pendingBetaEnd) {
      this._pendingBetaEnd = false;
      this._openBetaEndModal();
    } else {
      this.controls.setEnabled(true);
    }
  }

  _openBetaEndModal() {
    this.controls.setEnabled(false);
    this.dom.betaEndMenu?.classList.remove('hidden');
  }

  _returnToTitleFromBeta() {
    if (!this.dom.betaEndMenu || this.dom.betaEndMenu.classList.contains('hidden')) {
      return;
    }

    const showTitle = () => {
      this.dom.betaEndMenu?.classList.add('hidden');
      if (this.fireCount > 0) {
        this.dom.btnContinue?.classList.remove('hidden');
        if (this.dom.continueDesc) {
          this.dom.continueDesc.textContent = `${formatOrdinal(this.fireCount)} fire`;
        }
      }
      this.dom.titleScreen?.classList.remove('dismissed');
      this.controls.setEnabled(false);
      this.audio.playTheme();
      this.dom.introFade?.classList.add('fade-out');
    };

    if (this.dom.introFade) {
      this.dom.introFade.classList.remove('fade-out');
      window.setTimeout(showTitle, 460);
    } else {
      showTitle();
    }
  }

  _openStatusMenu() {
    if (this.statusMenuOpen) {
      this._closeStatusMenu();
      return;
    }
    if (!this.player || !this.player.alive) return;
    if (
      this.pendingChestLoot ||
      this.pendingBonfire ||
      this.menu.isBlockingModalOpen(this.dialogue.isActive)
    ) {
      return;
    }
    if (this.menu.openStatusMenu(this.player, this.controls)) {
      this.statusMenuOpen = true;
      this.audio.playMenuOpen();
    }
  }

  _closeStatusMenu() {
    this.statusMenuOpen = false;
    this.menu.closeStatusMenu(this.controls);
  }

  _getBiomeForLevel(level) {
    if (level >= CASTLE.interiorStartLevel) return 'castle_interior';
    if (level >= CASTLE.townStartLevel) return 'castle_town';
    return 'forest';
  }

  _isTownActive() {
    return this.world?.biome === 'castle_town' || this.world?.townStartChunk !== null;
  }

  _syncDebugImmortalButton() {
    const btn = this.dom.btnDebugImmortal;
    if (!btn) return;
    btn.classList.toggle('is-on', this.immortalMode);
    btn.setAttribute('aria-pressed', this.immortalMode ? 'true' : 'false');
    btn.textContent = `Immortal Mode: ${this.immortalMode ? 'ON' : 'OFF'}`;
  }

  _syncDebugOneHitButton() {
    const btn = this.dom.btnDebugOneHit;
    if (!btn) return;
    btn.classList.toggle('is-on', this.oneHitKill);
    btn.setAttribute('aria-pressed', this.oneHitKill ? 'true' : 'false');
    btn.textContent = `One-Hit Kill: ${this.oneHitKill ? 'ON' : 'OFF'}`;
  }

  _getNextLevelToGenerate() {
    if (this._pendingNextLevel != null) return this._pendingNextLevel;
    return this.levelState === 'travel' ? this.level : this.level + 1;
  }

  _openDebugLevelMenu() {
    if (this.debugLevelOpen) {
      this._closeDebugLevelMenu();
      return;
    }
    const menu = this.dom.debugLevelMenu;
    const input = this.dom.debugLevelInput;
    if (!menu || !input) return;

    this._debugLevelPrevControlsEnabled = this.controls.enabled;
    this.controls.setEnabled(false);
    this.debugLevelOpen = true;

    const nextLv = this._getNextLevelToGenerate();
    input.value = String(nextLv);
    if (this.dom.debugLevelInfo) {
      this.dom.debugLevelInfo.textContent = `Current: Lv ${this.level} (${this.levelState})`;
    }
    this._syncDebugImmortalButton();
    this._syncDebugOneHitButton();
    menu.classList.remove('hidden');
    window.setTimeout(() => {
      input.focus();
      input.select();
    }, 30);
  }

  _closeDebugLevelMenu() {
    if (!this.debugLevelOpen) return;
    this.debugLevelOpen = false;
    this.dom.debugLevelMenu?.classList.add('hidden');
    if (this.player?.alive && !this.menu.isBlockingModalOpen(this.dialogue.isActive) && !this.statusMenuOpen && !this.pendingChestLoot) {
      this.controls.setEnabled(this._debugLevelPrevControlsEnabled);
    }
  }

  _applyDebugLevel() {
    const raw = Number(this.dom.debugLevelInput?.value);
    if (!Number.isFinite(raw) || raw < 1) {
      this._closeDebugLevelMenu();
      return;
    }
    const target = Math.max(1, Math.floor(raw));
    if (this.levelState === 'travel') {
      this.level = target;
      this._pendingNextLevel = null;
    } else {
      this._pendingNextLevel = target;
    }
    this.showToast(`Next level · Lv ${target}`, 1.8);
    this._closeDebugLevelMenu();
  }

  _finishBonfireStop(healFraction, toastMsg, learnedText = 'to rest by the flame') {
    const b = this.pendingBonfire;
    this.pendingBonfire = null;
    this.dom.bonfireMenu?.classList.add('hidden');
    this.dom.boonMenu?.classList.add('hidden');
    this.controls.setEnabled(false);

    const fireNumber = getFireNumberForLevel(this.level, WORLD.bonfireEvery);
    const expectedLevel = getExpectedFireLevel(fireNumber, WORLD.bonfireEvery);
    if (this.level !== expectedLevel) {
      console.warn(
        `[Diary] Level mismatch for ${formatOrdinal(fireNumber)} fire: expected Lv ${expectedLevel}, got Lv ${this.level}`
      );
    }

    const expectedTitle = `${formatOrdinal(fireNumber)} fire:`;
    const newEntry = buildDiaryEntry(fireNumber, learnedText, expectedLevel);
    const existingIdx = this.diaryEntries.findIndex(
      (e) => e.fireNumber === fireNumber || e.title === expectedTitle
    );
    if (existingIdx >= 0) {
      this.diaryEntries[existingIdx] = newEntry;
    } else {
      this.diaryEntries.push(newEntry);
      this.diaryEntries.sort((a, b) => (a.fireNumber ?? 0) - (b.fireNumber ?? 0));
    }
    this.fireCount = Math.max(this.fireCount, fireNumber);

    if (fireNumber === 2 && !this.seenSecondBonfireAfterRest) {
      this.seenSecondBonfireAfterRest = true;
      this._savePrefs();
      this._pendingAfterRestDialogue = 'secondBonfireAfterRest';
    } else if (fireNumber === 3 && !this.seenThirdBonfireAfterRest) {
      this.seenThirdBonfireAfterRest = true;
      this._savePrefs();
      this._pendingAfterRestDialogue = 'thirdBonfireAfterRest';
    } else if (fireNumber === 4 && !this.seenFourthBonfireAfterRest) {
      this.seenFourthBonfireAfterRest = true;
      this._savePrefs();
      this._pendingAfterRestDialogue = 'fourthBonfireAfterRest';
    } else if (fireNumber === 5) {
      if (!this.seenFifthBonfireAfterRest) {
        this.seenFifthBonfireAfterRest = true;
        this._savePrefs();
        this._pendingAfterRestDialogue = 'fifthBonfireAfterRest';
      }
      if (!this.filikJoined) {
        this._pendingFilikJoin = true;
      }
    } else if (fireNumber === 6) {
      if (!this.seenSixthBonfireAfterRest) {
        this.seenSixthBonfireAfterRest = true;
        this._savePrefs();
        this._pendingAfterRestDialogue = 'sixthBonfireAfterRest';
      }
    } else if (fireNumber === 7) {
      if (!this.seenSeventhBonfireAfterRest) {
        this.seenSeventhBonfireAfterRest = true;
        this._savePrefs();
        this._pendingAfterRestDialogue = 'seventhBonfireAfterRest';
      }
    } else if (fireNumber === 8) {
      if (!this.seenEighthBonfireAfterRest) {
        this.seenEighthBonfireAfterRest = true;
        this._savePrefs();
        this._pendingAfterRestDialogue = 'eighthBonfireAfterRest';
      }
      if (!this.oriannaJoined) {
        this._pendingOriannaJoin = true;
      }
    } else if (fireNumber === 9) {
      if (!this.seenNinthBonfireAfterRest) {
        this.seenNinthBonfireAfterRest = true;
        this._savePrefs();
        this._pendingAfterRestDialogue = 'ninthBonfireAfterRest';
      }
    } else if (fireNumber === 10) {
      if (!this.seenTenthBonfireAfterRest) {
        this.seenTenthBonfireAfterRest = true;
        this._savePrefs();
        this._pendingAfterRestDialogue = 'tenthBonfireAfterRest';
      }
    }

    if (fireNumber === CASTLE.betaEndFireNumber || this.fireCount >= CASTLE.betaEndFireNumber) {
      this._pendingBetaEnd = true;
    }

    const applyAndFadeIn = () => {
      if (healFraction > 0) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * healFraction);
      }
      this.player.energy = this.player.maxEnergy;
      this.player.refreshLantern();

      if (this._pendingFilikJoin) {
        this._pendingFilikJoin = false;
        b?.removeFilik();
        this.filikJoined = true;
        this._ensureFilikCompanion();
      }

      if (this._pendingOriannaJoin) {
        this._pendingOriannaJoin = false;
        this.levelDirector.removeOrianna();
        this.oriannaJoined = true;
        this._ensureOriannaCompanion();
        this.orianna?.triggerCast(1.1);
        this.effects?.spawnHealEffect?.(this.player);
      }

      this.level += 1;
      this.levelState = 'travel';
      const nextBiome = this._getBiomeForLevel(this.level);
      const needsHardBiomeReset =
        nextBiome !== this.world.biome &&
        !(nextBiome === 'castle_town' && this.world.biome === 'forest');
      if (nextBiome === 'castle_town' && this.world.biome === 'forest') {
        // Seamless 70 -> 71: queue castle_town rubble immediately after bridge/gate (zero grass, no fade)
        this.world.startTownAhead?.(b?.townStartZ ?? b?.gateZ ?? (b ? b.z - 7.5 : null));
      }
      if (needsHardBiomeReset) {
        this.levelDirector.clearAll();
        this._clearArrows();
        this._puddleState.clear();
        this._bushState.clear();
        if (nextBiome === 'castle_interior') {
          this.rainLevelsRemaining = 0;
          this.world.setRaining(false);
          this.audio.stopRain();
        }
        this.player.x = 0;
        this.player.z = 0;
        this.player.vx = 0;
        this.player.vz = 0;
        this.player.facing = 0;
        this.player.syncTransform();
        if (this.filikJoined && this.filik) {
          this.filik.resetAt(FILIK.followOffsetX, FILIK.followOffsetZ, this.player.facing);
        }
        if (this.oriannaJoined && this.orianna) {
          this.orianna.resetAt(ORIANNA.followOffsetX, ORIANNA.followOffsetZ, this.player.facing);
        }
        this.progressZ = 0;
        this.forwardLimitZ = -Infinity;
        this.camTarget.set(0, 0.8, CAMERA.lookAheadZ);
        this.camPos.set(0, CAMERA.offsetY, CAMERA.offsetZ + CAMERA.lookAheadZ);
        this.world.reset(Date.now() & 0xffffffff, { biome: nextBiome });
        this.world.update(0, this.elapsed, this.camTarget, this.player, this.player.getLanternFraction());
        this._syncAtmosphere();
        this.levelTriggerZ = WORLD.firstTriggerZ;
      } else {
        this.levelTriggerZ = Math.min(this.progressZ, b ? b.z : this.progressZ) - WORLD.levelGap;
      }
      this.bonfireCheckpoint = {
        level: this.level,
        boons: { ...this.player.boons },
        equipment: cloneEquipment(this.player.equipment),
        diaryEntries: this.diaryEntries.map((e) => ({
          fireNumber: e.fireNumber,
          level: e.level,
          title: e.title,
          bullets: [...e.bullets],
        })),
        seenFirstBonfire: this.seenFirstBonfire,
        seenSecondBonfire: this.seenSecondBonfire,
        seenSecondBonfireAfterRest: this.seenSecondBonfireAfterRest,
        seenThirdBonfire: this.seenThirdBonfire,
        seenThirdBonfireAfterRest: this.seenThirdBonfireAfterRest,
        seenFourthBonfire: this.seenFourthBonfire,
        seenFourthBonfireAfterRest: this.seenFourthBonfireAfterRest,
        seenFifthBonfire: this.seenFifthBonfire,
        seenFifthBonfireAfterRest: this.seenFifthBonfireAfterRest,
        seenSixthBonfire: this.seenSixthBonfire,
        seenSixthBonfireAfterRest: this.seenSixthBonfireAfterRest,
        seenSeventhBonfire: this.seenSeventhBonfire,
        seenSeventhBonfireAfterRest: this.seenSeventhBonfireAfterRest,
        seenEighthBonfire: this.seenEighthBonfire,
        seenEighthBonfireAfterRest: this.seenEighthBonfireAfterRest,
        seenNinthBonfire: this.seenNinthBonfire,
        seenNinthBonfireAfterRest: this.seenNinthBonfireAfterRest,
        seenTenthBonfire: this.seenTenthBonfire,
        seenTenthBonfireAfterRest: this.seenTenthBonfireAfterRest,
        seenFirstReviveWithFilik: this.seenFirstReviveWithFilik,
        filikJoined: this.filikJoined,
        oriannaJoined: this.oriannaJoined,
        seenIntro: this.seenIntro,
      };
      this.showToast(toastMsg, 2.2);
      this.menu.updateHud(this.player);
      this._saveProgress();

      this.dom.introFade?.classList.add('fade-out');
      window.setTimeout(() => {
        const openDiary = () => {
          this.audio.playMenuOpen();
          this.menu.openDiaryMenu(this.diaryEntries, this.controls, () => this._resumeAfterDiary());
        };
        const afterScene = this._pendingAfterRestDialogue;
        this._pendingAfterRestDialogue = null;
        if (afterScene) {
          this.dialogue.play(afterScene, openDiary);
        } else {
          openDiary();
        }
      }, 650);
    };

    if (this.dom.introFade) {
      this.dom.introFade.classList.remove('fade-out');
      window.setTimeout(applyAndFadeIn, 660);
    } else {
      applyAndFadeIn();
    }
  }

  _wirePlayerHooks() {
    const handleEnemyHit = (enemy, dmg, isCrit, killed, _extraKb, meta = {}) => {
      const isInstantKill = Boolean(meta.isInstantKill);
      const isPhantom = Boolean(meta.isPhantom);
      const stunned = Boolean(meta.stunned);

      this.audio.playHit(isCrit || isInstantKill);
      this.hitstopTimer = Math.max(
        this.hitstopTimer,
        isInstantKill ? 0.065 : isCrit ? 0.055 : isPhantom ? 0.022 : 0.034
      );
      this.shakeIntensity = Math.max(
        this.shakeIntensity,
        isInstantKill ? 0.42 : isCrit ? 0.34 : isPhantom ? 0.14 : 0.18
      );

      // Unarmored goblins bleed liquid blood only; armored goblins spray blood + metallic sparks.
      const dirX = enemy.x - this.player.x;
      const dirZ = enemy.z - this.player.z;
      const isHeavy = isCrit || isInstantKill;
      const isTroll = enemy.kind === 'troll';
      this.effects.spawnBlood(enemy.x, isTroll ? 1.32 : 0.88, enemy.z, {
        count: isInstantKill ? 18 : isCrit ? 15 : isPhantom ? 9 : 11,
        speed: isHeavy ? 4.4 : 3.5,
        spreadY: isHeavy ? 3.5 : 2.7,
        dirX,
        dirZ,
        arcSpread: isHeavy ? 2.1 : 1.5,
        stainChance: isHeavy ? 0.28 : 0.18,
        stainScale: isHeavy ? 0.95 : 0.75,
      });
      if (enemy.variant === 'armored') {
        this.effects.spawnSparks(enemy.x, 0.95, enemy.z, {
          count: isHeavy ? 10 : 7,
          speed: isHeavy ? 6.2 : 5.4,
          spreadY: 2.8,
          flashIntensity: isHeavy ? 2.0 : 1.5,
          flareScale: isHeavy ? 0.56 : 0.46,
        });
      }

      const rect = this.dom.frame.getBoundingClientRect();
      this.effects.spawnFloatingText(
        this.camera,
        rect,
        enemy.x,
        isTroll ? 2.45 : 1.65,
        enemy.z,
        isInstantKill ? 'EXECUTE!' : isCrit ? `${dmg}!` : `${dmg}`,
        isInstantKill || isCrit ? 'crit' : 'enemy'
      );

      if (stunned) {
        this.audio.playStun();
        this.effects.spawnFloatingText(
          this.camera,
          rect,
          enemy.x,
          isTroll ? 2.85 : 2.05,
          enemy.z,
          'STUNNED',
          'callout'
        );
      }

      if (killed) {
        this.onEnemyDefeated(enemy);
      }
    };

    this.player.onSwingStart = (swingDirection) => {
      this.audio.playSwordSwing(swingDirection);
    };

    this.player.onSwingHitFrame = (player) => {
      // Check clash right before applying sword damage so simultaneous frames always clash first
      for (const enemy of this.enemies) {
        if (checkSwordClash(player, enemy)) {
          this._handleSwordClash(enemy);
          return;
        }
      }
      resolvePlayerSwordSwing(player, this.enemies, {
        onEnemyDeflect: (enemy) => {
          this.player.consumeEnergy?.(
            enemy.variant === 'eliteArmored' ? CLASH.eliteStaminaCost : CLASH.staminaCost
          );
          if (enemy.variant === 'eliteArmored') {
            this.audio.playSwordClash();
          } else {
            this.audio.playShieldBlock();
          }
          this.hitstopTimer = 0.036;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.2);

          const midX = (player.x + enemy.x) * 0.5;
          const midZ = (player.z + enemy.z) * 0.5;
          this.effects.spawnClashSparks(midX, 0.95, midZ);

          const rect = this.dom.frame.getBoundingClientRect();
          this.effects.spawnFloatingText(this.camera, rect, enemy.x, 1.85, enemy.z, 'BLOCKED', 'callout');
        },
        onEnemyHit: handleEnemyHit,
      });
    };

    // Rank 5 Sword Phantom skill: delayed spectral 2nd slash after player attack
    this.player.onPhantomSlash = (player, direction, damageMult) => {
      this.audio.playSwordSwing(direction);
      this.effects.spawnPhantomSlash(player.x, player.z, player.facing, direction);
      resolvePlayerSwordSwing(
        player,
        this.enemies,
        { onEnemyHit: handleEnemyHit },
        { damageMultiplier: damageMult, isPhantom: true }
      );
    };

    this.player.onDashStart = (x, z) => {
      this.audio.playDash();
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.1);
      this.effects.spawnBurst(x, 0.2, z, 0x8f8375, 7, 3.2, 1.5);
    };

    this.player.onDashGhost = (x, z, facing) => {
      this.effects.spawnDashGhost(x, z, facing, 0x9c3330);
    };

    this.player.onEnergyEmpty = () => {
      this.menu.flashEnergyEmpty();
    };
  }

  _buildEnemyAttackHooks(attacker, { hitShake = 0.38, hitstop = 0.04 } = {}) {
    return {
      onPlayerDodged: (player) => {
        const rect = this.dom.frame.getBoundingClientRect();
        this.effects.spawnFloatingText(this.camera, rect, player.x, 1.9, player.z, 'Dodge', 'callout');
      },
      onPlayerBlocked: (player, enemy) => {
        player.iFrameTimer = Math.max(player.iFrameTimer, 0.22);
        this.audio.playSwordClash();
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.16);
        const midX = (player.x + enemy.x) * 0.5;
        const midZ = (player.z + enemy.z) * 0.5;
        this.effects.spawnClashSparks(midX, 0.95, midZ);
        const rect = this.dom.frame.getBoundingClientRect();
        this.effects.spawnFloatingText(this.camera, rect, player.x, 1.95, player.z, 'BLOCKED', 'callout');
      },
      onPlayerHit: (player, dmg, killed) => {
        this.audio.playPlayerHurt();
        this.hitstopTimer = Math.max(this.hitstopTimer, hitstop);
        this.shakeIntensity = Math.max(this.shakeIntensity, hitShake);
        this.effects.spawnBlood(player.x, 0.95, player.z, {
          count: 13,
          speed: 3.8,
          spreadY: 2.9,
          dirX: player.x - attacker.x,
          dirZ: player.z - attacker.z,
          arcSpread: 1.7,
          stainChance: 0.22,
          stainScale: 0.8,
        });
        this.effects.spawnSparks(player.x, 0.98, player.z, {
          count: 8,
          speed: 5.6,
          spreadY: 2.8,
          flashIntensity: 1.6,
          flareScale: 0.48,
        });

        const rect = this.dom.frame.getBoundingClientRect();
        this.effects.spawnFloatingText(this.camera, rect, player.x, 1.85, player.z, `-${dmg}`, 'player');

        if (killed) {
          this._handlePlayerDeath();
        } else {
          if (this._lastPlayerHpDecrease > 0) {
            this._maybeTriggerOriannaSupport();
          }
          this._saveProgress();
        }
      },
      onPlayerHeal: (player, actualHeal) => {
        if (actualHeal <= 0) return;
        this.audio.playPotionDrink();
        this.effects.spawnBurst(player.x, 0.95, player.z, 0x62d472, 10, 3.6, 2.8);
        const rect = this.dom.frame.getBoundingClientRect();
        this.effects.spawnFloatingText(this.camera, rect, player.x, 2.15, player.z, `+${actualHeal} HP`, 'heal');
        this.menu.updateHud(this.player);
        this._saveProgress();
      },
    };
  }

  _wireGoblinHooks(goblin) {
    goblin.onAggro = (g) => {
      this.audio.playGoblinAggro();
      const rect = this.dom.frame.getBoundingClientRect();
      this.effects.spawnFloatingText(this.camera, rect, g.x, 2.0, g.z, '!', 'callout');
    };

    goblin.onAttackHitFrame = (g) => {
      if (checkSwordClash(this.player, g)) {
        this._handleSwordClash(g);
        return;
      }
      resolveGoblinAttack(g, this.player, this._buildEnemyAttackHooks(g));
    };

    goblin.onShootArrow = (g) => {
      const spawnX = g.x + Math.sin(g.facing) * 0.48;
      const spawnZ = g.z + Math.cos(g.facing) * 0.48;
      const arrow = new Arrow(spawnX, spawnZ, g.facing);
      this.scene.add(arrow.mesh);
      this.arrows.push(arrow);
      this.audio.playSwordSwing(1);
    };

    goblin.onEliteGrowl = () => {
      this.audio.playEliteGrowl();
    };

    goblin.onEliteSwing = (g) => {
      this.audio.playSwordSwing(g.strikeSide);
    };

    goblin.onDashGhost = (g) => {
      this.effects.spawnDashGhost(g.x, g.z, g.facing, 0x807c76);
    };
  }

  _wireTrollHooks(troll) {
    troll.onAggro = (t) => {
      this.audio.playTrollRoar();
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.26);
      const rect = this.dom.frame.getBoundingClientRect();
      this.effects.spawnFloatingText(this.camera, rect, t.x, 2.65, t.z, '!', 'callout');
    };

    troll.onHeavySwing = () => {
      this.audio.playTrollSwing();
    };

    troll.onGroundSlam = (t, attack) => {
      this.audio.playTrollSlam(attack.isHeavy);
      this.shakeIntensity = Math.max(this.shakeIntensity, attack.shake);
      this.effects.spawnGroundSlam(
        attack.impactX,
        attack.impactZ,
        attack.isAoE ? attack.range : 2.1,
        attack.isHeavy ? 1.25 : 0.85
      );
      resolveTrollAttack(
        t,
        this.player,
        this._buildEnemyAttackHooks(t, { hitShake: Math.max(0.5, attack.shake), hitstop: 0.055 }),
        attack
      );
    };

    troll.onWideArcHit = (t, attack) => {
      this.shakeIntensity = Math.max(this.shakeIntensity, attack.shake);
      this.effects.spawnTrollWideArc(t.x, t.z, t.facing, attack.range);
      resolveTrollAttack(
        t,
        this.player,
        this._buildEnemyAttackHooks(t, { hitShake: 0.48, hitstop: 0.048 }),
        attack
      );
    };
  }

  _handleSwordClash(enemy) {
    this.player.consumeEnergy?.(
      enemy.variant === 'eliteArmored' ? CLASH.eliteStaminaCost : CLASH.staminaCost
    );
    this.player.triggerClashRecoil(enemy.x, enemy.z);
    const stunned = enemy.triggerClashRecoil(this.player.x, this.player.z);

    const midX = (this.player.x + enemy.x) * 0.5;
    const midZ = (this.player.z + enemy.z) * 0.5;

    this.hitstopTimer = stunned ? 0.055 : CLASH.hitstop;
    this.shakeIntensity = Math.max(this.shakeIntensity, stunned ? 0.24 : CLASH.shake);
    this.effects.spawnClashSparks(midX, 1.0, midZ);

    if (stunned) {
      this.audio.playStun();
      const rect = this.dom.frame.getBoundingClientRect();
      this.effects.spawnFloatingText(this.camera, rect, enemy.x, 1.95, enemy.z, 'STUNNED', 'callout');
    } else {
      this.audio.playSwordClash();
    }

    // Counter boon: chance to immediately counterattack after a parry/clash
    if (
      enemy.alive &&
      this.player.boons.counter > 0 &&
      Math.random() < 0.15 * this.player.boons.counter
    ) {
      const counterDmg = this.oneHitKill
        ? Math.max(9999, Math.ceil(enemy.maxHp ?? enemy.hp))
        : Math.round(this.player.getAttackDamage() * 1.15);
      const killed = enemy.damage(counterDmg, true);
      this.audio.playHit(true);
      this.effects.spawnBlood(enemy.x, 0.92, enemy.z, {
        count: 14,
        speed: 4.1,
        spreadY: 3.1,
        dirX: enemy.x - this.player.x,
        dirZ: enemy.z - this.player.z,
        arcSpread: 1.8,
        stainChance: 0.24,
        stainScale: 0.85,
      });
      if (enemy.variant === 'armored') {
        this.effects.spawnSparks(enemy.x, 0.98, enemy.z, {
          count: 9,
          speed: 5.9,
          spreadY: 2.9,
          flashIntensity: 1.8,
          flareScale: 0.52,
        });
      }
      const rect = this.dom.frame.getBoundingClientRect();
      this.effects.spawnFloatingText(this.camera, rect, enemy.x, 2.25, enemy.z, `Counter ${counterDmg}!`, 'crit');
      if (killed) {
        this.onEnemyDefeated(enemy);
      }
    }
  }

  _openChestLootModal(loot) {
    if (!this.menu.openChestLootModal(loot, this.player, this.controls)) {
      this.player.equipItem(loot);
      this._saveProgress();
      return;
    }
    this.pendingChestLoot = loot;
  }

  _closeChestLootModal(takeItem) {
    const loot = this.pendingChestLoot;
    this.pendingChestLoot = null;
    this.menu.hideChestMenu();

    if (takeItem && loot) {
      this.audio.playUpgrade();
      this.player.equipItem(loot);
      const isSword = loot.type === 'sword';
      this.showToast(isSword ? 'Weapon changed!' : 'Armor changed!', 2.0);
      this._saveProgress();
    } else if (loot) {
      this.showToast('Kept current equipment', 1.4);
    }

    this.controls.setEnabled(true);
  }

  _updateChests(dt) {
    for (const chest of this.levelDirector.chests) {
      chest.update(dt, this.elapsed);
    }

    if (this.player.alive && !this.pendingChestLoot && this.controls.enabled) {
      for (const chest of this.levelDirector.chests) {
        if (chest.opened) continue;
        const dist = Math.hypot(this.player.x - chest.x, this.player.z - chest.z);
        if (dist <= chest.interactRadius) {
          chest.open();
          this.audio.playChestOpen();
          this.effects.spawnBurst(chest.x, 0.55, chest.z, 0xffcf70, 14, 4.0, 3.0);

          if (
            chest.isForkChest &&
            (this.levelState === 'fork' || this.levelState === 'fork_chest')
          ) {
            this.level += 1;
            this.levelState = 'travel';
            this.forwardLimitZ = -Infinity;
            this.levelTriggerZ = Math.min(this.progressZ, chest.z) - WORLD.levelGap;
            this.menu.updateHud(this.player);
            this._saveProgress();
          }

          const loot = chest.loot;
          if (!loot) break;

          if (loot.type === 'potion') {
            this.audio.playPotionDrink();
            const before = this.player.hp;
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * loot.healFraction);
            const actualHeal = Math.round(this.player.hp - before);

            this.effects.spawnBurst(this.player.x, 0.9, this.player.z, 0x62d472, 12, 3.8, 3.2);
            const rect = this.dom.frame.getBoundingClientRect();
            this.effects.spawnFloatingText(
              this.camera,
              rect,
              this.player.x,
              1.9,
              this.player.z,
              actualHeal > 0 ? `+${actualHeal} HP` : 'MAX HP',
              'heal'
            );
            this.showToast('Health Potion · +50% Vitality', 2.0);
            this.menu.updateHud(this.player);
            this._saveProgress();
          } else {
            this._openChestLootModal(loot);
          }
          break;
        }
      }
    }

    this.levelDirector.pruneBehind(this.progressZ);
  }

  _updateDeadBodies(dt) {
    for (const body of this.levelDirector.deadBodies) {
      body.update(dt, this.elapsed);
    }

    if (
      !this.player.alive ||
      this.pendingChestLoot ||
      this.pendingBonfire ||
      this.statusMenuOpen ||
      this.dialogue.isActive ||
      !this.controls.enabled
    ) {
      return;
    }

    if (this.enemies.some((enemy) => enemy.alive && enemy.aggroed)) {
      return;
    }

    for (const body of this.levelDirector.deadBodies) {
      if (body.interacted) continue;
      const dist = Math.hypot(this.player.x - body.x, this.player.z - body.z);
      if (dist <= body.interactRadius) {
        body.interact();
        this.interactedBodyIds.add(body.id);
        this._saveProgress();
        const lines = Array.isArray(body.data.dialogue) ? body.data.dialogue : [body.data.dialogue];
        this.dialogue.play(lines, () => {
          if (this.player.alive) {
            this.controls.setEnabled(true);
          }
        });
        break;
      }
    }
  }

  _syncAtmosphere() {
    if (!this.world || !this.scene?.fog) return;
    this.scene.fog.color.copy(this.world.fogColor);
    this.scene.fog.density = this.world.fogDensity;
    this.scene.background?.copy(this.world.fogColor);
  }

  _updateLanternRefills(dt) {
    if (this._lanternRefillToastCooldown > 0) {
      this._lanternRefillToastCooldown = Math.max(0, this._lanternRefillToastCooldown - dt);
    }
    if (!this.player.alive) return;

    const currentFrac = this.player.getLanternFraction();
    if (currentFrac >= 0.98) return;

    const radius = PLAYER.lanternRefillRadius;
    let nearFire = false;
    let sourceX = this.player.x;
    let sourceZ = this.player.z;

    for (const cb of this.levelDirector.campBonfires) {
      if (Math.hypot(this.player.x - cb.x, this.player.z - cb.z) <= radius + cb.radius * 0.5) {
        nearFire = true;
        sourceX = cb.x;
        sourceZ = cb.z;
        break;
      }
    }

    if (!nearFire) {
      for (const chest of this.levelDirector.chests) {
        if (chest.variety !== 'lantern_pole') continue;
        if (Math.hypot(this.player.x - chest.x, this.player.z - chest.z) <= radius) {
          nearFire = true;
          sourceX = chest.x;
          sourceZ = chest.z;
          break;
        }
      }
    }

    if (!nearFire) {
      for (const lp of this.levelDirector.lanternPosts) {
        if (Math.hypot(this.player.x - lp.x, this.player.z - lp.z) <= radius) {
          nearFire = true;
          sourceX = lp.x;
          sourceZ = lp.z;
          break;
        }
      }
    }

    if (!nearFire) return;

    const wasLow = currentFrac < 0.85;
    this.player.refreshLantern();

    if (wasLow && !(this._lanternRefillToastCooldown > 0)) {
      this._lanternRefillToastCooldown = 3.0;
      this.effects.spawnBurst(this.player.x, 0.95, this.player.z, 0xffcb6b, 10, 3.0, 2.2);
      this.effects.spawnBurst(sourceX, 0.9, sourceZ, 0xffa84a, 6, 2.2, 2.0);
      this.showToast('Lantern refilled', 1.5);
      this._saveProgress();
    }
  }

  _rollRainForLevel() {
    if (this.world?.biome === 'castle_interior' || this.level >= CASTLE.interiorStartLevel) {
      this.rainLevelsRemaining = 0;
      this.world.setRaining(false);
      this.audio.stopRain();
      return;
    }
    if (this.rainLevelsRemaining > 0) {
      this.rainLevelsRemaining -= 1;
    }
    if (this.rainLevelsRemaining === 0 && Math.random() < WEATHER.rainChance) {
      this.rainLevelsRemaining = WEATHER.rainMinLevels;
    }
    const isRaining = this.rainLevelsRemaining > 0;
    this.world.setRaining(isRaining);
    if (isRaining) {
      this.audio.playRain();
    } else {
      this.audio.stopRain();
    }
  }

  _updateLevelFlow() {
    if (!this.player.alive) return;

    if (this.level === 68 || this.level === 69) {
      const hadBridge = this.levelDirector.bridges.length > 0;
      this.levelDirector.ensureBridgeAhead(this.player.z, this.level);
      if (!hadBridge && this.levelDirector.bridges.length > 0) {
        const firstBridge = this.levelDirector.bridges[0];
        const bridgeNearZ = firstBridge.z + firstBridge.model.length * 0.5;
        // Delay encounter trigger until the 8 goblins land squarely on the bridge deck
        this.levelTriggerZ = Math.min(
          this.levelTriggerZ,
          bridgeNearZ + WORLD.encounterSpawnAhead - 8.0
        );
      }
    }

    if (this.levelState === 'travel' && this.player.z <= this.levelTriggerZ) {
      if (this._pendingNextLevel != null) {
        this.level = this._pendingNextLevel;
        this._pendingNextLevel = null;
      }
      const desiredBiome = this._getBiomeForLevel(this.level);
      const biomeMismatch =
        desiredBiome === 'castle_town'
          ? !this._isTownActive()
          : desiredBiome !== this.world.biome;
      if (this.level === CASTLE.gateApproachLevel) {
        if (!this._isTownActive()) {
          this._transitionToBiome('castle_town', {
            toast: 'Castle Town',
            onReady: () => {
              this.levelDirector.spawnCastleGateOnly(this.player.z);
              this.levelState = 'castle_gate';
              this.forwardLimitZ = -Infinity;
            },
          });
        } else {
          this.levelDirector.spawnCastleGateOnly(this.player.z);
          this.levelState = 'castle_gate';
          this.forwardLimitZ = -Infinity;
        }
      } else if (this.level === CASTLE.interiorStartLevel) {
        this._transitionToCastleInterior();
      } else if (biomeMismatch) {
        this._transitionToBiome(desiredBiome, {
          toast: desiredBiome === 'castle_town' ? 'Castle Town' : null,
          onReady: () => {
            this._rollRainForLevel();
            if (this.level % WORLD.bonfireEvery === 0) {
              const fireNumber = getFireNumberForLevel(this.level, WORLD.bonfireEvery);
              const hasWoundedMan = fireNumber === 3 && !this.seenThirdBonfire;
              const hasFilik = fireNumber === 5 && !this.seenFifthBonfire && !this.filikJoined;
              const hasCityWall = fireNumber === 6;
              const hasCastleGate = fireNumber === 7;
              const hasThroneRoomDoor = fireNumber === 10;
              const bonfire = this.levelDirector.spawnBonfire(this.player.z, hasWoundedMan, hasFilik, {
                hasCityWall,
                hasCastleGate,
                hasThroneRoomDoor,
              });
              if (hasCastleGate) {
                this.world.startTownAhead?.(bonfire.townStartZ ?? bonfire.gateZ ?? (bonfire.z - 7.5));
              }
              this.levelState = 'rest';
              this.forwardLimitZ = -Infinity;
            } else {
              const enemyCount = this.levelDirector.spawnEncounter(this.level, this.player.z);
              this.levelState = 'combat';
              this.forwardLimitZ = -Infinity;
              const chestChance = enemyCount >= 5 ? CHEST.largePackSpawnChance : CHEST.spawnChance;
              this.levelDirector.maybeSpawnChest(
                this.level,
                this.player.z,
                this.player.z - WORLD.encounterSpawnAhead,
                chestChance
              );
              this.levelDirector.maybeSpawnDeadBody(
                this.level,
                this.player.z,
                this.player.z - WORLD.encounterSpawnAhead,
                this.interactedBodyIds,
                { allowRecognized: this.fireCount >= 3 }
              );
            }
          },
        });
      } else {
        this._rollRainForLevel();
        if (this.level % WORLD.bonfireEvery === 0) {
          const fireNumber = getFireNumberForLevel(this.level, WORLD.bonfireEvery);
          const hasWoundedMan = fireNumber === 3 && !this.seenThirdBonfire;
          const hasFilik = fireNumber === 5 && !this.seenFifthBonfire && !this.filikJoined;
          const hasCityWall = fireNumber === 6;
          const hasCastleGate = fireNumber === 7;
          const hasThroneRoomDoor = fireNumber === 10;
          const bonfire = this.levelDirector.spawnBonfire(this.player.z, hasWoundedMan, hasFilik, {
            hasCityWall,
            hasCastleGate,
            hasThroneRoomDoor,
          });
          if (hasCastleGate) {
            // Stream castle_town rubble immediately after bridge/gate (zero grass, no fade out/in)
            this.world.startTownAhead?.(bonfire.townStartZ ?? bonfire.gateZ ?? (bonfire.z - 7.5));
          }
          this.levelState = 'rest';
          this.forwardLimitZ = -Infinity;
          this.levelDirector.maybeSpawnChest(this.level, this.player.z, this.player.z - WORLD.bonfireAhead);
          this.levelDirector.maybeSpawnDeadBody(
            this.level,
            this.player.z,
            this.player.z - WORLD.bonfireAhead,
            this.interactedBodyIds,
            { allowRecognized: this.fireCount >= 3 }
          );
        } else if (
          this.level !== TROLL.spawnLevel &&
          this.level !== 68 &&
          this.level !== 69 &&
          this.level >= FORK.startLevel &&
          Math.random() < FORK.spawnChance
        ) {
          this.levelDirector.spawnForkEvent(this.level, this.player.z);
          this.levelState = 'fork';
          this.forwardLimitZ = -Infinity;
        } else {
          if (this.level === 68 || this.level === 69) {
            this.levelDirector.ensureBridgeAhead(this.player.z, this.level);
          }
          const enemyCount = this.levelDirector.spawnEncounter(this.level, this.player.z);
          this.levelState = 'combat';
          this.forwardLimitZ = -Infinity;
          const chestChance = enemyCount >= 5 ? CHEST.largePackSpawnChance : CHEST.spawnChance;
          this.levelDirector.maybeSpawnChest(
            this.level,
            this.player.z,
            this.player.z - WORLD.encounterSpawnAhead,
            chestChance
          );
          this.levelDirector.maybeSpawnDeadBody(
            this.level,
            this.player.z,
            this.player.z - WORLD.encounterSpawnAhead,
            this.interactedBodyIds,
            { allowRecognized: this.fireCount >= 3 }
          );
        }
      }
      this.menu.updateHud(this.player);
    } else if (this.levelState === 'castle_gate' && this.levelDirector.castleGatePortal) {
      const portal = this.levelDirector.castleGatePortal;
      if (!portal.triggered && this.player.z <= portal.triggerZ) {
        portal.triggered = true;
        this._transitionToCastleInterior();
      }
    } else if (this.levelState === 'rest' && this.levelDirector.activeBonfire) {
      const b = this.levelDirector.activeBonfire;
      const dist = Math.hypot(this.player.x - b.x, this.player.z - b.z);
      if (!b.used && dist <= b.interactRadius) {
        b.ignite();
        this.audio.playBonfire();
        this.effects.spawnBurst(b.x, 0.7, b.z, 0x4fc3f7, 16, 4.4, 3.2);
        this.levelDirector.activeBonfire = null;
        this.pendingBonfire = b;
        this.controls.setEnabled(false);

        const fireNumber = getFireNumberForLevel(this.level, WORLD.bonfireEvery);
        if (fireNumber === 1 && !this.seenFirstBonfire) {
          this.seenFirstBonfire = true;
          this._savePrefs();
          this.dialogue.play('firstBonfire', () => this.menu.openBonfireMenu(this.controls));
        } else if (fireNumber === 2 && !this.seenSecondBonfire) {
          this.seenSecondBonfire = true;
          this._savePrefs();
          this.dialogue.play('secondBonfire', () => this.menu.openBonfireMenu(this.controls));
        } else if (fireNumber === 3 && !this.seenThirdBonfire) {
          this.seenThirdBonfire = true;
          this._savePrefs();
          this.dialogue.play('thirdBonfire', () => this.menu.openBonfireMenu(this.controls));
        } else if (fireNumber === 4 && !this.seenFourthBonfire) {
          this.seenFourthBonfire = true;
          this._savePrefs();
          this.dialogue.play('fourthBonfire', () => this.menu.openBonfireMenu(this.controls));
        } else if (fireNumber === 5 && !this.seenFifthBonfire) {
          this.seenFifthBonfire = true;
          this._savePrefs();
          this.dialogue.play('fifthBonfire', () => this.menu.openBonfireMenu(this.controls));
        } else if (fireNumber === 6 && !this.seenSixthBonfire) {
          this.seenSixthBonfire = true;
          this._savePrefs();
          this.dialogue.play('sixthBonfire', () => this.menu.openBonfireMenu(this.controls));
        } else if (fireNumber === 7 && !this.seenSeventhBonfire) {
          this.seenSeventhBonfire = true;
          this._savePrefs();
          this.dialogue.play('seventhBonfire', () => this.menu.openBonfireMenu(this.controls));
        } else if (fireNumber === 8 && !this.seenEighthBonfire) {
          this.seenEighthBonfire = true;
          this._savePrefs();
          this.dialogue.play('eighthBonfire', () => this.menu.openBonfireMenu(this.controls));
        } else if (fireNumber === 9 && !this.seenNinthBonfire) {
          this.seenNinthBonfire = true;
          this._savePrefs();
          this.dialogue.play('ninthBonfire', () => this.menu.openBonfireMenu(this.controls));
        } else if (fireNumber === 10 && !this.seenTenthBonfire) {
          this.seenTenthBonfire = true;
          this._savePrefs();
          this.dialogue.play('tenthBonfire', () => this.menu.openBonfireMenu(this.controls));
        } else {
          this.menu.openBonfireMenu(this.controls);
        }
      } else if (this.player.z <= b.z - 2.2) {
        // Player walked past without lighting
        this.level += 1;
        this.levelState = 'travel';
        this.levelTriggerZ = this.progressZ - WORLD.levelGap;
        this.levelDirector.activeBonfire = null;
        this.menu.updateHud(this.player);
        this._saveProgress();
      }
    } else if (this.levelState === 'fork' && this.levelDirector.activeFork) {
      const fork = this.levelDirector.activeFork;
      if (!this.seenFirstFork && !fork.dialoguePlayed && this.player.z <= fork.zStart + 9.5) {
        fork.dialoguePlayed = true;
        this.seenFirstFork = true;
        this._savePrefs();
        this._saveProgress();
        this.controls.setEnabled(false);
        this.dialogue.play('firstFork', () => this.controls.setEnabled(true));
      } else if (!fork.triggered && this.player.z <= fork.triggerZ) {
        fork.triggered = true;
        const chosen = this.player.x < 0 ? fork.leftOutcome : fork.rightOutcome;
        this._transitionForkDestination(chosen);
      }
    }
  }

  _transitionForkDestination(outcome) {
    this.controls.setEnabled(false);

    const applyAndFadeIn = () => {
      if (!this.player.alive) return;

      this.levelDirector.clearAll();
      this._clearArrows();
      this._puddleState.clear();
      this._bushState.clear();

      // Move player to the start of a fresh area while keeping stats, boons, gear, and lantern timer
      this.player.x = 0;
      this.player.z = 0;
      this.player.vx = 0;
      this.player.vz = 0;
      this.player.facing = 0;
      this.player.syncTransform();
      if (this.filikJoined && this.filik) {
        this.filik.resetAt(FILIK.followOffsetX, FILIK.followOffsetZ, this.player.facing);
      }
      if (this.oriannaJoined && this.orianna) {
        this.orianna.resetAt(ORIANNA.followOffsetX, ORIANNA.followOffsetZ, this.player.facing);
      }

      this.progressZ = 0;
      this.forwardLimitZ = -Infinity;
      this.camTarget.set(0, 0.8, CAMERA.lookAheadZ);
      this.camPos.set(0, CAMERA.offsetY, CAMERA.offsetZ + CAMERA.lookAheadZ);

      this.world.reset(Date.now() & 0xffffffff, {
        biome: this._getBiomeForLevel(this.level),
      });
      const lanternFrac = this.player.getLanternFraction();
      this.world.update(0, this.elapsed, this.camTarget, this.player, lanternFrac);
      this._syncAtmosphere();

      this.levelDirector.spawnForkDestination(outcome, this.level, this.player.z);
      this.levelState = outcome === 'chest' ? 'fork_chest' : 'combat';

      this.menu.updateHud(this.player);
      this.dom.introFade?.classList.add('fade-out');

      window.setTimeout(() => {
        if (!this.player.alive) return;
        this.controls.setEnabled(true);
      }, 360);
    };

    if (this.dom.introFade) {
      this.dom.introFade.classList.remove('fade-out');
      window.setTimeout(applyAndFadeIn, 660);
    } else {
      applyAndFadeIn();
    }
  }

  _transitionToBiome(biome, { toast = null, onReady = null } = {}) {
    this.controls.setEnabled(false);

    const applyAndFadeIn = () => {
      if (!this.player.alive) return;

      this.levelDirector.clearAll();
      this._clearArrows();
      this._puddleState.clear();
      this._bushState.clear();

      if (biome === 'castle_interior') {
        this.rainLevelsRemaining = 0;
        this.world.setRaining(false);
        this.audio.stopRain();
      }

      this.player.x = 0;
      this.player.z = 0;
      this.player.vx = 0;
      this.player.vz = 0;
      this.player.facing = 0;
      this.player.syncTransform();
      if (this.filikJoined && this.filik) {
        this.filik.resetAt(FILIK.followOffsetX, FILIK.followOffsetZ, this.player.facing);
      }
      if (this.oriannaJoined && this.orianna) {
        this.orianna.resetAt(ORIANNA.followOffsetX, ORIANNA.followOffsetZ, this.player.facing);
      }

      this.progressZ = 0;
      this.forwardLimitZ = -Infinity;
      this.camTarget.set(0, 0.8, CAMERA.lookAheadZ);
      this.camPos.set(0, CAMERA.offsetY, CAMERA.offsetZ + CAMERA.lookAheadZ);

      this.world.reset(Date.now() & 0xffffffff, { biome });
      const lanternFrac = this.player.getLanternFraction();
      this.world.update(0, this.elapsed, this.camTarget, this.player, lanternFrac);
      this._syncAtmosphere();

      this.levelTriggerZ = WORLD.firstTriggerZ;
      onReady?.();

      this.menu.updateHud(this.player);
      if (toast) {
        this.showToast(toast, 1.8);
      }
      this.dom.introFade?.classList.add('fade-out');

      window.setTimeout(() => {
        if (!this.player.alive) return;
        this.controls.setEnabled(true);
      }, 360);
    };

    if (this.dom.introFade) {
      this.dom.introFade.classList.remove('fade-out');
      window.setTimeout(applyAndFadeIn, 660);
    } else {
      applyAndFadeIn();
    }
  }

  _transitionToCastleInterior() {
    this.controls.setEnabled(false);

    const applyAndFadeIn = () => {
      if (!this.player.alive) return;

      this.levelDirector.clearAll();
      this._clearArrows();
      this._puddleState.clear();
      this._bushState.clear();

      this.level = CASTLE.interiorStartLevel;
      this.levelState = 'rest';
      this.rainLevelsRemaining = 0;
      this.world.setRaining(false);
      this.audio.stopRain();

      this.player.x = 0;
      this.player.z = 0;
      this.player.vx = 0;
      this.player.vz = 0;
      this.player.facing = 0;
      this.player.syncTransform();
      if (this.filikJoined && this.filik) {
        this.filik.resetAt(FILIK.followOffsetX, FILIK.followOffsetZ, this.player.facing);
      }

      this.progressZ = 0;
      this.forwardLimitZ = -Infinity;
      this.camTarget.set(0, 0.8, CAMERA.lookAheadZ);
      this.camPos.set(0, CAMERA.offsetY, CAMERA.offsetZ + CAMERA.lookAheadZ);

      this.world.reset(Date.now() & 0xffffffff, { biome: 'castle_interior' });
      const lanternFrac = this.player.getLanternFraction();
      this.world.update(0, this.elapsed, this.camTarget, this.player, lanternFrac);
      this._syncAtmosphere();

      this.levelDirector.spawnCastleInteriorScene(this.player.z, {
        hasOrianna: !this.oriannaJoined,
      });

      this.menu.updateHud(this.player);
      this.showToast('Grand Hall', 1.8);
      this.dom.introFade?.classList.add('fade-out');

      window.setTimeout(() => {
        if (!this.player.alive) return;
        this.controls.setEnabled(true);
      }, 360);
    };

    if (this.dom.introFade) {
      this.dom.introFade.classList.remove('fade-out');
      window.setTimeout(applyAndFadeIn, 660);
    } else {
      applyAndFadeIn();
    }
  }

  onEnemyDefeated(enemy) {
    if (enemy.kind === 'troll') {
      this.audio.playTrollDeath();
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.6);
      this.effects.spawnBlood(enemy.x, 1.2, enemy.z, {
        count: 30,
        speed: 4.8,
        spreadY: 4.0,
        stainChance: 0.35,
        stainScale: 1.25,
      });
      this.effects.spawnGroundSlam(enemy.x, enemy.z, 2.2, 0.9);
    } else {
      this.audio.playGoblinDeath();
      this.effects.spawnBlood(enemy.x, 0.72, enemy.z, {
        count: 20,
        speed: 4.0,
        spreadY: 3.4,
        stainChance: 0.3,
        stainScale: 0.95,
      });
    }

    if (
      (this.levelState === 'combat' || this.levelState === 'fork') &&
      !this.enemies.some((e) => e.alive)
    ) {
      const clearedLevel = this.level;
      this.level += 1;
      this.levelState = 'travel';
      this.forwardLimitZ = -Infinity;
      this.levelTriggerZ = this.progressZ - WORLD.levelGap;
      this.menu.updateHud(this.player);
      this._saveProgress();

      if (clearedLevel === 1 && !this.seenFirstClear) {
        this.seenFirstClear = true;
        this._savePrefs();
        this._saveProgress();
        this.dialogue.play('firstClear', () => this.controls.setEnabled(true));
      }
    }
  }

  _clearDeathSequence() {
    if (this._deathTimer) {
      window.clearTimeout(this._deathTimer);
      this._deathTimer = null;
    }
    if (this._deathTapHandler && this.dom.deathScreen) {
      this.dom.deathScreen.removeEventListener('pointerdown', this._deathTapHandler);
    }
    this._deathTapHandler = null;
    this._forkCutscene = null;
    this._deathFocusActive = false;
    this._deathBlackout = 0;
    this._deathBlackoutTarget = 0;
    this.dom.deathScreen?.classList.remove('focused', 'awaiting-tap');
    this.dom.deathTapHint?.classList.add('hidden');
  }

  _handlePlayerDeath() {
    this._clearPlayerShield(true);
    this.controls.setEnabled(false);
    this.pendingChestLoot = null;
    this.statusMenuOpen = false;
    this.debugLevelOpen = false;
    this.dom.debugLevelMenu?.classList.add('hidden');
    this.menu.hideAllOverlays();
    this._clearDeathSequence();
    this.audio.stopSuspense();
    this.audio.stopRain();
    this.audio.stopFire();
    this.audio.playPlayerDead();
    this.audio.playTheme();

    const screen = this.dom.deathScreen;
    if (!screen) {
      this.resetRun();
      return;
    }

    // Both 1st and regular deaths slowly fade the world to black while keeping the player model visible & focused
    this._deathBlackoutTarget = 1;
    this._deathFocusActive = true;
    this._deathOrbitAngle = Math.atan2(
      this.camPos.x - this.camTarget.x,
      this.camPos.z - this.camTarget.z
    );
    this._deathOrbitRadius = Math.hypot(
      this.camPos.x - this.camTarget.x,
      this.camPos.z - this.camTarget.z
    );
    this._deathLookAtY = 0.5;
    this._syncPlayerOnlyLayer();

    this.dom.btnRevive?.classList.add('hidden');
    this.dom.deathChoices?.classList.add('hidden');
    screen.classList.remove('hidden');

    const hasReachedBonfire = Boolean(this.bonfireCheckpoint || this.fireCount > 0);

    if (!hasReachedBonfire) {
      this._deathTimer = window.setTimeout(() => {
        this._deathTimer = null;
        if (this.dom.btnRevive) {
          this.dom.btnRevive.textContent = 'Title Screen';
          this.dom.btnRevive.dataset.mode = 'title';
          this.dom.btnRevive.classList.remove('hidden');
        }
      }, 900);
    } else if (!this.hasDiedOnce) {
      // Wait for "Consumed by the Mist" title animation, then invite tap to dismiss text and play dialogue
      this._deathTimer = window.setTimeout(() => {
        this._deathTimer = null;
        if (this.player.alive || screen.classList.contains('hidden')) return;

        screen.classList.add('awaiting-tap');
        this.dom.deathTapHint?.classList.remove('hidden');

        this._deathTapHandler = (e) => {
          e.stopPropagation();
          e.preventDefault();
          this.audio.unlock();

          screen.removeEventListener('pointerdown', this._deathTapHandler);
          this._deathTapHandler = null;
          screen.classList.remove('awaiting-tap');
          this.dom.deathTapHint?.classList.add('hidden');

          // Hide banner so only the focused player model remains against pure black for the chat bubble
          screen.classList.add('focused');

          this._deathTimer = window.setTimeout(() => {
            this._deathTimer = null;
            if (this.player.alive || screen.classList.contains('hidden')) return;
            this.dialogue.play('firstDeath', () => {
              // Brief pause after the final voice line so the dismiss tap never accidentally hits Revive/Give Up
              this._deathTimer = window.setTimeout(() => {
                this._deathTimer = null;
                if (this.player.alive || screen.classList.contains('hidden')) return;
                this.dom.deathChoices?.classList.remove('hidden');
              }, 650);
            });
          }, 420);
        };

        screen.addEventListener('pointerdown', this._deathTapHandler);
      }, 1200);
    } else {
      this._deathTimer = window.setTimeout(() => {
        this._deathTimer = null;
        if (this.dom.btnRevive) {
          this.dom.btnRevive.textContent = 'Revive';
          this.dom.btnRevive.dataset.mode = 'revive';
          this.dom.btnRevive.classList.remove('hidden');
        }
      }, 900);
    }
  }

  reviveAtBonfire() {
    this.audio.stopTheme();
    this.audio.playStartGame();
    this.audio.playSuspense();
    if (this.rainLevelsRemaining > 0) {
      this.audio.playRain();
    } else {
      this.audio.stopRain();
    }
    const isFirstRevive = !this.seenFirstRevive;
    this.hasDiedOnce = true;
    this.seenFirstRevive = true;
    this._savePrefs();

    const doRevive = () => {
      this._clearDeathSequence();
      this.dom.deathScreen?.classList.add('hidden');
      this.dom.btnRevive?.classList.add('hidden');
      this.dom.deathChoices?.classList.add('hidden');

      const cp = this.bonfireCheckpoint;
      this.level = cp ? cp.level : 1;
      this.levelState = 'travel';
      this.progressZ = 0;
      this.levelTriggerZ = WORLD.firstTriggerZ;
      this.forwardLimitZ = -Infinity;
      this.pendingBonfire = null;

      this.levelDirector.clearAll();
      this._clearArrows();
      this.pendingChestLoot = null;
      this.menu.hideChestMenu();

      // Always keep the player's current equipment after dying (only reset on New Game / Give Up)
      const keptEquipment = cloneEquipment(this.player.equipment);
      this.player.reset();
      this.player.equipment = keptEquipment;

      if (cp) {
        this.player.boons = { ...this.player.boons, ...cp.boons };
        cp.equipment = cloneEquipment(keptEquipment);
        this.diaryEntries = cp.diaryEntries.map((e) => ({
          fireNumber: e.fireNumber,
          level: e.level,
          title: e.title,
          bullets: [...e.bullets],
        }));
        if (this.diaryEntries.length > 0) {
          this.dom.btnDiary?.classList.remove('hidden');
        }
        this.fireCount = this.diaryEntries.reduce(
          (max, e, i) => Math.max(max, e.fireNumber ?? i + 1),
          0
        );
      } else {
        this.diaryEntries = [];
        this.fireCount = 0;
        this.dom.btnDiary?.classList.add('hidden');
      }

      this.camTarget.set(0, 0.8, CAMERA.lookAheadZ);
      this.camPos.set(0, CAMERA.offsetY, CAMERA.offsetZ + CAMERA.lookAheadZ);
      this.world.reset(Date.now() & 0xffffffff, {
        biome: this._getBiomeForLevel(this.level),
      });
      this._clearPlayerShield(true);

      // Show the lit bonfire physically next to the player when revived at a bonfire checkpoint
      if (cp) {
        const cpFireCount = cp.diaryEntries?.length ?? this.fireCount;
        this.levelDirector.spawnReviveBonfire(1.6, 1.2, cpFireCount === 3);
      }

      this.filikJoined = Boolean(cp?.filikJoined) || this.fireCount >= 5;
      if (this.filikJoined) {
        this._ensureFilikCompanion();
      } else {
        this._removeFilikCompanion();
      }

      this.oriannaJoined = Boolean(cp?.oriannaJoined) || this.fireCount >= 8;
      if (this.oriannaJoined) {
        this._ensureOriannaCompanion();
      } else {
        this._removeOriannaCompanion();
      }

      this.menu.updateHud(this.player);
      this._saveProgress();

      const finishRevive = () => {
        if (isFirstRevive) {
          this.dialogue.play('firstRevive', () => this.controls.setEnabled(true));
        } else if (this.filikJoined && !this.seenFirstReviveWithFilik) {
          this.seenFirstReviveWithFilik = true;
          this._savePrefs();
          this._saveProgress();
          this.dialogue.play('firstReviveWithFilik', () => this.controls.setEnabled(true));
        } else {
          this.controls.setEnabled(true);
        }
      };

      if (this.dom.introFade) {
        this.dom.introFade.classList.add('fade-out');
        window.setTimeout(finishRevive, 550);
      } else {
        finishRevive();
      }
    };

    if (this.dom.introFade) {
      this.dom.introFade.classList.remove('fade-out');
      window.setTimeout(doRevive, 560);
    } else {
      doRevive();
    }
  }

  giveUpRun() {
    this.hasDiedOnce = true;
    this._savePrefs();
    this.controls.setEnabled(false);

    const showEnd = () => {
      this.resetRun({ silentToast: true });
      this.controls.setEnabled(false);
      this.dom.theEndScreen?.classList.remove('hidden');
      this.dom.introFade?.classList.add('fade-out');
    };

    if (this.dom.introFade) {
      this.dom.introFade.classList.remove('fade-out');
      window.setTimeout(showEnd, 560);
    } else {
      showEnd();
    }
  }

  _returnToTitleFromEnd() {
    if (!this.dom.theEndScreen || this.dom.theEndScreen.classList.contains('hidden')) {
      return;
    }

    const showTitleThenReset = () => {
      this.dom.theEndScreen?.classList.add('hidden');
      this.dom.btnContinue?.classList.add('hidden');
      this.dom.titleScreen?.classList.remove('dismissed');
      this.controls.setEnabled(false);

      window.setTimeout(() => {
        this.resetRun({ silentToast: true });
        this.controls.setEnabled(false);
        this.dom.introFade?.classList.add('fade-out');
      }, 1450);
    };

    if (this.dom.introFade) {
      this.dom.introFade.classList.remove('fade-out');
      window.setTimeout(showTitleThenReset, 460);
    } else {
      showTitleThenReset();
    }
  }

  _returnToTitleFromDeath() {
    this.audio.stopTheme();

    const showTitleThenReset = () => {
      this.dom.deathScreen?.classList.add('hidden');
      this.dom.btnRevive?.classList.add('hidden');
      this.dom.deathChoices?.classList.add('hidden');
      this.dom.btnContinue?.classList.add('hidden');
      this.dom.titleScreen?.classList.remove('dismissed');
      this.controls.setEnabled(false);
      this.audio.playTheme();

      window.setTimeout(() => {
        this.resetRun({ silentToast: true });
        this.controls.setEnabled(false);
        this.dom.introFade?.classList.add('fade-out');
      }, 1450);
    };

    if (this.dom.introFade) {
      this.dom.introFade.classList.remove('fade-out');
      window.setTimeout(showTitleThenReset, 460);
    } else {
      showTitleThenReset();
    }
  }

  resetRun({ silentToast = false } = {}) {
    this.dialogue.cancel();
    this._clearDeathSequence();

    this.level = 1;
    this.fireCount = 0;
    this.levelState = 'travel';
    this.progressZ = 0;
    this.levelTriggerZ = WORLD.firstTriggerZ;
    this.forwardLimitZ = -Infinity;
    this.bonfireCheckpoint = null;
    this.pendingBonfire = null;
    this.pendingChestLoot = null;
    this._pendingAfterRestDialogue = null;
    this._pendingFilikJoin = false;
    this._pendingOriannaJoin = false;
    this._pendingBetaEnd = false;
    this.filikJoined = false;
    this._removeFilikCompanion();
    this.oriannaJoined = false;
    this._removeOriannaCompanion();
    this._clearPlayerShield(true);
    this._forkCutscene = null;
    this.diaryEntries = [];
    this.interactedBodyIds.clear();
    this._clearArrows();
    this.statusMenuOpen = false;
    this.debugLevelOpen = false;
    this._pendingNextLevel = null;
    this.dom.debugLevelMenu?.classList.add('hidden');

    this.menu.hideAllOverlays();
    this.dom.btnDiary?.classList.add('hidden');
    this.dom.deathScreen?.classList.add('hidden');
    this.dom.theEndScreen?.classList.add('hidden');
    this.dom.betaEndMenu?.classList.add('hidden');
    this.dom.btnRevive?.classList.add('hidden');
    this.dom.deathChoices?.classList.add('hidden');
    this.controls.setEnabled(true);

    this.levelDirector.clearAll();
    this.player.reset();
    this.rainLevelsRemaining = 0;
    this.world.setRaining(false);
    this.audio.stopSuspense();
    this.audio.stopRain();
    this.audio.stopFire();
    this._puddleState.clear();
    this._bushState.clear();
    this.camTarget.set(0, 0.8, CAMERA.lookAheadZ);
    this.camPos.set(0, CAMERA.offsetY, CAMERA.offsetZ + CAMERA.lookAheadZ);
    this.world.reset(Date.now() & 0xffffffff);

    if (!silentToast) {
      this.showToast('Into the Mist', 1.35);
    }
    this.menu.updateHud(this.player);
    clearSave();
  }

  showToast(text, duration = 1.6) {
    this.menu.showToast(text, duration);
  }

  _bindHudButtons() {
    this.dom.titleScreen?.addEventListener('pointerdown', () => {
      this.audio.unlock();
    });

    this.dom.theEndScreen?.addEventListener('pointerdown', () => {
      this.audio.unlock();
      this._returnToTitleFromEnd();
    });

    this.dom.btnBetaReturn?.addEventListener('click', () => {
      this.audio.unlock();
      this._returnToTitleFromBeta();
    });

    this.dom.btnContinue?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.stopTheme();
      this.audio.playStartGame();
      this._startGameFlow(true);
    });

    this.dom.btnNewGame?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.stopTheme();
      this.audio.playStartGame();
      this.hasDiedOnce = false;
      this.seenIntro = false;
      this.seenFirstClear = false;
      this.seenFirstBonfire = false;
      this.seenSecondBonfire = false;
      this.seenSecondBonfireAfterRest = false;
      this.seenThirdBonfire = false;
      this.seenThirdBonfireAfterRest = false;
      this.seenFourthBonfire = false;
      this.seenFourthBonfireAfterRest = false;
      this.seenFifthBonfire = false;
      this.seenFifthBonfireAfterRest = false;
      this.seenSixthBonfire = false;
      this.seenSixthBonfireAfterRest = false;
      this.seenSeventhBonfire = false;
      this.seenSeventhBonfireAfterRest = false;
      this.seenEighthBonfire = false;
      this.seenEighthBonfireAfterRest = false;
      this.seenNinthBonfire = false;
      this.seenNinthBonfireAfterRest = false;
      this.seenTenthBonfire = false;
      this.seenTenthBonfireAfterRest = false;
      this.seenFirstReviveWithFilik = false;
      this.seenFirstRevive = false;
      this.seenFirstFork = false;
      this._savePrefs();
      this.resetRun({ silentToast: true });
      this.controls.setEnabled(false);
      this._startGameFlow(false);
    });

    this.dom.btnMute.addEventListener('click', () => {
      const muted = this.audio.toggleMute();
      this.dom.btnMute.classList.toggle('muted', muted);
      this._savePrefs();
    });

    if (this.dom.chkImmersive) {
      const toggleLabel = this.dom.chkImmersive.closest('label');
      toggleLabel?.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
      });
      this.dom.chkImmersive.addEventListener('change', () => {
        this.immersiveMode = this.dom.chkImmersive.checked;
        this.effects.immersiveMode = this.immersiveMode;
        this._savePrefs();
        this._updateEnemyHpBars();
        this._updateInteractTooltips();
      });
    }

    this.dom.btnRevive?.addEventListener('click', () => {
      this.audio.unlock();
      if (this.dom.btnRevive.dataset.mode === 'title') {
        this._returnToTitleFromDeath();
      } else {
        this.reviveAtBonfire();
      }
    });

    this.dom.btnDeathRevive?.addEventListener('click', () => {
      this.audio.unlock();
      this.reviveAtBonfire();
    });

    this.dom.btnDeathGiveup?.addEventListener('click', () => {
      this.audio.unlock();
      this.giveUpRun();
    });

    this.dom.btnDiary?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playMenuOpen();
      this.menu.openDiaryMenu(this.diaryEntries, this.controls, () => this._resumeAfterDiary());
    });

    this.dom.btnDiaryClose?.addEventListener('click', () => {
      this.audio.unlock();
      this.menu.closeDiaryMenu(() => this._resumeAfterDiary());
    });

    this.dom.btnStatus?.addEventListener('click', () => {
      this.audio.unlock();
      this._openStatusMenu();
    });

    this.dom.btnStatusClose?.addEventListener('click', () => {
      this.audio.unlock();
      this._closeStatusMenu();
    });

    this.dom.btnDebugLevel?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    this.dom.btnDebugLevel?.addEventListener('click', (e) => {
      e.stopPropagation();
      this._openDebugLevelMenu();
    });
    this.dom.debugLevelMenu?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    this.dom.btnDebugLevelClose?.addEventListener('click', () => {
      this._closeDebugLevelMenu();
    });
    this.dom.btnDebugLevelApply?.addEventListener('click', () => {
      this._applyDebugLevel();
    });
    this.dom.btnDebugImmortal?.addEventListener('click', () => {
      this.immortalMode = !this.immortalMode;
      this._syncDebugImmortalButton();
      this.showToast(`Immortal Mode ${this.immortalMode ? 'ON' : 'OFF'}`, 1.4);
    });
    this.dom.btnDebugOneHit?.addEventListener('click', () => {
      this.oneHitKill = !this.oneHitKill;
      this._syncDebugOneHitButton();
      this.showToast(`One-Hit Kill ${this.oneHitKill ? 'ON' : 'OFF'}`, 1.4);
    });
    this.dom.debugLevelInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this._applyDebugLevel();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this._closeDebugLevelMenu();
      }
    });

    this.dom.btnBonfireRest?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playBonfire();
      this._finishBonfireStop(0.5, 'Rested · +50% Vitality', 'to rest by the purifying flame');
    });

    this.dom.btnBonfireTrain?.addEventListener('click', () => {
      this.audio.unlock();
      this.menu.openBoonMenu(
        this.player,
        this.audio,
        (boon, nextLv) => {
          if (!boon) {
            this._finishBonfireStop(0.2, 'Restored +20% Vitality', 'to train by the flame');
            return;
          }
          this.player.boons[boon.id] = nextLv;
          this._finishBonfireStop(0.2, `${boon.name} · +20% Vitality`, boon.name);
        },
        () => this._finishBonfireStop(0.2, 'Mastery Complete · +20% Vitality', 'complete mastery'),
        getFireNumberForLevel(this.level, WORLD.bonfireEvery)
      );
    });

    this.dom.btnChestTake?.addEventListener('click', () => {
      this.audio.unlock();
      this._closeChestLootModal(true);
    });

    this.dom.btnChestLeave?.addEventListener('click', () => {
      this.audio.unlock();
      this._closeChestLootModal(false);
    });
  }

  handleResize() {
    const rect = this.dom.frame.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _updateCamera(dt) {
    let targetX;
    let targetZ;
    let desiredPosX;
    let desiredPosY;
    let desiredPosZ;
    let lookAtY = 0.5;
    let lerpRate = CAMERA.followLerp;

    if (this._deathFocusActive) {
      this._deathOrbitAngle += dt * 0.12;
      const targetRadius = CAMERA.offsetZ * 0.56;
      this._deathOrbitRadius += (targetRadius - this._deathOrbitRadius) * Math.min(1, 1.2 * dt);

      this.player.model.root.updateMatrixWorld(true);
      this.player.model.upperBody.getWorldPosition(this._deathBodyPos);

      const focusAlpha = Math.min(1, 3.8 * dt);
      this.camTarget.x += (this._deathBodyPos.x - this.camTarget.x) * focusAlpha;
      this.camTarget.z += (this._deathBodyPos.z - this.camTarget.z) * focusAlpha;
      this._deathLookAtY += (this._deathBodyPos.y - this._deathLookAtY) * focusAlpha;

      this.camPos.x = this.camTarget.x + Math.sin(this._deathOrbitAngle) * this._deathOrbitRadius;
      this.camPos.y += (CAMERA.offsetY * 0.52 - this.camPos.y) * Math.min(1, 1.2 * dt);
      this.camPos.z = this.camTarget.z + Math.cos(this._deathOrbitAngle) * this._deathOrbitRadius;
      lookAtY = this._deathLookAtY;
    } else if (this._forkCutscene) {
      const cs = this._forkCutscene;
      cs.timer += dt;

      const activeHalfW = this.levelDirector.getWalkHalfWidthAtZ(this.player.z);
      const isWidened = activeHalfW > WORLD.halfWidth + 0.2;
      const panLimitX = Math.max(0, activeHalfW - (isWidened ? 3.2 : 3.6));
      const followFactor = isWidened ? 0.9 : 0.7;
      const playerTargetX = Math.max(-panLimitX, Math.min(panLimitX, this.player.x * followFactor));
      let playerAnchorZ = Math.max(this.progressZ, this.player.z - 2.5);
      if (this.levelState === 'fork' && this.levelDirector.activeFork) {
        playerAnchorZ = Math.max(this.levelDirector.activeFork.midZ + 3.2, playerAnchorZ);
      }
      const playerTargetZ = playerAnchorZ + CAMERA.lookAheadZ;

      if (cs.phase === 'to_front' || cs.phase === 'hold') {
        targetX = cs.focusX;
        targetZ = cs.focusZ;
        lerpRate = 3.6;
        if (cs.phase === 'to_front' && cs.timer >= 0.95) {
          cs.phase = 'hold';
          cs.timer = 0;
        } else if (cs.phase === 'hold' && cs.timer >= 1.15) {
          cs.phase = 'to_player';
          cs.timer = 0;
        }
      } else {
        targetX = playerTargetX;
        targetZ = playerTargetZ;
        lerpRate = 4.2;
      }

      const alpha = Math.min(1, lerpRate * dt);
      this.camTarget.x += (targetX - this.camTarget.x) * alpha;
      this.camTarget.z += (targetZ - this.camTarget.z) * alpha;

      desiredPosX = this.camTarget.x + CAMERA.offsetX;
      desiredPosY = CAMERA.offsetY;
      desiredPosZ = this.camTarget.z + CAMERA.offsetZ;

      this.camPos.x += (desiredPosX - this.camPos.x) * alpha;
      this.camPos.y += (desiredPosY - this.camPos.y) * alpha;
      this.camPos.z += (desiredPosZ - this.camPos.z) * alpha;

      if (
        cs.phase === 'to_player' &&
        (cs.timer >= 0.9 || Math.hypot(this.camTarget.x - playerTargetX, this.camTarget.z - playerTargetZ) < 0.12)
      ) {
        this._forkCutscene = null;
        if (this.player.alive) {
          this.dialogue.play('firstFork', () => this.controls.setEnabled(true));
        }
      }
    } else {
      const activeHalfW = this.levelDirector.getWalkHalfWidthAtZ(this.player.z);
      const isWidened = activeHalfW > WORLD.halfWidth + 0.2;
      const panLimitX = Math.max(0, activeHalfW - (isWidened ? 3.2 : 3.6));
      const followFactor = isWidened ? 0.9 : 0.7;
      targetX = Math.max(-panLimitX, Math.min(panLimitX, this.player.x * followFactor));
      let camAnchorZ = Math.max(this.progressZ, this.player.z - 2.5);
      if (this.levelState === 'fork' && this.levelDirector.activeFork) {
        // Hold camera steady near the fork so the player walks all the way to the top before fading out
        camAnchorZ = Math.max(this.levelDirector.activeFork.midZ + 3.2, camAnchorZ);
      }
      targetZ = camAnchorZ + CAMERA.lookAheadZ;

      const alpha = Math.min(1, lerpRate * dt);
      this.camTarget.x += (targetX - this.camTarget.x) * alpha;
      this.camTarget.z += (targetZ - this.camTarget.z) * alpha;

      desiredPosX = this.camTarget.x + CAMERA.offsetX;
      desiredPosY = CAMERA.offsetY;
      desiredPosZ = this.camTarget.z + CAMERA.offsetZ;

      this.camPos.x += (desiredPosX - this.camPos.x) * alpha;
      this.camPos.y += (desiredPosY - this.camPos.y) * alpha;
      this.camPos.z += (desiredPosZ - this.camPos.z) * alpha;
    }

    // Subtle FOV punch during quick-swipe dash
    const targetFov = CAMERA.fov + (this.player.isDashing() ? CAMERA.dashFovBoost : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, 14 * dt);
      this.camera.updateProjectionMatrix();
    }

    // Impact shake decay (heavier slams linger slightly longer for earth-shaking feel)
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.005) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      const shakeDecay = this.shakeIntensity > 0.42 ? 8.5 : 16;
      this.shakeIntensity *= Math.exp(-shakeDecay * dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);
    this.camera.lookAt(this.camTarget.x, lookAtY, this.camTarget.z);
  }

  _getMaxGenerateZ() {
    if (this.levelState === 'fork' && this.levelDirector.activeFork) {
      const f = this.levelDirector.activeFork;
      return (f.visualEndZ ?? f.zEnd) - 2.0;
    }
    return null;
  }

  _updateExtraLights() {
    const sources = [];
    let minFireDist = Infinity;
    for (const b of this.levelDirector.bonfires) {
      const dist = Math.hypot(b.x - this.player.x, b.z - this.player.z);
      if (dist < minFireDist) minFireDist = dist;
      sources.push({
        x: b.x,
        z: b.z,
        radius: 8.5,
        strength: b.used ? 1.25 : 0.72,
        color: 0x4fc3f7,
        dist,
      });
    }
    for (const cb of this.levelDirector.campBonfires) {
      const dist = Math.hypot(cb.x - this.player.x, cb.z - this.player.z);
      if (dist < minFireDist) minFireDist = dist;
      sources.push({
        x: cb.x,
        z: cb.z,
        radius: 8.5,
        strength: 1.05,
        color: 0xff6b35,
        dist,
      });
    }
    if (this.player.alive && minFireDist <= 8.5) {
      this.audio.playFire();
    } else {
      this.audio.stopFire();
    }
    for (const c of this.levelDirector.chests) {
      if (c.variety !== 'lantern_pole') continue;
      sources.push({
        x: c.x,
        z: c.z,
        radius: 6.8,
        strength: 0.85,
        color: 0xffbe64,
        dist: Math.hypot(c.x - this.player.x, c.z - this.player.z),
      });
    }
    for (const lp of this.levelDirector.lanternPosts) {
      sources.push({
        x: lp.x,
        z: lp.z,
        radius: 8.2,
        strength: 1.0,
        color: 0xffbe62,
        dist: Math.hypot(lp.x - this.player.x, lp.z - this.player.z),
      });
    }
    if (sources.length > 6) {
      sources.sort((a, b) => a.dist - b.dist);
      sources.length = 6;
    }
    this.world.setExtraLights(sources);
  }

  _updateToastPosition() {
    const el = this.dom.toastEl;
    if (!el || this.menu.toastTimer <= 0 || !this.camera || !this.dom.frame) return;
    const rect = this.dom.frame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    this._hpProjVec.set(this.player.x, 2.35, this.player.z);
    this._hpProjVec.project(this.camera);
    if (this._hpProjVec.z > 1) return;

    const rawX = (this._hpProjVec.x * 0.5 + 0.5) * rect.width;
    const rawY = (-this._hpProjVec.y * 0.5 + 0.5) * rect.height;
    const halfW = el.offsetWidth ? el.offsetWidth * 0.5 : 0;
    const padX = Math.max(Math.min(88, rect.width * 0.25), halfW + 12);
    const x = Math.max(padX, Math.min(rect.width - padX, rawX));
    const y = Math.max(46, Math.min(rect.height - 60, rawY));
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  }

  _syncPlayerOnlyLayer() {
    this.player?.model?.root?.traverse((obj) => {
      obj.layers.enable(PLAYER_ONLY_LAYER);
    });
    this.world?.hemi?.layers.enable(PLAYER_ONLY_LAYER);
    this.world?.moonLight?.layers.enable(PLAYER_ONLY_LAYER);
    this.world?.lanternLight?.layers.enable(PLAYER_ONLY_LAYER);
  }

  _renderFrame() {
    this.lightPool?.update(this.camTarget);
    if (this._deathBlackout <= 0.001 || !this._fadeScene || !this._fadeMat) {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Pass 1: full world scene
    this.renderer.autoClear = true;
    this.renderer.render(this.scene, this.camera);

    // Pass 2: slow fade-to-black veil over the entire world
    this.renderer.autoClear = false;
    this.renderer.clearDepth();
    this._fadeMat.opacity = Math.min(1, this._deathBlackout);
    this.renderer.render(this._fadeScene, this._fadeCamera);

    // Pass 3: render ONLY the player model on top so they remain lit and in focus on pure black
    this._syncPlayerOnlyLayer();
    const prevFog = this.scene.fog;
    const prevBg = this.scene.background;
    this.scene.fog = null;
    this.scene.background = null;
    this.camera.layers.set(PLAYER_ONLY_LAYER);
    this.renderer.clearDepth();
    this.renderer.render(this.scene, this.camera);
    this.camera.layers.set(0);
    this.scene.fog = prevFog;
    this.scene.background = prevBg;
    this.renderer.autoClear = true;
  }

  _loop() {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(() => this._loop());

    const rawDt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += rawDt;
    this.menu.updateToast(rawDt);

    if (this._deathBlackout !== this._deathBlackoutTarget) {
      const rate = this._deathBlackoutTarget > this._deathBlackout ? 0.22 : 2.5;
      if (this._deathBlackout < this._deathBlackoutTarget) {
        this._deathBlackout = Math.min(this._deathBlackoutTarget, this._deathBlackout + rawDt * rate);
      } else {
        this._deathBlackout = Math.max(this._deathBlackoutTarget, this._deathBlackout - rawDt * rate);
      }
    }

    const lanternFrac = this.player.getLanternFraction();
    const maxGenZ = this._getMaxGenerateZ();
    this._updateExtraLights();

    // Crisp hitstop freeze-frame for weighty sword impacts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      this.world.update(rawDt * 0.4, this.elapsed, this.camTarget, this.player, lanternFrac, maxGenZ);
      this._syncAtmosphere();
      this.levelDirector.updateVisuals(rawDt * 0.4, this.elapsed, this.player);
      this._updateCamera(rawDt * 0.4);
      this._updateEnemyHpBars();
      this._updateInteractTooltips();
      this._updateToastPosition();
      this._renderFrame();
      return;
    }

    // Pause combat while the player inspects a wooden chest, Player Status UI, or debug level window
    if (this.pendingChestLoot || this.statusMenuOpen || this.debugLevelOpen) {
      this.world.update(rawDt, this.elapsed, this.camTarget, this.player, lanternFrac, maxGenZ);
      this._syncAtmosphere();
      this.levelDirector.updateVisuals(rawDt, this.elapsed, this.player);
      this.effects.update(rawDt);
      this._updateCamera(rawDt);
      this._updateEnemyHpBars();
      this._updateInteractTooltips();
      this._updateToastPosition();
      this.menu.updateHud(this.player);
      this._renderFrame();
      return;
    }

    const moveVec = this.controls.getMoveVector();

    this.world.update(rawDt, this.elapsed, this.camTarget, this.player, lanternFrac, maxGenZ);
    this._syncAtmosphere();
    this.levelDirector.updateVisuals(null, this.elapsed, this.player);
    this._updateToastPosition();

    this.player.update(rawDt, moveVec, this.enemies, this.controls.enabled);

    const obstacles = this.levelDirector.getObstacles();
    const canDashThrough = this.player.isDashing() && this.player.boons.dashAttack > 0;

    for (const enemy of this.enemies) {
      enemy.update(rawDt, this.player, this.camera, obstacles, this.enemies);

      if (checkSwordClash(this.player, enemy)) {
        this._handleSwordClash(enemy);
      }

      if (canDashThrough) {
        if (enemy.alive && !this.player.dashHitIds.has(enemy.id)) {
          const d = Math.hypot(enemy.x - this.player.x, enemy.z - this.player.z);
          if (d <= this.player.radius + enemy.radius + 0.55) {
            this.player.dashHitIds.add(enemy.id);
            const mult = [0, 0.25, 0.3, 0.4][this.player.boons.dashAttack] || 0.4;
            const dmg = this.oneHitKill
              ? Math.max(9999, Math.ceil(enemy.maxHp ?? enemy.hp))
              : Math.max(1, Math.round(this.player.getAttackDamage() * mult));
            const killed = enemy.damage(dmg, false);
            this.audio.playHit(false);
            const isTroll = enemy.kind === 'troll';
            this.effects.spawnBlood(enemy.x, isTroll ? 1.32 : 0.88, enemy.z, {
              count: 10,
              speed: 3.6,
              spreadY: 2.5,
              dirX: enemy.x - this.player.x,
              dirZ: enemy.z - this.player.z,
              arcSpread: 1.6,
              stainChance: 0.18,
              stainScale: 0.72,
            });
            if (enemy.variant === 'armored') {
              this.effects.spawnSparks(enemy.x, 0.95, enemy.z, {
                count: 6,
                speed: 5.2,
                spreadY: 2.5,
                flashIntensity: 1.4,
                flareScale: 0.45,
              });
            }
            const rect = this.dom.frame.getBoundingClientRect();
            this.effects.spawnFloatingText(
              this.camera,
              rect,
              enemy.x,
              isTroll ? 2.45 : 1.65,
              enemy.z,
              `${dmg}`,
              'enemy'
            );
            if (killed) this.onEnemyDefeated(enemy);
          }
        }
      } else {
        const isTroll = enemy.kind === 'troll';
        resolveEntityPair(this.player, enemy, isTroll ? 0.82 : 0.28, isTroll ? 0.18 : 0.72, moveVec);
      }
      resolveWorldBounds(enemy, obstacles, this.levelDirector.getWalkHalfWidthAtZ(enemy.z));
      enemy.syncTransform();
    }

    // Keep multiple enemies from overlapping each other (goblins yield to heavy troll)
    for (let i = 0; i < this.enemies.length; i++) {
      for (let j = i + 1; j < this.enemies.length; j++) {
        const a = this.enemies[i];
        const b = this.enemies[j];
        const wA = a.kind === 'troll' && b.kind !== 'troll' ? 0.15 : b.kind === 'troll' && a.kind !== 'troll' ? 0.85 : 0.5;
        resolveEntityPair(a, b, wA, 1 - wA);
      }
    }

    const backLimitZ = this.progressZ + WORLD.backSlack;
    resolveWorldBounds(
      this.player,
      obstacles,
      this.levelDirector.getWalkHalfWidthAtZ(this.player.z),
      this.forwardLimitZ,
      backLimitZ
    );

    // Final non-overlap pass after world/obstacle clamping
    if (!canDashThrough) {
      for (const enemy of this.enemies) {
        const isTroll = enemy.kind === 'troll';
        resolveEntityPair(this.player, enemy, isTroll ? 0.82 : 0.28, isTroll ? 0.18 : 0.72, moveVec);
        resolveWorldBounds(enemy, obstacles, this.levelDirector.getWalkHalfWidthAtZ(enemy.z));
        enemy.syncTransform();
      }
    }
    resolveWorldBounds(
      this.player,
      obstacles,
      this.levelDirector.getWalkHalfWidthAtZ(this.player.z),
      this.forwardLimitZ,
      backLimitZ
    );
    this.player.syncTransform();

    if (this.filik) {
      const filikHalfW = this.levelDirector.getWalkHalfWidthAtZ(this.filik.z);
      this.filik.update(rawDt, this.player, this.enemies, obstacles, filikHalfW);
      resolveEntityPair(this.player, this.filik, 0.2, 0.8);
      for (const enemy of this.enemies) {
        if (!enemy.alive) continue;
        const isTroll = enemy.kind === 'troll';
        resolveEntityPair(this.filik, enemy, isTroll ? 0.85 : 0.65, isTroll ? 0.15 : 0.35);
      }
      resolveWorldBounds(
        this.filik,
        obstacles,
        this.levelDirector.getWalkHalfWidthAtZ(this.filik.z),
        this.forwardLimitZ,
        backLimitZ + 4.0
      );
      this.filik.syncTransform();
      this._rescueCompanionIfTooFar(
        this.filik,
        FILIK.followOffsetX,
        FILIK.followOffsetZ,
        FILIK.teleportDist,
        obstacles,
        backLimitZ
      );
    }

    if (this.orianna) {
      const oriannaHalfW = this.levelDirector.getWalkHalfWidthAtZ(this.orianna.z);
      this.orianna.update(rawDt, this.player, this.enemies, obstacles, oriannaHalfW);
      resolveEntityPair(this.player, this.orianna, 0.2, 0.8);
      for (const enemy of this.enemies) {
        if (!enemy.alive) continue;
        const isTroll = enemy.kind === 'troll';
        resolveEntityPair(this.orianna, enemy, isTroll ? 0.85 : 0.65, isTroll ? 0.15 : 0.35);
      }
      resolveWorldBounds(
        this.orianna,
        obstacles,
        this.levelDirector.getWalkHalfWidthAtZ(this.orianna.z),
        this.forwardLimitZ,
        backLimitZ + 4.0
      );
      this.orianna.syncTransform();
      if (this.oriannaJoined && this.orianna.joined) {
        this._rescueCompanionIfTooFar(
          this.orianna,
          ORIANNA.followOffsetX,
          ORIANNA.followOffsetZ,
          ORIANNA.teleportDist,
          obstacles,
          backLimitZ
        );
      }
    }

    if (this.playerShieldHp > 0 && this.playerShieldTimer > 0) {
      this.playerShieldTimer = Math.max(0, this.playerShieldTimer - rawDt);
      if (this.playerShieldTimer <= 0) {
        this.playerShieldHp = 0;
        this.effects?.clearMagicShield?.(false);
      }
    }

    // Track upward-only progress
    if (this.player.z < this.progressZ) {
      this.progressZ = this.player.z;
    }

    this._updateLevelFlow();
    this._updateArrows(rawDt, obstacles);
    this._updateChests(rawDt);
    this._updateDeadBodies(rawDt);
    this._updateLanternRefills(rawDt);
    this._updatePuddleRipples(rawDt);
    this._updateBushLeaves(rawDt);
    this._updateFootsteps(rawDt, moveVec);

    this.effects.update(rawDt);
    this._updateCamera(rawDt);
    this._updateEnemyHpBars();
    this._updateInteractTooltips();
    this.dialogue.update();
    this.menu.updateHud(this.player);

    this._renderFrame();
  }

  _updateEnemyHpBars() {
    if (!this.dom.fxLayer || !this.camera) return;

    const activeEnemies = new Set();
    if (!this.immersiveMode) {
      const rect = this.dom.frame.getBoundingClientRect();
      for (const enemy of this.enemies) {
        if (!enemy.alive) continue;
        const headY = enemy.kind === 'troll' ? 2.45 : enemy.armored ? 1.65 : 1.5;
        this._hpProjVec.set(enemy.x, headY, enemy.z).project(this.camera);
        if (this._hpProjVec.z > 1) continue;

        const px = (this._hpProjVec.x * 0.5 + 0.5) * rect.width;
        const py = (-this._hpProjVec.y * 0.5 + 0.5) * rect.height;
        if (px < -40 || px > rect.width + 40 || py < -30 || py > rect.height + 30) {
          continue;
        }

        activeEnemies.add(enemy);
        let entry = this._enemyHpBars.get(enemy);
        if (!entry) {
          const wrap = document.createElement('div');
          wrap.className = 'enemy-hp-bar';
          const fill = document.createElement('div');
          fill.className = 'enemy-hp-fill';
          wrap.appendChild(fill);
          this.dom.fxLayer.appendChild(wrap);
          entry = { wrap, fill };
          this._enemyHpBars.set(enemy, entry);
        }

        entry.wrap.classList.toggle('is-troll', enemy.kind === 'troll');
        entry.wrap.style.left = `${px.toFixed(1)}px`;
        entry.wrap.style.top = `${py.toFixed(1)}px`;
        const pct = Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100));
        entry.fill.style.width = `${pct.toFixed(1)}%`;
      }
    }

    for (const [enemy, entry] of this._enemyHpBars.entries()) {
      if (!activeEnemies.has(enemy)) {
        entry.wrap.remove();
        this._enemyHpBars.delete(enemy);
      }
    }
  }

  _updateInteractTooltips() {
    if (!this.dom.fxLayer || !this.camera || !this.levelDirector) return;

    const activeTargets = new Set();
    const targetedByEnemy = this.enemies.some((enemy) => enemy.alive && enemy.aggroed);
    const canShow =
      !this.immersiveMode &&
      this.player?.alive &&
      !this.pendingChestLoot &&
      !this.pendingBonfire &&
      !this.statusMenuOpen &&
      !this.debugLevelOpen &&
      !this.dialogue?.isActive;

    if (canShow) {
      const rect = this.dom.frame.getBoundingClientRect();
      if (rect.width && rect.height) {
        const placeTooltip = (target, anchorY, isBody) => {
          this._hpProjVec.set(target.x, anchorY, target.z).project(this.camera);
          if (this._hpProjVec.z > 1) return;

          const px = (this._hpProjVec.x * 0.5 + 0.5) * rect.width;
          const py = (-this._hpProjVec.y * 0.5 + 0.5) * rect.height;
          if (px < -30 || px > rect.width + 30 || py < -30 || py > rect.height + 30) {
            return;
          }

          activeTargets.add(target);
          let el = this._interactTooltips.get(target);
          if (!el) {
            el = document.createElement('div');
            el.className = isBody ? 'interact-tooltip is-body' : 'interact-tooltip';
            el.textContent = '?';
            const phase = Math.abs(Math.sin(target.x * 1.7 + target.z * 0.9)) * 1.2;
            el.style.animationDelay = `-${phase.toFixed(2)}s`;
            this.dom.fxLayer.appendChild(el);
            this._interactTooltips.set(target, el);
          }

          el.classList.toggle('is-blocked', targetedByEnemy);
          el.style.left = `${px.toFixed(1)}px`;
          el.style.top = `${py.toFixed(1)}px`;
        };

        for (const chest of this.levelDirector.chests) {
          if (chest.opened) continue;
          placeTooltip(chest, 1.05, false);
        }

        for (const body of this.levelDirector.deadBodies) {
          if (body.interacted) continue;
          const anchorY = body.poseVariant === 1 && body.modelType === 'scout' ? 1.05 : 0.9;
          placeTooltip(body, anchorY, true);
        }
      }
    }

    for (const [target, el] of this._interactTooltips.entries()) {
      if (!activeTargets.has(target)) {
        el.remove();
        this._interactTooltips.delete(target);
      }
    }
  }

  _clearArrows() {
    for (const arrow of this.arrows) {
      this.scene.remove(arrow.mesh);
    }
    this.arrows = [];
  }

  _updateArrows(dt, obstacles) {
    if (this.arrows.length === 0) return;

    const arrowBlockLevel = this.player.boons?.blockArrow || 0;
    const arrowBlockChance = [0, 0.1, 0.2, 0.3][arrowBlockLevel] || 0;

    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const arrow = this.arrows[i];
      arrow.update(dt);

      if (arrow.alive) {
        // Trees (and solid world obstacles) block incoming arrows
        for (const obs of obstacles) {
          if (obs.kind !== 'tree' && obs.kind !== 'rock' && obs.kind !== 'rubble' && obs.kind !== 'fence') continue;
          const dist = Math.hypot(arrow.x - obs.x, arrow.z - obs.z);
          if (dist <= obs.radius + GOBLIN.archerArrowRadius) {
            arrow.alive = false;
            this.effects.spawnBurst(arrow.x, arrow.y, arrow.z, 0x8a6d4b, 5, 3.0, 2.0);
            break;
          }
        }
      }

      if (arrow.alive && arrow.owner === 'ally') {
        for (const enemy of this.enemies) {
          if (!enemy.alive) continue;
          const dist = Math.hypot(arrow.x - enemy.x, arrow.z - enemy.z);
          if (dist <= enemy.radius + FILIK.arrowRadius) {
            arrow.alive = false;
            const dmg = arrow.damage ?? FILIK.arrowDamage;
            const killed = enemy.damage(dmg, false);
            enemy.applyKnockback(arrow.vx, arrow.vz, 1.9);
            this.audio.playHit(false);
            const isTroll = enemy.kind === 'troll';
            this.effects.spawnBlood(enemy.x, isTroll ? 1.32 : 0.88, enemy.z, {
              count: 8,
              speed: 3.4,
              spreadY: 2.3,
              dirX: arrow.vx,
              dirZ: arrow.vz,
              arcSpread: 1.4,
              stainChance: 0.16,
              stainScale: 0.72,
            });
            if (enemy.variant === 'armored') {
              this.effects.spawnSparks(enemy.x, 0.95, enemy.z, {
                count: 5,
                speed: 4.8,
                spreadY: 2.2,
                flashIntensity: 1.25,
                flareScale: 0.4,
              });
            }
            const rect = this.dom.frame.getBoundingClientRect();
            this.effects.spawnFloatingText(
              this.camera,
              rect,
              enemy.x,
              isTroll ? 2.45 : 1.65,
              enemy.z,
              `${dmg}`,
              'enemy'
            );
            if (killed) this.onEnemyDefeated(enemy);
            break;
          }
        }
      } else if (arrow.alive && this.player.alive) {
        const dist = Math.hypot(arrow.x - this.player.x, arrow.z - this.player.z);
        if (dist <= this.player.radius + GOBLIN.archerArrowRadius) {
          if (this.player.isInvulnerable()) {
            if (!arrow.dodged) {
              arrow.dodged = true;
              const rect = this.dom.frame.getBoundingClientRect();
              this.effects.spawnFloatingText(
                this.camera,
                rect,
                this.player.x,
                1.9,
                this.player.z,
                'Dodge',
                'callout'
              );
            }
          } else if (arrowBlockChance > 0 && Math.random() < arrowBlockChance) {
            arrow.alive = false;
            this.audio.playSwordClash();
            this.hitstopTimer = 0.024;
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
            this.effects.spawnClashSparks(arrow.x, arrow.y, arrow.z);
            const rect = this.dom.frame.getBoundingClientRect();
            this.effects.spawnFloatingText(
              this.camera,
              rect,
              this.player.x,
              1.95,
              this.player.z,
              'BLOCKED',
              'callout'
            );
          } else {
            arrow.alive = false;
            const dmg = GOBLIN.archerArrowDamage;
            const killed = this.player.damage(dmg);
            this.player.applyKnockback(arrow.vx, arrow.vz, 2.6);
            this.audio.playPlayerHurt();
            this.hitstopTimer = 0.036;
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.3);
            this.effects.spawnBlood(this.player.x, 0.95, this.player.z, {
              count: 11,
              speed: 3.6,
              spreadY: 2.5,
              dirX: arrow.vx,
              dirZ: arrow.vz,
              arcSpread: 1.5,
              stainChance: 0.2,
              stainScale: 0.78,
            });
            this.effects.spawnSparks(this.player.x, 0.98, this.player.z, {
              count: 6,
              speed: 5.0,
              spreadY: 2.4,
              flashIntensity: 1.35,
              flareScale: 0.42,
            });

            const rect = this.dom.frame.getBoundingClientRect();
            this.effects.spawnFloatingText(
              this.camera,
              rect,
              this.player.x,
              1.85,
              this.player.z,
              `-${dmg}`,
              'player'
            );

            if (killed) {
              this._handlePlayerDeath();
            } else {
              if (this._lastPlayerHpDecrease > 0) {
                this._maybeTriggerOriannaSupport();
              }
              this._saveProgress();
            }
          }
        }
      }

      if (!arrow.alive) {
        this.scene.remove(arrow.mesh);
        this.arrows.splice(i, 1);
      }
    }
  }

  _updateFootsteps(dt, moveVec) {
    if (this._walkStepTimer === undefined) {
      this._walkStepTimer = 0.05;
    }

    const inPuddle = this._puddleState.get(this.player.id)?.inPuddle;
    const moving = this.player.alive && moveVec.mag > 0.08 && !this.player.isDashing();

    if (!moving) {
      this._walkStepTimer = Math.min(this._walkStepTimer, 0.05);
      return;
    }

    if (inPuddle) {
      // Puddle step SFX is handled by _updatePuddleRipples
      this._walkStepTimer = 0.12;
      return;
    }

    this._walkStepTimer -= dt * Math.min(1.15, Math.max(0.6, moveVec.mag));
    if (this._walkStepTimer <= 0) {
      this.audio.playWalkStep();
      this._walkStepTimer = 0.36;
    }
  }

  _updatePuddleRipples(dt) {
    const puddles = this.world.getPuddles();
    if (puddles.length === 0) return;

    // Ambient raindrop ripples on nearby puddles while raining
    if (this.world.rainIntensity > 0.2 && Math.random() < dt * 7.5 * this.world.rainIntensity) {
      const p = puddles[Math.floor(Math.random() * puddles.length)];
      if (Math.hypot(p.x - this.player.x, p.z - this.player.z) < 15) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * p.r * 0.75;
        this.effects.spawnPuddleRipple(
          p.x + Math.cos(a) * r,
          p.z + Math.sin(a) * r,
          p.r,
          false
        );
      }
    }

    const entities = [this.player, ...this.enemies];
    for (const entity of entities) {
      if (!entity.alive) continue;
      let state = this._puddleState.get(entity.id);
      if (!state) {
        state = { inPuddle: false, cooldown: 0 };
        this._puddleState.set(entity.id, state);
      }

      if (state.cooldown > 0) {
        state.cooldown = Math.max(0, state.cooldown - dt);
      }

      let steppedPuddle = null;
      for (const p of puddles) {
        if (Math.hypot(entity.x - p.x, entity.z - p.z) <= p.r * 0.95) {
          steppedPuddle = p;
          break;
        }
      }

      if (steppedPuddle) {
        const speed = Math.hypot(entity.vx, entity.vz);
        const isPlayer = entity === this.player;
        const dashing = isPlayer && this.player.isDashing();
        const justSteppedIn = !state.inPuddle;

        if (justSteppedIn || (speed > 0.35 && state.cooldown <= 0)) {
          this.effects.spawnPuddleRipple(
            entity.x,
            entity.z,
            steppedPuddle.r,
            isPlayer || dashing
          );
          if (isPlayer) {
            this.audio.playPuddleStep();
          }
          state.cooldown = dashing ? 0.1 : 0.35;
        }
        state.inPuddle = true;
      } else {
        state.inPuddle = false;
      }
    }
  }

  _updateBushLeaves(dt) {
    const bushes = this.world.getBushes();
    if (bushes.length === 0) return;

    const entities = [this.player, ...this.enemies];
    for (const entity of entities) {
      if (!entity.alive) continue;
      let state = this._bushState.get(entity.id);
      if (!state) {
        state = { inBush: false, cooldown: 0 };
        this._bushState.set(entity.id, state);
      }

      if (state.cooldown > 0) {
        state.cooldown = Math.max(0, state.cooldown - dt);
      }

      let steppedBush = null;
      for (const b of bushes) {
        if (Math.hypot(entity.x - b.x, entity.z - b.z) <= b.radius + entity.radius * 0.45) {
          steppedBush = b;
          break;
        }
      }

      if (steppedBush) {
        const speed = Math.hypot(entity.vx, entity.vz);
        const isPlayer = entity === this.player;
        const dashing = isPlayer && this.player.isDashing();
        const justEntered = !state.inBush;

        if (justEntered || (speed > 0.35 && state.cooldown <= 0)) {
          steppedBush.rustle = Math.max(steppedBush.rustle, dashing ? 1.0 : 0.72);
          this.effects.spawnLeaves(entity.x, 0.48, entity.z, {
            count: dashing ? 10 : justEntered ? 7 : 5,
            speed: dashing ? 3.2 : 2.1,
            spreadY: dashing ? 2.2 : 1.65,
            dirX: entity.vx,
            dirZ: entity.vz,
          });
          state.cooldown = dashing ? 0.12 : 0.32;
        }
        state.inBush = true;
      } else {
        state.inBush = false;
      }
    }
  }
}
