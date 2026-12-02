import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

interface PrivacyContextType {
  isPrivacyMode: boolean;
  togglePrivacyMode: () => void;
}

const PrivacyContext = createContext<PrivacyContextType>({
  isPrivacyMode: false,
  togglePrivacyMode: () => {}
});

export const PrivacyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isPrivacyMode, setIsPrivacyMode] = useState<boolean>(() => {
    return localStorage.getItem('p212_privacy_mode') === 'true';
  });
  const wasFlippedRef = useRef(false);
  const lastToggleTsRef = useRef(0);

  useEffect(() => {
    const root = document.documentElement;
    if (isPrivacyMode) {
      root.classList.add('privacy-active');
    } else {
      root.classList.remove('privacy-active');
    }
    localStorage.setItem('p212_privacy_mode', String(isPrivacyMode));
  }, [isPrivacyMode]);

  const togglePrivacyMode = () => setIsPrivacyMode((prev) => !prev);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setIsPrivacyMode((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Mobile gesture: flip phone face-down or upside-down to toggle Privacy Mode
  useEffect(() => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return;

    const onOrientation = (e: DeviceOrientationEvent) => {
      const beta = e.beta; // -180..180 (0 = flat face-up, +90 = upright, < -45 = upside-down, ±180 = face-down)
      if (beta === null) return;

      const isFlipped = Math.abs(beta) > 135 || beta < -45;
      const isUpright = beta > -20 && beta < 115;
      const now = Date.now();

      if (isFlipped && !wasFlippedRef.current && now - lastToggleTsRef.current > 1000) {
        wasFlippedRef.current = true;
        lastToggleTsRef.current = now;
        setIsPrivacyMode((prev) => !prev);
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(35);
          } catch {
            // ignore
          }
        }
      } else if (isUpright && wasFlippedRef.current) {
        wasFlippedRef.current = false;
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        wasFlippedRef.current = false;
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const DeviceOrient = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    let listening = false;
    const startListening = () => {
      if (listening) return;
      listening = true;
      window.addEventListener('deviceorientation', onOrientation);
    };

    if (typeof DeviceOrient?.requestPermission === 'function') {
      // iOS 13+ requires a user gesture before requesting motion/orientation permission
      const onFirstTouch = () => {
        DeviceOrient.requestPermission?.()
          .then((res) => {
            if (res === 'granted') startListening();
          })
          .catch(() => {
            // ignore
          });
      };
      window.addEventListener('touchend', onFirstTouch, { once: true, passive: true });
      return () => {
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.removeEventListener('touchend', onFirstTouch);
        if (listening) window.removeEventListener('deviceorientation', onOrientation);
      };
    }

    startListening();
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (listening) window.removeEventListener('deviceorientation', onOrientation);
    };
  }, []);

  return (
    <PrivacyContext.Provider value={{ isPrivacyMode, togglePrivacyMode }}>
      {children}
    </PrivacyContext.Provider>
  );
};

export const usePrivacy = () => useContext(PrivacyContext);
