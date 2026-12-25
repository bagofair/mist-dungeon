import './style.css';
import { Game } from './game/Game.js';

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
  controlZone: document.getElementById('control-zone'),
  joystickEl: document.getElementById('joystick'),
  knobEl: document.getElementById('joystick-knob'),
  hintEl: document.getElementById('control-hint'),
  streakEl: document.getElementById('swipe-streak'),
  introFade: document.getElementById('intro-fade'),
  loadingOverlay: document.getElementById('loading-overlay'),
};

const game = new Game(dom);
game.init().catch((err) => {
  console.error('Failed to initialize Mist Dungeon:', err);
  const sub = dom.loadingOverlay.querySelector('.loading-sub');
  if (sub) sub.textContent = 'Failed to load dungeon assets. Check console.';
});
