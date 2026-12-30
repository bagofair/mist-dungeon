import './style.css';
import { MenuController } from './game/ui/MenuController.js';

const dom = {
  hpFill: document.getElementById('player-hp-fill'),
  hpText: document.getElementById('player-hp-text'),
  energyFrame: document.getElementById('energy-frame'),
  energyGhost: document.getElementById('player-energy-ghost'),
  energyFill: document.getElementById('player-energy-fill'),
  toastEl: document.getElementById('goblin-status-toast'),
  dialogueBox: document.getElementById('dialogue-box'),
  dialogueText: document.getElementById('dialogue-text'),
  bonfireMenu: document.getElementById('bonfire-menu'),
  boonMenu: document.getElementById('boon-menu'),
  boonList: document.getElementById('boon-list'),
  btnDiary: document.getElementById('btn-diary'),
  diaryMenu: document.getElementById('diary-menu'),
  diaryEntries: document.getElementById('diary-entries'),
  btnDiaryClose: document.getElementById('btn-diary-close'),
  btnStatus: document.getElementById('btn-status'),
  statusMenu: document.getElementById('status-menu'),
  statusBody: document.getElementById('status-body'),
  btnStatusClose: document.getElementById('btn-status-close'),
  chestMenu: document.getElementById('chest-menu'),
  chestTitle: document.getElementById('chest-title'),
  chestCompare: document.getElementById('chest-compare'),
  btnChestLeave: document.getElementById('btn-chest-leave'),
  btnChestTake: document.getElementById('btn-chest-take'),
  deathScreen: document.getElementById('death-screen'),
  deathTapHint: document.getElementById('death-tap-hint'),
  btnRevive: document.getElementById('btn-revive'),
  deathChoices: document.getElementById('death-choices'),
  theEndScreen: document.getElementById('the-end-screen'),
  betaEndMenu: document.getElementById('beta-end-menu'),
  btnBetaReturn: document.getElementById('btn-beta-return'),
  lowHpVignette: document.getElementById('low-hp-vignette'),
  titleScreen: document.getElementById('title-screen'),
  loadingOverlay: document.getElementById('loading-overlay'),
};

const titleCoverBg = `url('${import.meta.env.BASE_URL}textures/title_cover.jpg')`;
if (dom.titleScreen) {
  dom.titleScreen.style.backgroundImage = titleCoverBg;
}
if (dom.loadingOverlay) {
  dom.loadingOverlay.style.backgroundImage = titleCoverBg;
}
if (dom.lowHpVignette) {
  dom.lowHpVignette.style.backgroundImage = `url('${import.meta.env.BASE_URL}textures/low_hp_vignette.jpg')`;
}

const menu = new MenuController(dom);
const mockControls = { enabled: true, setEnabled(v) { this.enabled = v; } };
const mockAudio = { unlock() {}, playBonfire() {} };

const mockPlayer = {
  hp: 84,
  maxHp: 100,
  getEnergyFraction: () => 0.72,
  getAttackDamage: () => 34,
  getDefense: () => 18,
  getMoveSpeed: () => 5.6,
  getAttackSpeedMultiplier: () => 1.2,
  boons: {
    atkSpeed: 1,
    knockback: 2,
    counter: 1,
    doubleSwing: 0,
    dashAttack: 1,
  },
  equipment: {
    sword: {
      type: 'sword',
      rank: 3,
      atk: 34,
      name: 'Knight’s Broadsword',
      skill: null,
    },
    armor: {
      type: 'armor',
      rank: 2,
      def: 18,
      name: 'Iron Vanguard Plate',
      skill: null,
    },
  },
};

const sampleWeaponLoot = {
  type: 'sword',
  rank: 4,
  atk: 46,
  name: 'Obsidian Greatsword of Swiftness',
  skill: 'r4_sword_atk_speed',
};

const sampleArmorLoot = {
  type: 'armor',
  rank: 4,
  def: 28,
  name: 'Ashen Warden Cuirass of Warding',
  skill: 'r4_armor_block',
};

const sampleDiary = [
  {
    title: '1st fire:',
    bullets: [
      'encounter a few goblins and found a purifying blue fire.',
      'learn Swift Blade (Lv. 1)',
    ],
  },
  {
    title: '2nd fire:',
    bullets: [
      'reached another purifying blue fire.',
      'learn to rest by the purifying flame',
    ],
  },
];

function clearAll() {
  menu.hideAllOverlays();
  if (dom.dialogueBox) {
    dom.dialogueBox.classList.add('hidden');
    dom.dialogueBox.classList.remove('voice-ethereal', 'is-bubble', 'speaker-player', 'speaker-npc');
    dom.dialogueBox.style.left = '';
    dom.dialogueBox.style.top = '';
    dom.dialogueBox.style.bottom = '';
    dom.dialogueBox.style.removeProperty('--tail-x');
  }
  dom.deathScreen?.classList.add('hidden');
  dom.deathScreen?.classList.remove('focused', 'awaiting-tap');
  dom.deathTapHint?.classList.add('hidden');
  dom.btnRevive?.classList.add('hidden');
  dom.deathChoices?.classList.add('hidden');
  dom.theEndScreen?.classList.add('hidden');
  dom.titleScreen?.classList.add('dismissed');
  dom.loadingOverlay?.classList.add('loaded');
  dom.toastEl?.classList.remove('visible');
}

