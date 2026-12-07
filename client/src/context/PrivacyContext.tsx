import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { Motion } from '@capacitor/motion';
import { hapticImpact } from '../utils/haptics';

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
    const handleOrientation = (beta: number | null | undefined) => {
      if (beta === null || beta === undefined) return;

      const isFlipped = Math.abs(beta) > 135 || beta < -45;
      const isUpright = beta > -20 && beta < 115;
      const now = Date.now();

      if (isFlipped && !wasFlippedRef.current && now - lastToggleTsRef.current > 1000) {
        wasFlippedRef.current = true;
        lastToggleTsRef.current = now;
        setIsPrivacyMode((prev) => !prev);
        hapticImpact();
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

    if (Capacitor.isNativePlatform()) {
      let handle: PluginListenerHandle | null = null;
      let cancelled = false;
      Motion.addListener('orientation', (event) => {
        handleOrientation(event.beta);
      })
        .then((listener) => {
          if (cancelled) {
            void listener.remove();
          } else {
            handle = listener;
          }
        })
        .catch(() => {
          // ignore if motion sensor unavailable
        });

      return () => {
        cancelled = true;
        document.removeEventListener('visibilitychange', onVisibilityChange);
        if (handle) void handle.remove();
      };
    }

    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      return () => {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      };
    }

    const onOrientation = (e: DeviceOrientationEvent) => handleOrientation(e.beta);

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
