import * as THREE from 'three';
import {
  CAMERA,
  CHEST,
  CLASH,
  EQUIPMENT,
  getDefaultEquipmentName,
  getEquipmentSkill,
  getRarityInfo,
  getStartingEquipment,
  GOBLIN,
  PLAYER,
  rollChestLoot,
  WORLD,
} from './config.js';
import { loadGothicTextures } from './textures.js';
import { GothicAudio } from './audio.js';
import { ForestWorld } from './world/ForestWorld.js';
import { Bonfire } from './world/Bonfire.js';
import { CampBonfire } from './world/CampBonfire.js';
import { Chest } from './world/Chest.js';
import { Player } from './entities/Player.js';
import { Goblin } from './entities/Goblin.js';
import { BottomControls } from './input/BottomControls.js';
import { Effects } from './systems/Effects.js';
import { resolveEntityPair, resolveWorldBounds } from './systems/Collision.js';
import { checkSwordClash, resolveGoblinAttack, resolvePlayerSwordSwing } from './systems/Combat.js';
import { clearSave, loadPrefs, loadSave, writePrefs, writeSave } from './save.js';
import { DIALOGUES } from './dialogues.js';

const BOON_POOL = [
  { id: 'atkSpeed', name: 'Swift Blade', max: 10, desc: 'Increase attack speed by 20%' },
  { id: 'knockback', name: 'Heavy Blow', max: 5, desc: 'Attacks can knock enemies back' },
  { id: 'counter', name: 'Swift Riposte', max: 5, desc: 'Counterattack immediately after a parry' },
  { id: 'doubleSwing', name: 'Twin Cleave', max: 5, desc: 'Unleash a follow-up double swing' },
  { id: 'dashAttack', name: 'Phantom Dash', max: 3, desc: 'Dash through enemies to slash them' },
];

export class Game {
  constructor(dom) {
    this.dom = dom;
    this.audio = new GothicAudio();
    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.toastTimer = 0;
    this.running = false;
    this.rafId = null;

    this.enemies = [];
    this.goblinPool = [];
    this.bonfires = [];
    this.campBonfires = [];
    this.chests = [];
    this.activeBonfire = null;
    this.pendingBonfire = null;
    this.pendingChestLoot = null;
    this.statusMenuOpen = false;
    this.seenFirstBonfire = false;
    this.seenSecondBonfire = false;
    this.seenSecondBonfireAfterRest = false;
    this.seenThirdBonfire = false;
    this.seenThirdBonfireAfterRest = false;
    this._pendingAfterRestDialogue = null;
    this.seenIntro = false;
    this.hasDiedOnce = false;
    this.bonfireCheckpoint = null;
    this.diaryEntries = [];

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

    // Camera target smoothing
    this.camTarget = new THREE.Vector3(0, 0.8, CAMERA.lookAheadZ);
    this.camPos = new THREE.Vector3(0, CAMERA.offsetY, CAMERA.offsetZ + CAMERA.lookAheadZ);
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

    this.textures = await loadGothicTextures(this.renderer);

    this.world = new ForestWorld(this.textures, Date.now() & 0xffffffff);
    this.scene.add(this.world.group);
    this.world.update(0, 0, this.camTarget, { x: 0, z: 0 });

    this.effects = new Effects(this.scene, this.dom.fxLayer);

    // Core Player
    this.player = new Player(this.textures);
    this.scene.add(this.player.model.root);
    this._wirePlayerHooks();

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
    this.seenFirstRevive = prefs.seenFirstRevive;
    if (prefs.muted) {
      this.audio.muted = true;
      this.dom.btnMute?.classList.add('muted');
    }

    const resumed = this._restoreProgress();

    this._updateHud();
    this.controls.setEnabled(false);
    this.dom.loadingOverlay.classList.add('loaded');

    if (this.dom.introFade) {
      this.dom.introFade.classList.add('fade-out');
    }

    this.running = true;
    this.clock.start();
    this._loop();

    if (resumed) {
      this.dom.btnContinue?.classList.remove('hidden');
      if (this.dom.continueDesc) {
        this.dom.continueDesc.textContent = `Level ${this.level}`;
      }
    } else {
      this.dom.btnContinue?.classList.add('hidden');
    }

    if (!this.dom.titleScreen) {
      this._startGameFlow(resumed);
    }
  }

  _dismissTitleScreen() {
    this.dom.titleScreen?.classList.add('dismissed');
  }

  _startGameFlow(isContinue) {
    this._dismissTitleScreen();

    if (isContinue || this.seenIntro) {
      window.setTimeout(() => {
        this.controls.setEnabled(true);
        if (isContinue && this.level > 1) {
          this.showToast(`Resumed · Level ${this.level}`, 1.8);
        } else if (!isContinue) {
          this.showToast('Into the Mist', 1.35);
        }
      }, 1150);
    } else {
      window.setTimeout(() => {
        this._playDialogue('intro', () => {
          this.seenIntro = true;
          this._savePrefs();
          this._saveProgress();
          this.controls.setEnabled(true);
        });
      }, 1300);
    }
  }

  _savePrefs() {
    writePrefs({
      muted: this.audio.muted,
      hasDiedOnce: this.hasDiedOnce,
      seenIntro: this.seenIntro,
      seenFirstClear: this.seenFirstClear,
      seenFirstBonfire: this.seenFirstBonfire,
      seenSecondBonfire: this.seenSecondBonfire,
      seenSecondBonfireAfterRest: this.seenSecondBonfireAfterRest,
      seenThirdBonfire: this.seenThirdBonfire,
      seenThirdBonfireAfterRest: this.seenThirdBonfireAfterRest,
      seenFirstRevive: this.seenFirstRevive,
    });
  }

  _cloneEquipment(equipment) {
    const fallback = getStartingEquipment();
    const cloneSlot = (slot, defSlot) => {
      if (!slot) return { ...defSlot, skill: null };
      const skill = getEquipmentSkill(slot.skill);
      return { ...slot, skill };
    };
    return {
      sword: cloneSlot(equipment?.sword, fallback.sword),
      armor: cloneSlot(equipment?.armor, fallback.armor),
    };
  }

  _sanitizeEquipment(raw) {
    const fallback = getStartingEquipment();
    if (!raw || typeof raw !== 'object') return fallback;

    const validRank = (r) => {
      const n = Math.floor(Number(r));
      return Number.isFinite(n) && n >= 1 && n <= EQUIPMENT.rarities.length ? n : null;
    };

    const sword = { ...fallback.sword };
    if (raw.sword && typeof raw.sword === 'object') {
      const rank = validRank(raw.sword.rank);
      const atk = Math.round(Number(raw.sword.atk));
      if (rank && Number.isFinite(atk) && atk > 0) {
        const skill = getEquipmentSkill(raw.sword.skill);
        const validSkill = skill && skill.slot === 'sword' && skill.rank === rank ? skill : null;
        sword.rank = rank;
        sword.atk = atk;
        sword.skill = validSkill;
        sword.name =
          typeof raw.sword.name === 'string' && raw.sword.name
            ? raw.sword.name
            : getDefaultEquipmentName('sword', rank, validSkill);
      }
    }

    const armor = { ...fallback.armor };
    if (raw.armor && typeof raw.armor === 'object') {
      const rank = validRank(raw.armor.rank);
      const def = Math.round(Number(raw.armor.def));
      if (rank && Number.isFinite(def) && def >= 0) {
        const skill = getEquipmentSkill(raw.armor.skill);
        const validSkill = skill && skill.slot === 'armor' && skill.rank === rank ? skill : null;
        armor.rank = rank;
        armor.def = def;
        armor.skill = validSkill;
        armor.name =
          typeof raw.armor.name === 'string' && raw.armor.name
            ? raw.armor.name
            : getDefaultEquipmentName('armor', rank, validSkill);
      }
    }

    return { sword, armor };
  }

