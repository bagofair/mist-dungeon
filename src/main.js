import './style.css';
import { Game } from './game/Game.js';
import { initPwa } from './pwa.js';

const versionBadge = document.getElementById('version-badge');
if (versionBadge) {
  versionBadge.textContent = `v${__APP_VERSION__}`;
}

const dom = {
  frame: document.getElementById('game-frame'),
  canvas: document.getElementById('game-canvas'),
  fxLayer: document.getElementById('fx-layer'),
  hpFill: document.getElementById('player-hp-fill'),
  hpText: document.getElementById('player-hp-text'),
  energyFrame: document.getElementById('energy-frame'),
  energyGhost: document.getElementById('player-energy-ghost'),
  energyFill: document.getElementById('player-energy-fill'),
  btnMute: document.getElementById('btn-mute'),
  btnInstall: document.getElementById('btn-install'),
  btnTitleInstall: document.getElementById('btn-title-install'),
  iosInstallModal: document.getElementById('ios-install-modal'),
  btnIosInstallClose: document.getElementById('btn-ios-install-close'),
  chkImmersive: document.getElementById('chk-immersive'),
  toastEl: document.getElementById('goblin-status-toast'),
  dialogueBox: document.getElementById('dialogue-box'),
  dialogueText: document.getElementById('dialogue-text'),
  bonfireMenu: document.getElementById('bonfire-menu'),
  btnBonfireRest: document.getElementById('btn-bonfire-rest'),
  btnBonfireTrain: document.getElementById('btn-bonfire-train'),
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
  btnChestTake: document.getElementById('btn-chest-take'),
  btnChestLeave: document.getElementById('btn-chest-leave'),
  deathScreen: document.getElementById('death-screen'),
  deathTapHint: document.getElementById('death-tap-hint'),
  btnRevive: document.getElementById('btn-revive'),
  deathChoices: document.getElementById('death-choices'),
  btnDeathRevive: document.getElementById('btn-death-revive'),
  btnDeathGiveup: document.getElementById('btn-death-giveup'),
  theEndScreen: document.getElementById('the-end-screen'),
  betaEndMenu: document.getElementById('beta-end-menu'),
  btnBetaReturn: document.getElementById('btn-beta-return'),
  lowHpVignette: document.getElementById('low-hp-vignette'),
  controlZone: document.getElementById('control-zone'),
  joystickEl: document.getElementById('joystick'),
  knobEl: document.getElementById('joystick-knob'),
  hintEl: document.getElementById('control-hint'),
  streakEl: document.getElementById('swipe-streak'),
  titleScreen: document.getElementById('title-screen'),
  btnContinue: document.getElementById('btn-continue'),
  continueDesc: document.getElementById('continue-desc'),
  btnNewGame: document.getElementById('btn-new-game'),
  introFade: document.getElementById('intro-fade'),
  loadingOverlay: document.getElementById('loading-overlay'),
  loadingSub: document.getElementById('loading-sub'),
  loadingBarFill: document.getElementById('loading-bar-fill'),
  loadingPct: document.getElementById('loading-pct'),
  loadingUpdatePrompt: document.getElementById('loading-update-prompt'),
  loadingUpdateMsg: document.getElementById('loading-update-msg'),
  btnUpdateNow: document.getElementById('btn-update-now'),
  btnUpdateLater: document.getElementById('btn-update-later'),
  titleError: document.getElementById('title-error'),
  titleErrorMsg: document.getElementById('title-error-msg'),
  btnDebugLevel: document.getElementById('btn-debug-level'),
  debugLevelMenu: document.getElementById('debug-level-menu'),
  debugLevelInfo: document.getElementById('debug-level-info'),
  debugLevelInput: document.getElementById('debug-level-input'),
  btnDebugImmortal: document.getElementById('btn-debug-immortal'),
  btnDebugOneHit: document.getElementById('btn-debug-one-hit'),
  btnDebugLevelApply: document.getElementById('btn-debug-level-apply'),
  btnDebugLevelClose: document.getElementById('btn-debug-level-close'),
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

const pwa = initPwa({
  installButtons: [dom.btnInstall, dom.btnTitleInstall],
  iosHintModal: dom.iosInstallModal,
  iosHintCloseBtn: dom.btnIosInstallClose,
  updatePromptEl: dom.loadingUpdatePrompt,
  updateMsgEl: dom.loadingUpdateMsg,
  btnUpdateNow: dom.btnUpdateNow,
  btnUpdateLater: dom.btnUpdateLater,
});

dom.titleError?.addEventListener('pointerdown', (e) => e.stopPropagation());

const game = new Game(dom);
game.onBeforeRevealTitle = () => pwa.checkForUpdateOnLoad();
game.init().catch((err) => {
  console.error("Failed to initialize Cursed Trail: Wylom's Domain:", err);
  const msg = err?.stack || err?.message || String(err);
  if (dom.titleError && dom.titleErrorMsg) {
    dom.titleErrorMsg.textContent = msg;
    dom.titleError.classList.remove('hidden');
    dom.loadingOverlay?.classList.add('loaded');
  } else {
    const sub = dom.loadingOverlay?.querySelector('.loading-sub');
    if (sub) {
      sub.textContent = 'Failed to load dungeon assets. Check console.';
      sub.classList.remove('hidden');
    }
  }
});
