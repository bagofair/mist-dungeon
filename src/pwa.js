import { registerSW } from 'virtual:pwa-register';

const RELOAD_GUARD_KEY = 'mist_reloaded_ver';

function isStandaloneMode() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function isIosSafari() {
  const ua = window.navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIos && isSafari;
}

function shortVersion(ver) {
  if (!ver) return '';
  return ver.length > 8 ? ver.slice(0, 7) : ver;
}

export function initPwa({
  installButtons = [],
  iosHintModal,
  iosHintCloseBtn,
  updatePromptEl,
  updateMsgEl,
  btnUpdateNow,
  btnUpdateLater,
}) {
  let deferredInstallPrompt = null;
  let swUpdateFn = null;
  let swNeedsRefresh = false;
  let latestRemoteVersion = null;
  let updateDismissed = false;
  let updatePromiseResolve = null;

  const validInstallBtns = installButtons.filter(Boolean);

  function setInstallButtonsVisible(visible) {
    for (const btn of validInstallBtns) {
      btn.classList.toggle('hidden', !visible);
    }
  }

  function refreshInstallVisibility() {
    if (isStandaloneMode()) {
      setInstallButtonsVisible(false);
      return;
    }
    const canShow = Boolean(deferredInstallPrompt) || isIosSafari();
    setInstallButtonsVisible(canShow);
  }

  refreshInstallVisibility();

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    refreshInstallVisibility();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    setInstallButtonsVisible(false);
    iosHintModal?.classList.add('hidden');
  });

  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', () => {
    refreshInstallVisibility();
  });

  async function handleInstallClick(e) {
    e?.stopPropagation();
    if (deferredInstallPrompt) {
      try {
        deferredInstallPrompt.prompt();
        const { outcome } = await deferredInstallPrompt.userChoice;
        if (outcome === 'accepted') {
          deferredInstallPrompt = null;
          setInstallButtonsVisible(false);
        }
      } catch {
        // Ignore prompt cancellation errors
      }
      return;
    }
    if (isIosSafari() && iosHintModal) {
      iosHintModal.classList.remove('hidden');
    }
  }

  for (const btn of validInstallBtns) {
    btn.addEventListener('click', handleInstallClick);
    btn.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  iosHintCloseBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    iosHintModal?.classList.add('hidden');
  });
  iosHintModal?.addEventListener('pointerdown', (e) => e.stopPropagation());

  function showUpdatePrompt(remoteVer) {
    if (updateDismissed || !updatePromptEl) return false;
    if (updateMsgEl) {
      const currentShort = typeof __APP_VERSION__ !== 'undefined' ? shortVersion(__APP_VERSION__) : '';
      const nextShort = shortVersion(remoteVer);
      if (currentShort && nextShort && remoteVer !== __APP_VERSION__) {
        updateMsgEl.textContent = `A new version is available (v${currentShort} → v${nextShort}).`;
      } else {
        updateMsgEl.textContent = 'A new version is available.';
      }
    }
    updatePromptEl.classList.remove('hidden');
    return true;
  }

  function resolvePendingPrompt() {
    if (updatePromiseResolve) {
      const done = updatePromiseResolve;
      updatePromiseResolve = null;
      done();
    }
  }

  async function applyUpdate() {
    if (btnUpdateNow) {
      btnUpdateNow.disabled = true;
      btnUpdateNow.textContent = 'Updating...';
    }
    try {
      if (latestRemoteVersion) {
        window.sessionStorage.setItem(RELOAD_GUARD_KEY, latestRemoteVersion);
      }
      if (swUpdateFn) {
        await swUpdateFn(true);
      }
    } catch {
      // Fall through to hard URL reload
    }
    const url = new URL(window.location.href);
    if (latestRemoteVersion) {
      url.searchParams.set('v', latestRemoteVersion);
    } else {
      url.searchParams.set('v', Date.now().toString(36));
    }
    window.location.replace(url.toString());
  }

  btnUpdateNow?.addEventListener('click', (e) => {
    e.stopPropagation();
    applyUpdate();
  });

  btnUpdateLater?.addEventListener('click', (e) => {
    e.stopPropagation();
    updateDismissed = true;
    updatePromptEl?.classList.add('hidden');
    resolvePendingPrompt();
  });

  updatePromptEl?.addEventListener('pointerdown', (e) => e.stopPropagation());

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    swUpdateFn = registerSW({
      immediate: true,
      onNeedRefresh() {
        swNeedsRefresh = true;
      },
      onOfflineReady() {
        // Assets are cached for offline play.
      },
    });
  }

  if (isStandaloneMode() && navigator.storage?.persist) {
    navigator.storage.persist().catch(() => {});
  }

  let lastVersionCheck = 0;

  async function fetchRemoteVersion(timeoutMs = 2500) {
    if (!import.meta.env.PROD || typeof __APP_VERSION__ === 'undefined') return null;
    const now = Date.now();
    if (now - lastVersionCheck < 30000) return latestRemoteVersion;
    lastVersionCheck = now;

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${now}`, {
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.version) return null;
      latestRemoteVersion = data.version;
      return data.version;
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function checkForUpdateOnLoad() {
    if (!import.meta.env.PROD) return;
    const remoteVer = await fetchRemoteVersion(2500);
    const hasNewVersion =
      Boolean(remoteVer && typeof __APP_VERSION__ !== 'undefined' && remoteVer !== __APP_VERSION__) &&
      window.sessionStorage.getItem(RELOAD_GUARD_KEY) !== remoteVer;

    if (swNeedsRefresh || hasNewVersion) {
      const shown = showUpdatePrompt(remoteVer);
      if (shown) {
        await new Promise((resolve) => {
          updatePromiseResolve = resolve;
        });
      }
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      fetchRemoteVersion(3000).catch(() => {});
    }
  });

  return {
    checkForUpdateOnLoad,
  };
}