  _saveProgress() {
    if (!this.player || !this.player.alive) {
      return;
    }
    writeSave({
      level: this.level,
      hp: Math.round(this.player.hp),
      lanternTimer: this.player.lanternTimer,
      boons: { ...this.player.boons },
      equipment: this._cloneEquipment(this.player.equipment),
      diaryEntries: this.diaryEntries,
      seenFirstBonfire: this.seenFirstBonfire,
      seenSecondBonfire: this.seenSecondBonfire,
      seenSecondBonfireAfterRest: this.seenSecondBonfireAfterRest,
      seenThirdBonfire: this.seenThirdBonfire,
      seenThirdBonfireAfterRest: this.seenThirdBonfireAfterRest,
      seenIntro: this.seenIntro,
      seenFirstClear: this.seenFirstClear,
      seenFirstRevive: this.seenFirstRevive,
      bonfireCheckpoint: this.bonfireCheckpoint,
    });
  }

  _restoreProgress() {
    const saved = loadSave();
    if (!saved) return false;

    this.level = Math.max(1, Math.floor(saved.level));
    this.player.hp = Math.max(1, Math.min(this.player.maxHp, saved.hp));
    if (typeof saved.lanternTimer === 'number' && Number.isFinite(saved.lanternTimer)) {
      this.player.lanternTimer = Math.max(0, Math.min(PLAYER.lanternDuration, saved.lanternTimer));
    }

    if (saved.boons && typeof saved.boons === 'object') {
      for (const boon of BOON_POOL) {
        const val = Number(saved.boons[boon.id]);
        if (Number.isFinite(val) && val >= 0) {
          this.player.boons[boon.id] = Math.min(boon.max, Math.floor(val));
        }
      }
    }

    this.player.equipment = this._sanitizeEquipment(saved.equipment);

    if (Array.isArray(saved.diaryEntries)) {
      this.diaryEntries = saved.diaryEntries.filter(
        (e) => e && typeof e.title === 'string' && Array.isArray(e.bullets)
      );
      if (this.diaryEntries.length > 0 && this.dom.btnDiary) {
        this.dom.btnDiary.classList.remove('hidden');
      }
    }

    this.seenFirstBonfire = this.seenFirstBonfire || Boolean(saved.seenFirstBonfire);
    this.seenSecondBonfire = this.seenSecondBonfire || Boolean(saved.seenSecondBonfire);
    this.seenSecondBonfireAfterRest =
      this.seenSecondBonfireAfterRest || Boolean(saved.seenSecondBonfireAfterRest);
    this.seenThirdBonfire = this.seenThirdBonfire || Boolean(saved.seenThirdBonfire);
    this.seenThirdBonfireAfterRest =
      this.seenThirdBonfireAfterRest || Boolean(saved.seenThirdBonfireAfterRest);
    this.seenIntro = this.seenIntro || Boolean(saved.seenIntro);
    this.seenFirstClear = this.seenFirstClear || Boolean(saved.seenFirstClear);
    this.seenFirstRevive = this.seenFirstRevive || Boolean(saved.seenFirstRevive);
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

  _playDialogue(linesOrSceneKey, onDone) {
    const rawLines =
      typeof linesOrSceneKey === 'string' ? DIALOGUES[linesOrSceneKey] : linesOrSceneKey;
    const lines = Array.isArray(rawLines)
      ? rawLines.filter((entry) => {
          const text = entry && typeof entry === 'object' ? entry.text : entry;
          return typeof text === 'string' && text.length > 0;
        })
      : [];

    const box = this.dom.dialogueBox;
    const textEl = this.dom.dialogueText;
    if (!box || !textEl || lines.length === 0) {
      onDone?.();
      return;
    }

    if (this._dialogueTimer) {
      window.clearInterval(this._dialogueTimer);
      this._dialogueTimer = null;
    }

    this.controls.setEnabled(false);
    let idx = 0;
    let lastTapAt = 0;
    let isTyping = false;
    let fullText = '';

    const stopTyping = () => {
      if (this._dialogueTimer) {
        window.clearInterval(this._dialogueTimer);
        this._dialogueTimer = null;
      }
      isTyping = false;
    };

    const showLine = () => {
      stopTyping();
      if (idx >= lines.length) {
        box.classList.add('hidden');
        box.classList.remove('voice-ethereal', 'dialogue-top');
        this._onDialogueTap = null;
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
      this._dialogueTimer = window.setInterval(() => {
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

    if (!this._dialogueBound) {
      this._dialogueBound = true;
      // Tap anywhere on the game viewport: first tap finishes typing, second tap advances
      this.dom.frame.addEventListener(
        'pointerdown',
        (e) => {
          if (!this._onDialogueTap) return;
          e.stopPropagation();
          e.preventDefault();
          this.audio.unlock();
          this._onDialogueTap();
        },
        { capture: true }
      );
    }

    this._onDialogueTap = () => {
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

  _openBonfireMenu() {
    this.controls.setEnabled(false);
    if (this.dom.bonfireMenu) {
      this.dom.bonfireMenu.classList.remove('hidden');
    }
  }

  _ordinal(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  _addDiaryEntry(learnedText) {
    const idx = this.diaryEntries.length + 1;
    let bullets;
    if (idx === 1) {
      bullets = [
        'Encounter few goblins and find a purifying blue fire',
        "The fire power makes me remember something I forgot, I'm not supposed to be alone! where are all my guild mates?",
        `Learn ${learnedText}`,
      ];
    } else if (idx === 2) {
      bullets = [
        "I remember that we are on our way to the ruined castle! but I still can't find my guild mates",
        `learn ${learnedText}`,
      ];
    } else if (idx === 3) {
      bullets = [
        'I found bolgan wounded after being attacked by a troll',
        `learn ${learnedText}`,
      ];
    } else {
      bullets = [
        'reached another purifying blue fire.',
        `learn ${learnedText}`,
      ];
    }
    this.diaryEntries.push({
      title: `${this._ordinal(idx)} fire:`,
      bullets,
    });
  }

  _openDiaryMenu() {
    if (!this.dom.diaryMenu || !this.dom.diaryEntries) {
      const afterScene = this._pendingAfterRestDialogue;
      this._pendingAfterRestDialogue = null;
      if (afterScene) {
        this._playDialogue(afterScene, () => {
          this.controls.setEnabled(true);
        });
      } else {
        this.controls.setEnabled(true);
      }
      return;
    }
    this.controls.setEnabled(false);
    this.dom.diaryEntries.innerHTML = '';
    for (const entry of this.diaryEntries) {
      const wrap = document.createElement('div');
      wrap.className = 'diary-entry';
      const title = document.createElement('div');
      title.className = 'diary-entry-title';
      title.textContent = entry.title;
      const ul = document.createElement('ul');
      ul.className = 'diary-entry-list';
      for (const line of entry.bullets) {
        const li = document.createElement('li');
        li.textContent = line;
        ul.appendChild(li);
      }
      wrap.append(title, ul);
      this.dom.diaryEntries.appendChild(wrap);
    }
    this.dom.diaryMenu.classList.remove('hidden', 'dismissing');
  }

  _closeDiaryMenu() {
    const resumeOrDialogue = () => {
      const afterScene = this._pendingAfterRestDialogue;
      this._pendingAfterRestDialogue = null;
      if (afterScene) {
        this._playDialogue(afterScene, () => {
          this.controls.setEnabled(true);
        });
      } else {
        this.controls.setEnabled(true);
      }
    };

    if (!this.dom.diaryMenu) {
      resumeOrDialogue();
      return;
    }
    if (this.dom.btnDiary) {
      this.dom.btnDiary.classList.remove('hidden');
    }
    this.dom.diaryMenu.classList.add('dismissing');
    window.setTimeout(() => {
      this.dom.diaryMenu.classList.add('hidden');
      this.dom.diaryMenu.classList.remove('dismissing');
      resumeOrDialogue();
    }, 420);
  }

  _openStatusMenu() {
    if (!this.dom.statusMenu || !this.dom.statusBody) return;
    if (this.statusMenuOpen) {
      this._closeStatusMenu();
      return;
    }
    if (!this.player || !this.player.alive) return;
    if (
      this.pendingChestLoot ||
      this.pendingBonfire ||
      this._onDialogueTap ||
      (this.dom.bonfireMenu && !this.dom.bonfireMenu.classList.contains('hidden')) ||
      (this.dom.boonMenu && !this.dom.boonMenu.classList.contains('hidden')) ||
      (this.dom.diaryMenu && !this.dom.diaryMenu.classList.contains('hidden')) ||
      (this.dom.deathScreen && !this.dom.deathScreen.classList.contains('hidden'))
    ) {
      return;
    }

    this._statusPrevControlsEnabled = this.controls.enabled;
    this.statusMenuOpen = true;
    this.controls.setEnabled(false);

    const body = this.dom.statusBody;
    body.innerHTML = '';

    // 1. Core combat stats
    const statsGrid = document.createElement('div');
    statsGrid.className = 'status-stats-grid';
    const statItems = [
      { label: 'ATK', value: `${this.player.getAttackDamage()}` },
      { label: 'DEF', value: `${this.player.getDefense()}` },
      { label: 'Speed', value: `${this.player.getMoveSpeed().toFixed(1)}` },
      { label: 'ATK Speed', value: `${this.player.getAttackSpeedMultiplier().toFixed(2)}x` },
    ];
    for (const s of statItems) {
      const box = document.createElement('div');
      box.className = 'status-stat-box';
      const lbl = document.createElement('span');
      lbl.className = 'status-stat-label';
      lbl.textContent = s.label;
      const val = document.createElement('span');
      val.className = 'status-stat-val';
      val.textContent = s.value;
      box.append(lbl, val);
      statsGrid.appendChild(box);
    }
    body.appendChild(statsGrid);

    // 2. Current equipment (Sword & Armor)
    const eqTitle = document.createElement('div');
    eqTitle.className = 'status-section-title';
    eqTitle.textContent = 'Equipment';
    body.appendChild(eqTitle);

    const eqList = document.createElement('div');
    eqList.className = 'status-equip-list';
    const slots = [
      { slotLabel: 'Sword', statLabel: 'ATK', item: this.player.equipment.sword, statVal: this.player.equipment.sword?.atk ?? 0 },
      { slotLabel: 'Armor', statLabel: 'DEF', item: this.player.equipment.armor, statVal: this.player.equipment.armor?.def ?? 0 },
    ];
    for (const entry of slots) {
      const item = entry.item;
      const rarity = getRarityInfo(item?.rank || 2);
      const card = document.createElement('div');
      card.className = 'chest-item-card';

      const head = document.createElement('div');
      head.className = 'chest-item-kicker';
      const left = document.createElement('span');
      left.textContent = entry.slotLabel;
      const right = document.createElement('span');
      right.className = `rarity-${rarity.rank}`;
      right.textContent = `${rarity.label} · ${entry.statLabel} ${entry.statVal}`;
      head.append(left, right);

      const name = document.createElement('div');
      name.className = `chest-item-name rarity-${rarity.rank}`;
      name.textContent = item?.name || entry.slotLabel;

      card.append(head, name);

      const skill = getEquipmentSkill(item?.skill);
      if (skill) {
        const skillEl = document.createElement('div');
        skillEl.className = 'chest-item-skill';
        const strong = document.createElement('strong');
        strong.textContent = `✦ ${skill.name}`;
        skillEl.append(strong, document.createTextNode(` — ${skill.desc}`));
        card.appendChild(skillEl);
      }

      eqList.appendChild(card);
    }
    body.appendChild(eqList);

    // 3. Learned skills (Bonfire Boons)
    const skillsTitle = document.createElement('div');
    skillsTitle.className = 'status-section-title';
    skillsTitle.textContent = 'Learned Skills';
    body.appendChild(skillsTitle);

    const learned = BOON_POOL.filter((b) => (this.player.boons[b.id] || 0) > 0);
    if (learned.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'status-empty';
      empty.textContent = 'No skills learned yet';
      body.appendChild(empty);
    } else {
      const skillsList = document.createElement('div');
      skillsList.className = 'status-skills-list';
      for (const boon of learned) {
        const lv = this.player.boons[boon.id];
        const row = document.createElement('div');
        row.className = 'status-skill-row';

        const head = document.createElement('div');
        head.className = 'status-skill-head';
        const title = document.createElement('span');
        title.className = 'status-skill-name';
        title.textContent = boon.name;
        const lvEl = document.createElement('span');
        lvEl.className = 'status-skill-lv';
        lvEl.textContent = `Lv. ${lv} / ${boon.max}`;
        head.append(title, lvEl);

        const desc = document.createElement('div');
        desc.className = 'status-skill-desc';
        desc.textContent = boon.desc;

        row.append(head, desc);
        skillsList.appendChild(row);
      }
      body.appendChild(skillsList);
    }

    this.dom.statusMenu.classList.remove('hidden');
  }

  _closeStatusMenu() {
    this.statusMenuOpen = false;
    if (this.dom.statusMenu) {
      this.dom.statusMenu.classList.add('hidden');
    }
    this.controls.setEnabled(
      this._statusPrevControlsEnabled !== undefined ? this._statusPrevControlsEnabled : true
    );
  }

  _finishBonfireStop(healFraction, toastMsg, learnedText = 'to rest by the flame') {
    const b = this.pendingBonfire;
    this.pendingBonfire = null;
    if (this.dom.bonfireMenu) this.dom.bonfireMenu.classList.add('hidden');
    if (this.dom.boonMenu) this.dom.boonMenu.classList.add('hidden');
    this.controls.setEnabled(false);

    this._addDiaryEntry(learnedText);

    if (this.diaryEntries.length === 2 && !this.seenSecondBonfireAfterRest) {
      this.seenSecondBonfireAfterRest = true;
      this._savePrefs();
      this._pendingAfterRestDialogue = 'secondBonfireAfterRest';
    } else if (this.diaryEntries.length === 3 && !this.seenThirdBonfireAfterRest) {
      this.seenThirdBonfireAfterRest = true;
      this._savePrefs();
      this._pendingAfterRestDialogue = 'thirdBonfireAfterRest';
    }

    const applyAndFadeIn = () => {
      if (healFraction > 0) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * healFraction);
      }
      this.player.energy = this.player.maxEnergy;
      this.player.refreshLantern();

      this.level += 1;
      this.levelState = 'travel';
      this.levelTriggerZ = Math.min(this.progressZ, b ? b.z : this.progressZ) - WORLD.levelGap;
      this.bonfireCheckpoint = {
        level: this.level,
        boons: { ...this.player.boons },
        equipment: this._cloneEquipment(this.player.equipment),
        diaryEntries: this.diaryEntries.map((e) => ({
          title: e.title,
          bullets: [...e.bullets],
        })),
        seenFirstBonfire: this.seenFirstBonfire,
        seenSecondBonfire: this.seenSecondBonfire,
        seenSecondBonfireAfterRest: this.seenSecondBonfireAfterRest,
        seenThirdBonfire: this.seenThirdBonfire,
        seenThirdBonfireAfterRest: this.seenThirdBonfireAfterRest,
        seenIntro: this.seenIntro,
      };
      this.showToast(toastMsg, 2.2);
      this._updateHud();
      this._saveProgress();

      if (this.dom.introFade) {
        this.dom.introFade.classList.add('fade-out');
      }
      window.setTimeout(() => {
        this._openDiaryMenu();
      }, 650);
    };

    if (this.dom.introFade) {
      this.dom.introFade.classList.remove('fade-out');
      window.setTimeout(applyAndFadeIn, 660);
    } else {
      applyAndFadeIn();
    }
  }

  _openBoonMenu() {
    const available = BOON_POOL.filter((b) => (this.player.boons[b.id] || 0) < b.max);
    if (available.length === 0) {
      this._finishBonfireStop(0.2, 'Mastery Complete · +20% Vitality', 'complete mastery');
      return;
    }

    // Shuffle and pick up to 3 boons
    const shuffled = [...available].sort(() => Math.random() - 0.5).slice(0, 3);
    if (this.dom.bonfireMenu) this.dom.bonfireMenu.classList.add('hidden');
    if (!this.dom.boonList || !this.dom.boonMenu) {
      this._finishBonfireStop(0.2, 'Restored +20% Vitality', 'to train by the flame');
      return;
    }

    this.dom.boonList.innerHTML = '';
    for (const boon of shuffled) {
      const curLv = this.player.boons[boon.id] || 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'menu-btn';
      btn.innerHTML = `
        <span class="menu-btn-head">
          <span class="menu-btn-title">${boon.name}</span>
          <span class="menu-btn-lv">Lv. ${curLv + 1} / ${boon.max}</span>
        </span>
        <span class="menu-btn-desc">${boon.desc}</span>
      `;
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.playBonfire();
        this.player.boons[boon.id] = curLv + 1;
        this._finishBonfireStop(0.2, `${boon.name} · +20% Vitality`, boon.name);
      });
      this.dom.boonList.appendChild(btn);
    }

    this.dom.boonMenu.classList.remove('hidden');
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

      // Gritty hit particles: sparks + olive-crimson splash
      const sparkColor = isInstantKill ? 0xff7a33 : isPhantom ? 0xffc66d : isCrit ? 0xf2b95c : 0xd6c8b2;
      this.effects.spawnBurst(enemy.x, 0.9, enemy.z, sparkColor, isInstantKill ? 12 : 5, 4.6, 2.8);
      this.effects.spawnBurst(enemy.x, 0.85, enemy.z, 0x73241c, isCrit || isInstantKill ? 10 : 6, 3.8, 3.4);

      const rect = this.dom.frame.getBoundingClientRect();
      this.effects.spawnFloatingText(
        this.camera,
        rect,
        enemy.x,
        1.65,
        enemy.z,
        isInstantKill ? 'EXECUTE!' : isCrit ? `${dmg}!` : `${dmg}`,
        isInstantKill || isCrit ? 'crit' : 'enemy'
      );

      if (stunned) {
        this.audio.playStun();
        this.effects.spawnFloatingText(this.camera, rect, enemy.x, 2.05, enemy.z, 'STUNNED', 'callout');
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
          this.audio.playSwordClash();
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
      if (!this.dom.energyFrame) return;
      this.dom.energyFrame.classList.add('empty-flash');
      window.clearTimeout(this._energyFlashTimer);
      this._energyFlashTimer = window.setTimeout(() => {
        this.dom.energyFrame.classList.remove('empty-flash');
      }, 220);
    };
  }

  _handleSwordClash(enemy) {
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
      const counterDmg = Math.round(this.player.getAttackDamage() * 1.15);
      const killed = enemy.damage(counterDmg, true);
      this.audio.playHit(true);
      this.effects.spawnBurst(enemy.x, 0.95, enemy.z, 0xf2b95c, 8, 4.4, 3.0);
      const rect = this.dom.frame.getBoundingClientRect();
      this.effects.spawnFloatingText(this.camera, rect, enemy.x, 2.25, enemy.z, `Counter ${counterDmg}!`, 'crit');
      if (killed) {
        this.onEnemyDefeated(enemy);
      }
    }
  }

  _getOrCreateGoblin(slotIndex) {
    if (this.goblinPool[slotIndex]) {
      return this.goblinPool[slotIndex];
    }
    const goblin = new Goblin(this.textures, GOBLIN.spawnX, GOBLIN.spawnZ, `goblin_${slotIndex + 1}`);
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
      resolveGoblinAttack(g, this.player, {
        onPlayerDodged: (player) => {
          const rect = this.dom.frame.getBoundingClientRect();
          this.effects.spawnFloatingText(this.camera, rect, player.x, 1.9, player.z, 'Dodge', 'callout');
        },
        onPlayerBlocked: (player, attacker) => {
          this.audio.playSwordClash();
          this.hitstopTimer = 0.032;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.16);
          const midX = (player.x + attacker.x) * 0.5;
          const midZ = (player.z + attacker.z) * 0.5;
          this.effects.spawnClashSparks(midX, 0.95, midZ);
          const rect = this.dom.frame.getBoundingClientRect();
          this.effects.spawnFloatingText(this.camera, rect, player.x, 1.95, player.z, 'BLOCKED', 'callout');
        },
        onPlayerHit: (player, dmg, killed) => {
          this.audio.playPlayerHurt();
          this.hitstopTimer = 0.04;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.38);
          this.effects.spawnBurst(player.x, 0.95, player.z, 0xa82824, 9, 4.0, 2.8);

          const rect = this.dom.frame.getBoundingClientRect();
          this.effects.spawnFloatingText(this.camera, rect, player.x, 1.85, player.z, `-${dmg}`, 'player');

          if (killed) {
            this._handlePlayerDeath();
          } else {
            this._saveProgress();
          }
        },
        onPlayerHeal: (player, actualHeal) => {
          if (actualHeal <= 0) return;
          this.audio.playPotionDrink();
          this.effects.spawnBurst(player.x, 0.95, player.z, 0x62d472, 10, 3.6, 2.8);
          const rect = this.dom.frame.getBoundingClientRect();
          this.effects.spawnFloatingText(this.camera, rect, player.x, 2.15, player.z, `+${actualHeal} HP`, 'heal');
          this._updateHud();
          this._saveProgress();
        },
      });
    };
    this.goblinPool[slotIndex] = goblin;
    this.scene.add(goblin.model.root);
    return goblin;
  }

