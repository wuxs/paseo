/**
 * PWA update is web-only. Native app handles updates through the app store.
 */

export interface PWAUpdateState {
  waiting: false;
  update: () => void;
}

export function usePWAUpdate(): PWAUpdateState {
  return { waiting: false, update: () => {} };
}
