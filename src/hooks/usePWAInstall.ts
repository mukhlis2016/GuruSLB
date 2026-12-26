import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

export type DeviceCategory = 'hp' | 'tablet_pid' | 'ios_iphone' | 'ios_ipad' | 'desktop';

const INSTALLED_STORAGE_KEY = 'sahabat_slb_pwa_installed';
const BANNER_DISMISSED_KEY = 'sahabat_slb_pwa_banner_dismissed';

// Shared module-level store so beforeinstallprompt is never missed across view switches
let cachedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let installedDetected = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

function checkStandaloneDisplayMode(): boolean {
  if (typeof window === 'undefined') return false;
  const standaloneQueries = [
    '(display-mode: standalone)',
    '(display-mode: fullscreen)',
    '(display-mode: minimal-ui)',
    '(display-mode: window-controls-overlay)',
  ];
  const matchesDisplayMode = standaloneQueries.some((q) => {
    try {
      return window.matchMedia(q).matches;
    } catch {
      return false;
    }
  });
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const isIOSStandalone = nav.standalone === true;
  const isAndroidTWA =
    typeof document !== 'undefined' && document.referrer.startsWith('android-app://');

  return matchesDisplayMode || isIOSStandalone || isAndroidTWA;
}

function readPersistedInstalledFlag(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(INSTALLED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writePersistedInstalledFlag(installed: boolean) {
  if (typeof window === 'undefined') return;
  try {
    if (installed) {
      window.localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
    } else {
      window.localStorage.removeItem(INSTALLED_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

// Register global listeners once at module load so early browser events are captured
let globalListenersBound = false;
function ensureGlobalListeners() {
  if (globalListenersBound || typeof window === 'undefined') return;
  globalListenersBound = true;

  const inStandalone = checkStandaloneDisplayMode();
  installedDetected = inStandalone || readPersistedInstalledFlag();
  if (inStandalone) {
    writePersistedInstalledFlag(true);
  }

  // Check Chromium getInstalledRelatedApps API if supported
  const nav = window.navigator as Navigator & {
    getInstalledRelatedApps?: () => Promise<Array<{ platform?: string; url?: string; id?: string }>>;
  };
  if (typeof nav.getInstalledRelatedApps === 'function') {
    nav
      .getInstalledRelatedApps()
      .then((apps) => {
        if (Array.isArray(apps) && apps.length > 0) {
          installedDetected = true;
          cachedDeferredPrompt = null;
          writePersistedInstalledFlag(true);
          notifyListeners();
        }
      })
      .catch(() => {
        // Ignore unsupported context errors (e.g. iframe)
      });
  }

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    cachedDeferredPrompt = e as BeforeInstallPromptEvent;
    // If browser offers install while not running standalone, the app is not currently installed
    if (!checkStandaloneDisplayMode()) {
      installedDetected = false;
      writePersistedInstalledFlag(false);
    }
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    installedDetected = true;
    cachedDeferredPrompt = null;
    writePersistedInstalledFlag(true);
    notifyListeners();
  });

  try {
    const standaloneMedia = window.matchMedia('(display-mode: standalone)');
    const handleMediaChange = (evt: MediaQueryListEvent) => {
      if (evt.matches) {
        installedDetected = true;
        cachedDeferredPrompt = null;
        writePersistedInstalledFlag(true);
        notifyListeners();
      }
    };
    if (typeof standaloneMedia.addEventListener === 'function') {
      standaloneMedia.addEventListener('change', handleMediaChange);
    }
  } catch {
    // Ignore older browser matchMedia listener limitations
  }
}

function detectDeviceCategory(): DeviceCategory {
  if (typeof window === 'undefined') return 'desktop';
  const ua = window.navigator.userAgent.toLowerCase();
  const maxTouchPoints = window.navigator.maxTouchPoints || 0;
  const isTouch =
    maxTouchPoints > 0 ||
    'ontouchstart' in window ||
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);

  // iOS / iPadOS detection (including iPadOS reporting MacIntel)
  const isIPad =
    /ipad/.test(ua) || (window.navigator.platform === 'MacIntel' && maxTouchPoints > 1);
  if (isIPad) return 'ios_ipad';
  if (/iphone|ipod/.test(ua)) return 'ios_iphone';

  const minSide = Math.min(window.innerWidth, window.innerHeight);
  const isAndroid = /android/.test(ua);
  const isMobilePhone =
    /android.*mobile|blackberry|iemobile|opera mini|windows phone/.test(ua) ||
    (isTouch && minSide < 640);

  if (isMobilePhone) return 'hp';

  // Tablet or PID (Papan Interaktif Digital / Interactive Flat Panel)
  const isTabletOrPid =
    (isAndroid && !/mobile/.test(ua)) ||
    /tablet|silk|kindle|playbook|ifp|smartboard|interactive|board|panel|tv/.test(ua) ||
    (isTouch && minSide >= 640);

  if (isTabletOrPid) return 'tablet_pid';

  return 'desktop';
}

export function getDeviceLabel(category: DeviceCategory): string {
  switch (category) {
    case 'hp':
      return 'HP';
    case 'tablet_pid':
      return 'Tablet / PID';
    case 'ios_iphone':
      return 'iPhone';
    case 'ios_ipad':
      return 'iPad';
    default:
      return 'Perangkat Ini';
  }
}

export function usePWAInstall() {
  ensureGlobalListeners();

  const [, setTick] = useState(0);
  const [deviceCategory, setDeviceCategory] = useState<DeviceCategory>(() =>
    detectDeviceCategory()
  );
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(BANNER_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const sync = () => setTick((n) => n + 1);
    listeners.add(sync);

    const handleResize = () => setDeviceCategory(detectDeviceCategory());
    window.addEventListener('resize', handleResize);

    return () => {
      listeners.delete(sync);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const isInstalled = installedDetected || checkStandaloneDisplayMode();
  const isInstallable = !isInstalled && cachedDeferredPrompt !== null;
  const isIOS = deviceCategory === 'ios_iphone' || deviceCategory === 'ios_ipad';
  const isTouchPriorityDevice =
    deviceCategory === 'hp' ||
    deviceCategory === 'tablet_pid' ||
    deviceCategory === 'ios_iphone' ||
    deviceCategory === 'ios_ipad';

  const install = useCallback(async (): Promise<boolean> => {
    if (!cachedDeferredPrompt) return false;
    setInstalling(true);
    try {
      await cachedDeferredPrompt.prompt();
      const { outcome } = await cachedDeferredPrompt.userChoice;
      if (outcome === 'accepted') {
        installedDetected = true;
        cachedDeferredPrompt = null;
        writePersistedInstalledFlag(true);
        notifyListeners();
        return true;
      }
      return false;
    } catch (err) {
      console.warn('PWA install prompt error:', err);
      return false;
    } finally {
      setInstalling(false);
    }
  }, []);

  const dismissBanner = useCallback(() => {
    setBannerDismissed(true);
    try {
      window.sessionStorage.setItem(BANNER_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage error
    }
  }, []);

  return {
    isInstalled,
    isInstallable,
    isIOS,
    isTouchPriorityDevice,
    deviceCategory,
    deviceLabel: getDeviceLabel(deviceCategory),
    installing,
    bannerDismissed,
    install,
    dismissBanner,
  };
}