  _spawnLevelEncounter() {
    const enemyCount =
      this.level >= GOBLIN.largePackStartLevel
        ? 1 + Math.floor(Math.random() * GOBLIN.largePackMaxEnemies)
        : Math.random() < GOBLIN.doubleSpawnChance
          ? 2
          : 1;
    const baseZ = this.player.z - WORLD.encounterSpawnAhead;
    const maxSpreadX = WORLD.halfWidth - 1.5;

    let coords;
    if (enemyCount === 1) {
      coords = [{ x: (Math.random() - 0.5) * 2 * maxSpreadX, z: baseZ }];
    } else if (enemyCount === 2) {
      coords = [
        { x: -1.4 - Math.random() * 1.1, z: baseZ },
        { x: 1.4 + Math.random() * 1.1, z: baseZ - 1.0 },
      ];
    } else {
      const slotWidth = (2 * maxSpreadX) / enemyCount;
      const jitterX = Math.min(0.4, slotWidth * 0.2);
      coords = Array.from({ length: enemyCount }, (_, i) => {
        const slotCenterX = -maxSpreadX + (i + 0.5) * slotWidth;
        const x = Math.max(
          -maxSpreadX,
          Math.min(maxSpreadX, slotCenterX + (Math.random() - 0.5) * 2 * jitterX)
        );
        const rowOffset = (i % 2) * 1.25;
        const z = baseZ - rowOffset - Math.random() * 0.85;
        return { x, z };
      });
    }

    for (const g of this.goblinPool) {
      g.alive = false;
      g.model.root.visible = false;
    }

    this.enemies = coords.map((pos, idx) => {
      const g = this._getOrCreateGoblin(idx);
      let variant = 'normal';
      if (this.level >= GOBLIN.armoredStartLevel && Math.random() < GOBLIN.armoredSpawnChance) {
        variant = 'armored';
      } else if (this.level >= GOBLIN.redStartLevel && Math.random() < GOBLIN.redSpawnChance) {
        variant = 'red';
      }
      g.reset(pos.x, pos.z, variant);
      return g;
    });

    // If 5 or more enemies spawn at once, place a real wood & red-fire camp bonfire
    if (enemyCount >= 5) {
      const fireZ = baseZ - 0.65;
      this.world.clearArea(0, fireZ, 1.5);
      const campFire = new CampBonfire(this.textures, 0, fireZ);
      this.scene.add(campFire.group);
      this.campBonfires.push(campFire);
    }

    this.levelState = 'combat';
    this.forwardLimitZ = -Infinity;
    return enemyCount;
  }