function triggerUI(mode) {
  clearAll();
  menu.updateHud(mockPlayer);

  switch (mode) {
    case 'status':
      menu.openStatusMenu(mockPlayer, mockControls);
      break;
    case 'chest-weapon':
      menu.openChestLootModal(sampleWeaponLoot, mockPlayer, mockControls);
      break;
    case 'chest-armor':
      menu.openChestLootModal(sampleArmorLoot, mockPlayer, mockControls);
      break;
    case 'bonfire':
      menu.openBonfireMenu(mockControls);
      break;
    case 'boon':
      menu.openBoonMenu(
        mockPlayer,
        mockAudio,
        (boon) => {
          menu.hideAllOverlays();
          if (boon) menu.showToast(`Chosen · ${boon.name}`, 2.0);
        },
        () => {}
      );
      break;
    case 'diary':
      menu.openDiaryMenu(sampleDiary, mockControls, () => {});
      break;
    case 'title':
      dom.titleScreen?.classList.remove('dismissed');
      break;
    case 'loading':
      dom.loadingOverlay?.classList.remove('loaded');
      break;
    case 'the-end':
      dom.theEndScreen?.classList.remove('hidden');
      break;
    case 'death-first':
      if (dom.deathScreen) {
        dom.deathScreen.classList.remove('hidden');
        dom.deathScreen.classList.add('awaiting-tap');
        dom.deathTapHint?.classList.remove('hidden');
        dom.deathScreen.onclick = () => {
          dom.deathScreen.onclick = null;
          dom.deathScreen.classList.remove('awaiting-tap');
          dom.deathTapHint?.classList.add('hidden');
          dom.deathScreen.classList.add('focused');
          dom.deathChoices?.classList.remove('hidden');
          dom.dialogueBox?.classList.add('voice-ethereal');
          if (dom.dialogueText) dom.dialogueText.textContent = 'would you like a chance to try again?';
          dom.dialogueBox?.classList.remove('hidden');
        };
      }
      break;
    case 'death-regular':
      dom.deathScreen?.classList.remove('hidden');
      dom.btnRevive?.classList.remove('hidden');
      break;
    case 'dialogue-short':
      if (dom.dialogueBox) {
        dom.dialogueBox.classList.add('is-bubble', 'speaker-player');
        dom.dialogueBox.style.left = '50%';
        dom.dialogueBox.style.top = '52%';
        dom.dialogueBox.style.setProperty('--tail-x', '50%');
      }
      if (dom.dialogueText) dom.dialogueText.textContent = 'Ugh...';
      dom.dialogueBox?.classList.remove('hidden');
      break;
    case 'dialogue-knight':
      if (dom.dialogueBox) {
        dom.dialogueBox.classList.add('is-bubble', 'speaker-player');
        dom.dialogueBox.style.left = '50%';
        dom.dialogueBox.style.top = '52%';
        dom.dialogueBox.style.setProperty('--tail-x', '50%');
      }
      if (dom.dialogueText) dom.dialogueText.textContent = 'i remember leading an army for dungeon expedition';
      dom.dialogueBox?.classList.remove('hidden');
      break;
    case 'dialogue-npc':
      if (dom.dialogueBox) {
        dom.dialogueBox.classList.add('is-bubble', 'speaker-npc');
        dom.dialogueBox.style.left = '62%';
        dom.dialogueBox.style.top = '44%';
        dom.dialogueBox.style.setProperty('--tail-x', '68%');
      }
      if (dom.dialogueText) dom.dialogueText.textContent = "Ugh.. captain? I can't go anywhere";
      dom.dialogueBox?.classList.remove('hidden');
      break;
    case 'dialogue-long':
      if (dom.dialogueBox) {
        dom.dialogueBox.classList.add('is-bubble', 'speaker-npc');
        dom.dialogueBox.style.left = '50%';
        dom.dialogueBox.style.top = '52%';
        dom.dialogueBox.style.setProperty('--tail-x', '50%');
      }
      if (dom.dialogueText) {
        dom.dialogueText.textContent =
          "So your memory is gone too... All I remember is that we're a royal squad, sent by the King to explore this 'Demon's Domain.'";
      }
      dom.dialogueBox?.classList.remove('hidden');
      break;
    case 'dialogue-voice':
      dom.dialogueBox?.classList.add('voice-ethereal');
      if (dom.dialogueText) dom.dialogueText.textContent = "your life can't end here";
      dom.dialogueBox?.classList.remove('hidden');
      break;
    case 'toast':
      menu.showToast('Health Potion · +50% Vitality', 4.0);
      break;
    case 'low-hp':
      menu.updateHud({ ...mockPlayer, hp: 18 });
      break;
    case 'beta-end':
      dom.betaEndMenu?.classList.remove('hidden');
      break;
    case 'clear':
    default:
      break;
  }

  document.querySelectorAll('#sandbox-panel [data-ui]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.ui === mode);
  });
}

document.querySelectorAll('#sandbox-panel [data-ui]').forEach((btn) => {
  btn.addEventListener('click', () => triggerUI(btn.dataset.ui));
});

dom.btnStatus?.addEventListener('click', () => triggerUI('status'));
dom.btnDiary?.addEventListener('click', () => triggerUI('diary'));
dom.btnStatusClose?.addEventListener('click', () => triggerUI('clear'));
dom.btnDiaryClose?.addEventListener('click', () => triggerUI('clear'));
dom.btnChestLeave?.addEventListener('click', () => triggerUI('clear'));
dom.btnChestTake?.addEventListener('click', () => triggerUI('clear'));
dom.btnBetaReturn?.addEventListener('click', () => triggerUI('title'));

const params = new URLSearchParams(window.location.search);
triggerUI(params.get('ui') || 'status');
