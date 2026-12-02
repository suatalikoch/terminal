/**
 * Lightweight Apple-style haptic feedback for touchscreens (coarse pointer).
 * Safely no-ops on desktop or browsers without Vibration API support.
 */
function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(pointer: coarse)').matches ?? 'ontouchstart' in window;
}

export function hapticTap(durationMs = 8): void {
  if (!isTouchDevice() || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(durationMs);
  } catch {
    // ignore unsupported vibration errors
  }
}

export function hapticSelection(): void {
  hapticTap(10);
}

export function hapticImpact(): void {
  hapticTap(16);
}