  _spawnBonfireLevel() {
    const bonfireZ = this.player.z - WORLD.bonfireAhead;
    this.world.clearArea(0, bonfireZ, 2.8);

    const hasWoundedMan =
      this.seenFirstBonfire && this.seenSecondBonfire && !this.seenThirdBonfire;
    const bonfire = new Bonfire(this.textures, 0, bonfireZ, { hasWoundedMan });
    this.scene.add(bonfire.group);
    this.bonfires.push(bonfire);
    this.activeBonfire = bonfire;

    this.levelState = 'rest';
    this.forwardLimitZ = -Infinity;
  }

  _clearCampBonfires() {
    for (const cb of this.campBonfires) {
      this.scene.remove(cb.group);
      cb.dispose();
    }
    this.campBonfires = [];
  }

  _clearChests() {
    for (const c of this.chests) {
      this.scene.remove(c.group);
      c.dispose();
    }
    this.chests = [];
    this.pendingChestLoot = null;
    if (this.dom.chestMenu) this.dom.chestMenu.classList.add('hidden');
  }

  _maybeSpawnChest(targetZ, chance = CHEST.spawnChance) {
    if (this.level < CHEST.startLevel) return;
    if (Math.random() >= chance) return;

    const worldObs = this.world.getObstacles();
    const maxX = WORLD.halfWidth - CHEST.radius - 0.45;

    const isClearSpot = (cx, cz, ignoreObs = null) => {
      if (
        worldObs.some(
          (obs) => obs !== ignoreObs && Math.hypot(obs.x - cx, obs.z - cz) < obs.radius + CHEST.radius + 0.45
        )
      ) {
        return false;
      }
      if (
        this.bonfires.some((b) => Math.hypot(b.x - cx, b.z - cz) < b.radius + CHEST.radius + 1.0)
      ) {
        return false;
      }
      if (
        this.campBonfires.some(
          (cb) => Math.hypot(cb.x - cx, cb.z - cz) < cb.radius + CHEST.radius + 0.9
        )
      ) {
        return false;
      }
      if (
        this.chests.some((c) => Math.hypot(c.x - cx, c.z - cz) < c.radius + CHEST.radius + 1.2)
      ) {
        return false;
      }
      return true;
    };

    const pickLandmarkSpots = (kind) => {
      const items = worldObs.filter((o) => o.kind === kind);
      let list = items.filter((o) => o.z <= this.player.z - 12 && Math.abs(o.z - targetZ) <= 9);
      if (list.length === 0) {
        list = items.filter((o) => o.z <= this.player.z - 12 && o.z >= this.player.z - 34);
      }
      return [...list].sort(() => Math.random() - 0.5);
    };

    const varieties = ['tree', 'rock', 'lantern_pole'].sort(() => Math.random() - 0.5);

    for (const variety of varieties) {
      if (variety === 'tree' || variety === 'rock') {
        const candidates = pickLandmarkSpots(variety);
        for (const landmark of candidates) {
          const nudgeX = variety === 'tree' ? (landmark.x >= 0 ? -0.22 : 0.22) : (Math.random() - 0.5) * 0.28;
          const cx = Math.max(-maxX, Math.min(maxX, landmark.x + nudgeX));
          const cz = landmark.z + landmark.radius + CHEST.radius + 0.14;
          if (!isClearSpot(cx, cz, landmark)) continue;

          const loot = rollChestLoot(this.level);
          const chest = new Chest(this.textures, cx, cz, loot, variety);
          this.scene.add(chest.group);
          this.chests.push(chest);
          return;
        }
      } else {
        // Wooden lantern pole with chest underneath
        for (let attempt = 0; attempt < 12; attempt++) {
          const cx = (Math.random() - 0.5) * 2 * (maxX - 0.3);
          const cz = targetZ + (Math.random() - 0.5) * 10;
          if (cz > this.player.z - 12) continue;
          if (!isClearSpot(cx, cz)) continue;

          const loot = rollChestLoot(this.level);
          const chest = new Chest(this.textures, cx, cz, loot, 'lantern_pole');
          this.scene.add(chest.group);
          this.chests.push(chest);
          return;
        }
      }
    }
  }

