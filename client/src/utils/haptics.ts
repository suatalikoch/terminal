import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

/**
 * Native Capacitor haptics on iOS/Android, with Vibration API fallback on web.
 * Safely no-ops on desktop or unsupported browsers.
 */
function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(pointer: coarse)').matches ?? 'ontouchstart' in window;
}

function webVibrate(durationMs: number): void {
  if (!isTouchDevice() || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(durationMs);
  } catch {
    // ignore unsupported vibration errors
  }
}

export function hapticTap(durationMs = 8): void {
  if (Capacitor.isNativePlatform()) {
    void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    return;
  }
  webVibrate(durationMs);
}

export function hapticSelection(): void {
  if (Capacitor.isNativePlatform()) {
    void Haptics.selectionChanged().catch(() => {});
    return;
  }
  webVibrate(10);
}

export function hapticImpact(): void {
  if (Capacitor.isNativePlatform()) {
    void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
    return;
  }
  webVibrate(16);
}