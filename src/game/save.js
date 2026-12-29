const SAVE_KEY = 'mist_dungeon_save_v1';
const PREFS_KEY = 'mist_dungeon_prefs_v1';
const SAVE_VERSION = 1;

export function loadSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== SAVE_VERSION) return null;
    if (typeof data.level !== 'number' || data.level < 1) return null;
    if (typeof data.hp !== 'number' || data.hp <= 0) return null;
    return data;
  } catch {
    return null;
  }
}

export function writeSave(data) {
  try {
    window.localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({
        ...data,
        version: SAVE_VERSION,
        savedAt: Date.now(),
      })
    );
    return true;
  } catch {
    return false;
  }
}

export function clearSave() {
  try {
    window.localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions)
  }
}

export function loadPrefs() {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return {
        muted: false,
        immersiveMode: false,
        hasDiedOnce: false,
        seenIntro: false,
        seenFirstClear: false,
        seenFirstBonfire: false,
        seenSecondBonfire: false,
        seenSecondBonfireAfterRest: false,
        seenThirdBonfire: false,
        seenThirdBonfireAfterRest: false,
        seenFourthBonfire: false,
        seenFourthBonfireAfterRest: false,
        seenFifthBonfire: false,
        seenFifthBonfireAfterRest: false,
        seenSixthBonfire: false,
        seenSixthBonfireAfterRest: false,
        seenSeventhBonfire: false,
        seenSeventhBonfireAfterRest: false,
        seenFirstReviveWithFilik: false,
        seenFirstRevive: false,
        seenFirstFork: false,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      muted: Boolean(parsed?.muted),
      immersiveMode: Boolean(parsed?.immersiveMode),
      hasDiedOnce: Boolean(parsed?.hasDiedOnce),
      seenIntro: Boolean(parsed?.seenIntro),
      seenFirstClear: Boolean(parsed?.seenFirstClear),
      seenFirstBonfire: Boolean(parsed?.seenFirstBonfire),
      seenSecondBonfire: Boolean(parsed?.seenSecondBonfire),
      seenSecondBonfireAfterRest: Boolean(parsed?.seenSecondBonfireAfterRest),
      seenThirdBonfire: Boolean(parsed?.seenThirdBonfire),
      seenThirdBonfireAfterRest: Boolean(parsed?.seenThirdBonfireAfterRest),
      seenFourthBonfire: Boolean(parsed?.seenFourthBonfire),
      seenFourthBonfireAfterRest: Boolean(parsed?.seenFourthBonfireAfterRest),
      seenFifthBonfire: Boolean(parsed?.seenFifthBonfire),
      seenFifthBonfireAfterRest: Boolean(parsed?.seenFifthBonfireAfterRest),
      seenSixthBonfire: Boolean(parsed?.seenSixthBonfire),
      seenSixthBonfireAfterRest: Boolean(parsed?.seenSixthBonfireAfterRest),
      seenSeventhBonfire: Boolean(parsed?.seenSeventhBonfire),
      seenSeventhBonfireAfterRest: Boolean(parsed?.seenSeventhBonfireAfterRest),
      seenFirstReviveWithFilik: Boolean(parsed?.seenFirstReviveWithFilik),
      seenFirstRevive: Boolean(parsed?.seenFirstRevive),
      seenFirstFork: Boolean(parsed?.seenFirstFork),
    };
  } catch {
    return {
      muted: false,
      immersiveMode: false,
      hasDiedOnce: false,
      seenIntro: false,
      seenFirstClear: false,
      seenFirstBonfire: false,
      seenSecondBonfire: false,
      seenSecondBonfireAfterRest: false,
      seenThirdBonfire: false,
      seenThirdBonfireAfterRest: false,
      seenFourthBonfire: false,
      seenFourthBonfireAfterRest: false,
      seenFifthBonfire: false,
      seenFifthBonfireAfterRest: false,
      seenSixthBonfire: false,
      seenSixthBonfireAfterRest: false,
      seenSeventhBonfire: false,
      seenSeventhBonfireAfterRest: false,
      seenFirstReviveWithFilik: false,
      seenFirstRevive: false,
      seenFirstFork: false,
    };
  }
}

export function writePrefs(prefs) {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}
