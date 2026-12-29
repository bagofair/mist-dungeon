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

  let swReg = null;
  let updating = false;

  async function applyUpdate() {
    if (updating) return;
    updating = true;
    if (btnUpdateNow) {
      btnUpdateNow.disabled = true;
      btnUpdateNow.textContent = 'Updating...';
    }
    const guardVer = latestRemoteVersion || 'sw-refresh';
    try {
      window.sessionStorage.setItem(RELOAD_GUARD_KEY, guardVer);
    } catch {
      // Ignore storage errors in private mode
    }

    const withTimeout = (promise, ms) =>
      Promise.race([promise, new Promise((resolve) => window.setTimeout(resolve, ms))]);

    try {
      if (swUpdateFn) {
        await withTimeout(Promise.resolve(swUpdateFn(true)), 1500);
      }
      if (swReg) {
        await withTimeout(swReg.update().catch(() => {}), 1500);
        if (swReg.waiting) {
          swReg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
      // If version.json is newer than our cached bundle, clear old caches and unregister
      // stale SW so the reload is guaranteed to fetch the fresh index.html and JS assets.
      if (
        latestRemoteVersion &&
        typeof __APP_VERSION__ !== 'undefined' &&
        latestRemoteVersion !== __APP_VERSION__
      ) {
        if ('caches' in window) {
          const keys = await withTimeout(window.caches.keys(), 1200);
          if (Array.isArray(keys)) {
            await withTimeout(Promise.all(keys.map((k) => window.caches.delete(k))), 1500);
          }
        }
        if ('serviceWorker' in navigator) {
          const regs = await withTimeout(navigator.serviceWorker.getRegistrations(), 1200);
          if (Array.isArray(regs)) {
            await withTimeout(Promise.all(regs.map((r) => r.unregister())), 1500);
          }
        }
      }
    } catch {
      // Fall through to hard URL reload
    }

    const url = new URL(window.location.href);
    url.searchParams.set('v', latestRemoteVersion || Date.now().toString(36));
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
      onRegisteredSW(_swUrl, reg) {
        swReg = reg || null;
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
    let guardedVer = null;
    try {
      guardedVer = window.sessionStorage.getItem(RELOAD_GUARD_KEY);
    } catch {
      guardedVer = null;
    }

    // Clear the reload guard once we have successfully loaded the latest version
    if (remoteVer && typeof __APP_VERSION__ !== 'undefined' && remoteVer === __APP_VERSION__) {
      try {
        window.sessionStorage.removeItem(RELOAD_GUARD_KEY);
      } catch {
        // Ignore storage errors
      }
      return;
    }

    const hasNewVersion =
      Boolean(remoteVer && typeof __APP_VERSION__ !== 'undefined' && remoteVer !== __APP_VERSION__) &&
      guardedVer !== remoteVer;
    const shouldRefreshSW = swNeedsRefresh && guardedVer !== (remoteVer || 'sw-refresh');

    if (shouldRefreshSW || hasNewVersion) {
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