  _createEquipmentIcon(isSword, className = 'chest-slot-icon') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.9');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add(className);

    const addPath = (d) => {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    };

    if (isSword) {
      // Broadsword icon
      addPath('M14.5 17.5L3 6V3h3l11.5 11.5');
      addPath('M13 19l6-6');
      addPath('M16 16l4 4');
      addPath('M19 21l2-2');
    } else {
      // Armor / cuirass icon
      addPath('M8 3l4 2 4-2 4 3-2 4v9l-6 2-6-2v-9L4 6l4-3z');
      addPath('M12 5v16');
    }
    return svg;
  }

  _openChestLootModal(loot) {
    if (!this.dom.chestMenu || !this.dom.chestCompare) {
      this.player.equipItem(loot);
      this._saveProgress();
      return;
    }

    this.pendingChestLoot = loot;
    this.controls.setEnabled(false);

    const isSword = loot.type === 'sword';
    const current = isSword ? this.player.equipment.sword : this.player.equipment.armor;
    const typeLabel = isSword ? 'Weapon' : 'Armor';
    const statLabel = isSword ? 'ATK' : 'DEF';
    const foundVal = isSword ? loot.atk : loot.def;
    const currVal = isSword ? current.atk : current.def;
    const diff = foundVal - currVal;

    const foundRarity = getRarityInfo(loot.rank);
    const currRarity = getRarityInfo(current.rank);

    if (this.dom.chestTitle) {
      this.dom.chestTitle.replaceChildren(
        this._createEquipmentIcon(isSword, 'chest-slot-icon'),
        document.createTextNode(`Wooden Chest · ${typeLabel}`)
      );
    }

    const buildCard = ({ kicker, item, rarity, value, isFound, delta }) => {
      const card = document.createElement('div');
      card.className = `chest-item-card ${isFound ? 'is-found' : 'is-current'}`;

      const head = document.createElement('div');
      head.className = 'chest-item-kicker';
      const left = document.createElement('span');
      left.className = 'chest-item-kicker-left';
      left.append(this._createEquipmentIcon(isSword, 'chest-card-icon'), document.createTextNode(kicker));
      const right = document.createElement('span');
      right.className = `rarity-${rarity.rank}`;
      right.textContent = rarity.label;
      head.append(left, right);

      const name = document.createElement('div');
      name.className = `chest-item-name rarity-${rarity.rank}`;
      name.textContent = item.name;

      const statRow = document.createElement('div');
      statRow.className = 'chest-item-stat-row';
      const stat = document.createElement('span');
      stat.className = 'chest-item-stat';
      stat.textContent = `${statLabel} ${value}`;
      statRow.appendChild(stat);

      if (typeof delta === 'number') {
        const badge = document.createElement('span');
        const cls = delta > 0 ? 'better' : delta < 0 ? 'worse' : 'same';
        badge.className = `chest-stat-delta ${cls}`;
        badge.textContent =
          delta > 0 ? `+${delta} ▲` : delta < 0 ? `${delta} ▼` : '±0';
        statRow.appendChild(badge);
      }

      card.append(head, name, statRow);

      const skill = getEquipmentSkill(item.skill);
      if (skill) {
        const skillEl = document.createElement('div');
        skillEl.className = 'chest-item-skill';
        const strong = document.createElement('strong');
        strong.textContent = `✦ ${skill.name}`;
        skillEl.append(strong, document.createTextNode(` — ${skill.desc}`));
        card.appendChild(skillEl);
      }

      return card;
    };

    this.dom.chestCompare.innerHTML = '';
    this.dom.chestCompare.append(
      buildCard({
        kicker: 'Current',
        item: current,
        rarity: currRarity,
        value: currVal,
        isFound: false,
      }),
      buildCard({
        kicker: 'New',
        item: loot,
        rarity: foundRarity,
        value: foundVal,
        isFound: true,
        delta: diff,
      })
    );

    this.dom.chestMenu.classList.remove('hidden');
  }

  _closeChestLootModal(takeItem) {
    const loot = this.pendingChestLoot;
    this.pendingChestLoot = null;
    if (this.dom.chestMenu) {
      this.dom.chestMenu.classList.add('hidden');
    }

    if (takeItem && loot) {
      this.player.equipItem(loot);
      const isSword = loot.type === 'sword';
      const statText = isSword ? `ATK ${loot.atk}` : `DEF ${loot.def}`;
      this.showToast(`Equipped ${loot.name} · ${statText}`, 2.1);
      this._saveProgress();
    } else if (loot) {
      this.showToast('Kept current equipment', 1.4);
    }

    this.controls.setEnabled(true);
  }

  _updateChests(dt) {
    for (const chest of this.chests) {
      chest.update(dt, this.elapsed);
    }

    if (this.player.alive && !this.pendingChestLoot && this.controls.enabled) {
      for (const chest of this.chests) {
        if (chest.opened) continue;
        const dist = Math.hypot(this.player.x - chest.x, this.player.z - chest.z);
        if (dist <= chest.interactRadius) {
          chest.open();
          this.audio.playChestOpen();
          this.effects.spawnBurst(chest.x, 0.55, chest.z, 0xffcf70, 14, 4.0, 3.0);

          const loot = chest.loot;
          if (!loot) break;

          if (loot.type === 'potion') {
            this.audio.playPotionDrink();
            const before = this.player.hp;
            const healAmt = this.player.maxHp * loot.healFraction;
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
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
            this._updateHud();
            this._saveProgress();
          } else {
            this._openChestLootModal(loot);
          }
          break;
        }
      }
    }

    // Prune chests far behind the camera
    for (let i = this.chests.length - 1; i >= 0; i--) {
      if (this.chests[i].z > this.progressZ + 22) {
        this.scene.remove(this.chests[i].group);
        this.chests[i].dispose();
        this.chests.splice(i, 1);
      }
    }
  }

  _updateLevelFlow() {
    if (!this.player.alive) return;

    if (this.levelState === 'travel' && this.player.z <= this.levelTriggerZ) {
      if (this.level % WORLD.bonfireEvery === 0) {
        this._spawnBonfireLevel();
        this._maybeSpawnChest(this.player.z - WORLD.bonfireAhead);
      } else {
        const enemyCount = this._spawnLevelEncounter();
        const chestChance = enemyCount >= 5 ? CHEST.largePackSpawnChance : CHEST.spawnChance;
        this._maybeSpawnChest(this.player.z - WORLD.encounterSpawnAhead, chestChance);
      }
      this._updateHud();
    } else if (this.levelState === 'rest' && this.activeBonfire) {
      const b = this.activeBonfire;
      const dist = Math.hypot(this.player.x - b.x, this.player.z - b.z);
      if (!b.used && dist <= b.interactRadius) {
        b.ignite();
        this.audio.playBonfire();
        this.effects.spawnBurst(b.x, 0.7, b.z, 0x4fc3f7, 16, 4.4, 3.2);
        this.activeBonfire = null;
        this.pendingBonfire = b;
        this.controls.setEnabled(false);

        if (!this.seenFirstBonfire) {
          this.seenFirstBonfire = true;
          this._savePrefs();
          this._playDialogue('firstBonfire', () => this._openBonfireMenu());
        } else if (!this.seenSecondBonfire) {
          this.seenSecondBonfire = true;
          this._savePrefs();
          this._playDialogue('secondBonfire', () => this._openBonfireMenu());
        } else if (!this.seenThirdBonfire) {
          this.seenThirdBonfire = true;
          this._savePrefs();
          this._playDialogue('thirdBonfire', () => this._openBonfireMenu());
        } else {
          this._openBonfireMenu();
        }
      } else if (this.player.z <= b.z - 2.2) {
        // Player walked past without lighting
        this.level += 1;
        this.levelState = 'travel';
        this.levelTriggerZ = this.progressZ - WORLD.levelGap;
        this.activeBonfire = null;
        this._updateHud();
        this._saveProgress();
      }
    }

    // Prune old bonfires far behind the camera
    for (let i = this.bonfires.length - 1; i >= 0; i--) {
      if (this.bonfires[i].z > this.progressZ + 22) {
        this.scene.remove(this.bonfires[i].group);
        this.bonfires.splice(i, 1);
      }
    }

    // Prune old camp bonfires far behind the camera
    for (let i = this.campBonfires.length - 1; i >= 0; i--) {
      if (this.campBonfires[i].z > this.progressZ + 22) {
        this.scene.remove(this.campBonfires[i].group);
        this.campBonfires[i].dispose();
        this.campBonfires.splice(i, 1);
      }
    }
  }

  onEnemyDefeated(enemy) {
    this.audio.playGoblinDeath();
    this.effects.spawnBurst(enemy.x, 0.65, enemy.z, 0x5c6e3d, 14, 4.4, 3.6);

    const anyAlive = this.enemies.some((e) => e.alive);
    if (!anyAlive) {
      const clearedLevel = this.level;
      this.level += 1;
      this.levelState = 'travel';
      this.forwardLimitZ = -Infinity;
      this.levelTriggerZ = this.progressZ - WORLD.levelGap;
      this._updateHud();
      this._saveProgress();

      if (clearedLevel === 1 && !this.seenFirstClear) {
        this.seenFirstClear = true;
        this._savePrefs();
        this._saveProgress();
        this._playDialogue('firstClear', () => {
          this.controls.setEnabled(true);
        });
      }
    }
  }

  _handlePlayerDeath() {
    this.controls.setEnabled(false);
    this.pendingChestLoot = null;
    this.statusMenuOpen = false;
    if (this.dom.bonfireMenu) this.dom.bonfireMenu.classList.add('hidden');
    if (this.dom.boonMenu) this.dom.boonMenu.classList.add('hidden');
    if (this.dom.diaryMenu) this.dom.diaryMenu.classList.add('hidden');
    if (this.dom.statusMenu) this.dom.statusMenu.classList.add('hidden');
    if (this.dom.chestMenu) this.dom.chestMenu.classList.add('hidden');

    const screen = this.dom.deathScreen;
    const btnRevive = this.dom.btnRevive;
    const choices = this.dom.deathChoices;
    if (!screen) {
      this.resetRun();
      return;
    }

    btnRevive?.classList.add('hidden');
    choices?.classList.add('hidden');
    screen.classList.remove('hidden');

    if (!this.hasDiedOnce) {
      window.setTimeout(() => {
        this._playDialogue('firstDeath', () => {
          choices?.classList.remove('hidden');
        });
      }, 1350);
    } else {
      window.setTimeout(() => {
        btnRevive?.classList.remove('hidden');
      }, 900);
    }
  }

  reviveAtBonfire() {
    const isFirstRevive = !this.seenFirstRevive;
    this.hasDiedOnce = true;
    this.seenFirstRevive = true;
    this._savePrefs();

    const doRevive = () => {
      if (this.dom.deathScreen) this.dom.deathScreen.classList.add('hidden');
      this.dom.btnRevive?.classList.add('hidden');
      this.dom.deathChoices?.classList.add('hidden');

      const cp = this.bonfireCheckpoint;
      this.level = cp ? cp.level : 1;
      this.levelState = 'travel';
      this.progressZ = 0;
      this.levelTriggerZ = WORLD.firstTriggerZ;
      this.forwardLimitZ = -Infinity;
      this.pendingBonfire = null;

      for (const g of this.goblinPool) {
        g.alive = false;
        g.model.root.visible = false;
      }
      this.enemies = [];

      for (const b of this.bonfires) {
        this.scene.remove(b.group);
      }
      this.bonfires = [];
      this.activeBonfire = null;
      this._clearCampBonfires();
      this._clearChests();

      // Always keep the player's current equipment after dying (only reset on New Game / Give Up)
      const keptEquipment = this._cloneEquipment(this.player.equipment);
      this.player.reset();
      this.player.equipment = keptEquipment;

      if (cp) {
        this.player.boons = { ...this.player.boons, ...cp.boons };
        cp.equipment = this._cloneEquipment(keptEquipment);
        this.diaryEntries = cp.diaryEntries.map((e) => ({
          title: e.title,
          bullets: [...e.bullets],
        }));
        if (this.diaryEntries.length > 0) {
          this.dom.btnDiary?.classList.remove('hidden');
        }
      } else {
        this.diaryEntries = [];
        this.dom.btnDiary?.classList.add('hidden');
      }

      this.camTarget.set(0, 0.8, CAMERA.lookAheadZ);
      this.camPos.set(0, CAMERA.offsetY, CAMERA.offsetZ + CAMERA.lookAheadZ);
      this.world.reset(Date.now() & 0xffffffff);

      // Show the lit bonfire physically next to the player when revived at a bonfire checkpoint
      if (cp) {
        const bx = 1.6;
        const bz = 1.2;
        this.world.clearArea(bx, bz, 2.2);
        const bonfire = new Bonfire(this.textures, bx, bz);
        bonfire.ignite();
        this.scene.add(bonfire.group);
        this.bonfires.push(bonfire);
      }

      this._updateHud();
      this._saveProgress();

      const finishRevive = () => {
        if (isFirstRevive) {
          this._playDialogue('firstRevive', () => {
            this.controls.setEnabled(true);
          });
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
      if (this.dom.theEndScreen) {
        this.dom.theEndScreen.classList.remove('hidden');
      }
      if (this.dom.introFade) {
        this.dom.introFade.classList.add('fade-out');
      }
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

    const goTitle = () => {
      this.dom.theEndScreen?.classList.add('hidden');
      this.dom.btnContinue?.classList.add('hidden');
      this.dom.titleScreen?.classList.remove('dismissed');
      this.controls.setEnabled(false);
      if (this.dom.introFade) {
        this.dom.introFade.classList.add('fade-out');
      }
    };

    if (this.dom.introFade) {
      this.dom.introFade.classList.remove('fade-out');
      window.setTimeout(goTitle, 460);
    } else {
      goTitle();
    }
  }

  resetRun({ silentToast = false } = {}) {
    if (this._dialogueTimer) {
      window.clearInterval(this._dialogueTimer);
      this._dialogueTimer = null;
    }
    this._onDialogueTap = null;

    this.level = 1;
    this.levelState = 'travel';
    this.progressZ = 0;
    this.levelTriggerZ = WORLD.firstTriggerZ;
    this.forwardLimitZ = -Infinity;
    this.bonfireCheckpoint = null;
    this.pendingBonfire = null;
    this._pendingAfterRestDialogue = null;
    this.diaryEntries = [];

    if (this.dom.bonfireMenu) this.dom.bonfireMenu.classList.add('hidden');
    if (this.dom.boonMenu) this.dom.boonMenu.classList.add('hidden');
    if (this.dom.diaryMenu) this.dom.diaryMenu.classList.add('hidden');
    this.statusMenuOpen = false;
    if (this.dom.statusMenu) this.dom.statusMenu.classList.add('hidden');
    if (this.dom.btnDiary) this.dom.btnDiary.classList.add('hidden');
    if (this.dom.dialogueBox) this.dom.dialogueBox.classList.add('hidden');
    if (this.dom.deathScreen) this.dom.deathScreen.classList.add('hidden');
    if (this.dom.theEndScreen) this.dom.theEndScreen.classList.add('hidden');
    this.dom.btnRevive?.classList.add('hidden');
    this.dom.deathChoices?.classList.add('hidden');
    this.controls.setEnabled(true);

    for (const g of this.goblinPool) {
      g.alive = false;
      g.model.root.visible = false;
    }
    this.enemies = [];

    for (const b of this.bonfires) {
      this.scene.remove(b.group);
    }
    this.bonfires = [];
    this.activeBonfire = null;
    this._clearCampBonfires();
    this._clearChests();

    this.player.reset();
    this._puddleState.clear();
    this.camTarget.set(0, 0.8, CAMERA.lookAheadZ);
    this.camPos.set(0, CAMERA.offsetY, CAMERA.offsetZ + CAMERA.lookAheadZ);
    this.world.reset(Date.now() & 0xffffffff);

    if (!silentToast) {
      this.showToast('Into the Mist', 1.35);
    }
    this._updateHud();
    clearSave();
  }

  showToast(text, duration = 1.6) {
    this.dom.toastEl.textContent = text;
    this.dom.toastEl.classList.add('visible');
    this.toastTimer = duration;
  }

  _bindHudButtons() {
    this.dom.theEndScreen?.addEventListener('pointerdown', () => {
      this.audio.unlock();
      this._returnToTitleFromEnd();
    });

    this.dom.btnContinue?.addEventListener('click', () => {
      this.audio.unlock();
      this._startGameFlow(true);
    });

    this.dom.btnNewGame?.addEventListener('click', () => {
      this.audio.unlock();
      this.hasDiedOnce = false;
      this.seenIntro = false;
      this.seenFirstClear = false;
      this.seenFirstBonfire = false;
      this.seenSecondBonfire = false;
      this.seenSecondBonfireAfterRest = false;
      this.seenThirdBonfire = false;
      this.seenThirdBonfireAfterRest = false;
      this.seenFirstRevive = false;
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

    this.dom.btnRevive?.addEventListener('click', () => {
      this.audio.unlock();
      this.reviveAtBonfire();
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
      this._openDiaryMenu();
    });

    this.dom.btnDiaryClose?.addEventListener('click', () => {
      this.audio.unlock();
      this._closeDiaryMenu();
    });

    this.dom.btnStatus?.addEventListener('click', () => {
      this.audio.unlock();
      this._openStatusMenu();
    });

    this.dom.btnStatusClose?.addEventListener('click', () => {
      this.audio.unlock();
      this._closeStatusMenu();
    });

    this.dom.btnBonfireRest?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playBonfire();
      this._finishBonfireStop(0.5, 'Rested · +50% Vitality', 'to rest by the purifying flame');
    });

    this.dom.btnBonfireTrain?.addEventListener('click', () => {
      this.audio.unlock();
      this._openBoonMenu();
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

  _getObstacles() {
    const worldObs = this.world.getObstacles();
    if (this.bonfires.length === 0 && this.campBonfires.length === 0 && this.chests.length === 0) {
      return worldObs;
    }
    return [...worldObs, ...this.bonfires, ...this.campBonfires, ...this.chests];
  }

  _updateCamera(dt) {
    const panLimitX = Math.max(0, WORLD.halfWidth - 3.6);
    const targetX = Math.max(-panLimitX, Math.min(panLimitX, this.player.x * 0.7));
    const camAnchorZ = Math.max(this.progressZ, this.player.z - 2.5);
    const targetZ = camAnchorZ + CAMERA.lookAheadZ;

    this.camTarget.x += (targetX - this.camTarget.x) * Math.min(1, CAMERA.followLerp * dt);
    this.camTarget.z += (targetZ - this.camTarget.z) * Math.min(1, CAMERA.followLerp * dt);

    const desiredPosX = this.camTarget.x + CAMERA.offsetX;
    const desiredPosY = CAMERA.offsetY;
    const desiredPosZ = this.camTarget.z + CAMERA.offsetZ;

    this.camPos.x += (desiredPosX - this.camPos.x) * Math.min(1, CAMERA.followLerp * dt);
    this.camPos.y += (desiredPosY - this.camPos.y) * Math.min(1, CAMERA.followLerp * dt);
    this.camPos.z += (desiredPosZ - this.camPos.z) * Math.min(1, CAMERA.followLerp * dt);

    // Subtle FOV punch during quick-swipe dash
    const targetFov = CAMERA.fov + (this.player.isDashing() ? CAMERA.dashFovBoost : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, 14 * dt);
      this.camera.updateProjectionMatrix();
    }

    // Impact shake decay
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.005) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-16 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);
    this.camera.lookAt(this.camTarget.x, 0.5, this.camTarget.z);
  }

  _updateHud() {
    const pct = Math.max(0, Math.min(100, (this.player.hp / this.player.maxHp) * 100));
    this.dom.hpFill.style.width = `${pct}%`;
    this.dom.hpText.textContent = `${Math.ceil(this.player.hp)} / ${this.player.maxHp}`;

    const energyPct = (this.player.getEnergyFraction() * 100).toFixed(1);
    this.dom.energyFill.style.width = `${energyPct}%`;
    this.dom.energyGhost.style.width = `${energyPct}%`;
  }

  _loop() {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(() => this._loop());

    const rawDt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += rawDt;

    if (this.toastTimer > 0) {
      this.toastTimer -= rawDt;
      if (this.toastTimer <= 0) {
        this.dom.toastEl.classList.remove('visible');
      }
    }

    const lanternFrac = this.player.getLanternFraction();

    // Crisp hitstop freeze-frame for weighty sword impacts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      this.world.update(rawDt * 0.4, this.elapsed, this.camTarget, this.player, lanternFrac);
      for (const b of this.bonfires) b.update(this.elapsed);
      for (const cb of this.campBonfires) cb.update(this.elapsed);
      for (const c of this.chests) c.update(rawDt * 0.4, this.elapsed);
      this._updateCamera(rawDt * 0.4);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Pause combat while the player inspects a wooden chest or the Player Status UI
    if (this.pendingChestLoot || this.statusMenuOpen) {
      this.world.update(rawDt, this.elapsed, this.camTarget, this.player, lanternFrac);
      for (const b of this.bonfires) b.update(this.elapsed);
      for (const cb of this.campBonfires) cb.update(this.elapsed);
      for (const c of this.chests) c.update(rawDt, this.elapsed);
      this.effects.update(rawDt);
      this._updateCamera(rawDt);
      this._updateHud();
      this.renderer.render(this.scene, this.camera);
      return;
    }

    const moveVec = this.controls.getMoveVector();

    this.world.update(rawDt, this.elapsed, this.camTarget, this.player, lanternFrac);
    for (const b of this.bonfires) b.update(this.elapsed);
    for (const cb of this.campBonfires) cb.update(this.elapsed);

    this.player.update(rawDt, moveVec, this.enemies, this.controls.enabled);

    const obstacles = this._getObstacles();

    const canDashThrough = this.player.isDashing() && this.player.boons.dashAttack > 0;

    for (const enemy of this.enemies) {
      enemy.update(rawDt, this.player, this.camera, obstacles);

      // Simultaneous attack -> ordinary blade clash with sparks, mutual recoil, & 2/3-clash stun!
      if (checkSwordClash(this.player, enemy)) {
        this._handleSwordClash(enemy);
      }

      if (canDashThrough) {
        if (enemy.alive && !this.player.dashHitIds.has(enemy.id)) {
          const d = Math.hypot(enemy.x - this.player.x, enemy.z - this.player.z);
          if (d <= this.player.radius + enemy.radius + 0.55) {
            this.player.dashHitIds.add(enemy.id);
            const mult = [0, 0.25, 0.3, 0.4][this.player.boons.dashAttack] || 0.4;
            const dmg = Math.max(1, Math.round(this.player.getAttackDamage() * mult));
            const killed = enemy.damage(dmg, false);
            this.audio.playHit(false);
            this.effects.spawnBurst(enemy.x, 0.9, enemy.z, 0xd6c8b2, 5, 4.2, 2.4);
            const rect = this.dom.frame.getBoundingClientRect();
            this.effects.spawnFloatingText(this.camera, rect, enemy.x, 1.65, enemy.z, `${dmg}`, 'enemy');
            if (killed) this.onEnemyDefeated(enemy);
          }
        }
      } else {
        resolveEntityPair(this.player, enemy, 0.28, 0.72, moveVec);
      }
      resolveWorldBounds(enemy, obstacles, WORLD.halfWidth);
      enemy.syncTransform();
    }

    // Keep multiple goblins from overlapping each other
    for (let i = 0; i < this.enemies.length; i++) {
      for (let j = i + 1; j < this.enemies.length; j++) {
        resolveEntityPair(this.enemies[i], this.enemies[j], 0.5, 0.5);
      }
    }

    const backLimitZ = this.progressZ + WORLD.backSlack;
    resolveWorldBounds(this.player, obstacles, WORLD.halfWidth, this.forwardLimitZ, backLimitZ);

    // Final non-overlap pass after world/obstacle clamping
    if (!canDashThrough) {
      for (const enemy of this.enemies) {
        resolveEntityPair(this.player, enemy, 0.28, 0.72, moveVec);
        resolveWorldBounds(enemy, obstacles, WORLD.halfWidth);
        enemy.syncTransform();
      }
    }
    resolveWorldBounds(this.player, obstacles, WORLD.halfWidth, this.forwardLimitZ, backLimitZ);
    this.player.syncTransform();

    // Track upward-only progress
    if (this.player.z < this.progressZ) {
      this.progressZ = this.player.z;
    }

    this._updateLevelFlow();
    this._updateChests(rawDt);
    this._updatePuddleRipples(rawDt);
    this._updateFootsteps(rawDt, moveVec);

    this.effects.update(rawDt);
    this._updateCamera(rawDt);
    this._updateHud();

    this.renderer.render(this.scene, this.camera);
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
      this._walkStepTimer = 0.26;
    }
  }

  _updatePuddleRipples(dt) {
    const puddles = this.world.getPuddles();
    if (puddles.length === 0) return;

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
          state.cooldown = dashing ? 0.1 : 0.24;
        }
        state.inPuddle = true;
      } else {
        state.inPuddle = false;
      }
    }
  }
}
