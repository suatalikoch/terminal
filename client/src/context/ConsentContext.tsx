import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Cookie, ShieldCheck, X } from 'lucide-react';
import { LiquidGlassLayer } from '../components/LiquidGlass';
import { GlassSwitch } from '../components/GlassSwitch';

export interface CookieConsentState {
  version: string;
  decided: boolean;
  necessary: true;
  analytics: boolean;
  thirdPartyEmbeds: boolean;
  updatedAt: string | null;
}

const STORAGE_KEY = 'terminal_cookie_consent_v1';
const CONSENT_VERSION = '1.0';

const DEFAULT_CONSENT: CookieConsentState = {
  version: CONSENT_VERSION,
  decided: false,
  necessary: true,
  analytics: false,
  thirdPartyEmbeds: false,
  updatedAt: null,
};

function loadConsent(): CookieConsentState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONSENT;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.version === CONSENT_VERSION) {
      return {
        version: CONSENT_VERSION,
        decided: Boolean(parsed.decided),
        necessary: true,
        analytics: Boolean(parsed.analytics),
        thirdPartyEmbeds: Boolean(parsed.thirdPartyEmbeds),
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      };
    }
  } catch {
    // ignore malformed storage
  }
  return DEFAULT_CONSENT;
}

interface ConsentContextValue {
  consent: CookieConsentState;
  acceptAll: () => void;
  rejectNonEssential: () => void;
  updatePreferences: (prefs: { analytics: boolean; thirdPartyEmbeds: boolean }) => void;
  openPreferences: () => void;
  openLegalPage?: (page: 'privacy' | 'terms' | 'cookies' | 'refunds') => void;
}

const ConsentContext = createContext<ConsentContextValue | null>(null);

interface ConsentProviderProps {
  children: React.ReactNode;
  onNavigateLegal?: (page: 'privacy' | 'terms' | 'cookies' | 'refunds') => void;
}

export const ConsentProvider: React.FC<ConsentProviderProps> = ({ children, onNavigateLegal }) => {
  const [consent, setConsent] = useState<CookieConsentState>(loadConsent);
  const [modalOpen, setModalOpen] = useState(false);
  const [draftAnalytics, setDraftAnalytics] = useState(consent.analytics);
  const [draftEmbeds, setDraftEmbeds] = useState(consent.thirdPartyEmbeds);

  const persist = useCallback((next: CookieConsentState) => {
    setConsent(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }, []);

  const acceptAll = useCallback(() => {
    persist({
      version: CONSENT_VERSION,
      decided: true,
      necessary: true,
      analytics: true,
      thirdPartyEmbeds: true,
      updatedAt: new Date().toISOString(),
    });
    setModalOpen(false);
  }, [persist]);

  const rejectNonEssential = useCallback(() => {
    persist({
      version: CONSENT_VERSION,
      decided: true,
      necessary: true,
      analytics: false,
      thirdPartyEmbeds: false,
      updatedAt: new Date().toISOString(),
    });
    setModalOpen(false);
  }, [persist]);

  const updatePreferences = useCallback(
    (prefs: { analytics: boolean; thirdPartyEmbeds: boolean }) => {
      persist({
        version: CONSENT_VERSION,
        decided: true,
        necessary: true,
        analytics: prefs.analytics,
        thirdPartyEmbeds: prefs.thirdPartyEmbeds,
        updatedAt: new Date().toISOString(),
      });
      setModalOpen(false);
    },
    [persist]
  );

  const openPreferences = useCallback(() => {
    setDraftAnalytics(consent.analytics);
    setDraftEmbeds(consent.thirdPartyEmbeds);
    setModalOpen(true);
  }, [consent.analytics, consent.thirdPartyEmbeds]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen]);

  return (
    <ConsentContext.Provider
      value={{
        consent,
        acceptAll,
        rejectNonEssential,
        updatePreferences,
        openPreferences,
        openLegalPage: onNavigateLegal,
      }}
    >
      {children}

      {/* GDPR / ePrivacy Opt-In Cookie & Third-Party Consent Banner */}
      {!consent.decided && !modalOpen && (
        <aside
          role="dialog"
          aria-label="Cookie and Privacy Preferences"
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-md z-[85] animate-apple-toast"
        >
          <div className="relative rounded-[28px] bg-transparent shadow-[0_18px_50px_-10px_rgba(0,0,0,0.55)] overflow-hidden">
            <LiquidGlassLayer
              variant="dock"
              optics={{ bezelWidth: 24, thickness: 30, blurPx: 2.5, saturate: 1.8, specular: 1.15 }}
              className="rounded-[28px]"
            />
            <div className="relative z-10 p-4 space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-500 flex items-center justify-center shrink-0 mt-0.5">
                  <Cookie className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-xs font-bold text-slate-900 dark:text-white">
                    Privacy &amp; Cookie Preferences
                  </h2>
                  <p className="text-[0.6875rem] leading-relaxed text-slate-700 dark:text-zinc-300">
                    We only use strictly necessary local storage by default. Optional analytics and third-party embeds
                    (OpenStreetMap tiles, company logos, country flags) stay off unless you opt in.{' '}
                    {onNavigateLegal && (
                      <button
                        type="button"
                        onClick={() => onNavigateLegal('cookies')}
                        className="underline font-medium text-sky-600 dark:text-sky-400 hover:opacity-80 cursor-pointer"
                      >
                        Cookie Policy
                      </button>
                    )}
                  </p>
                </div>
              </div>

              {/* Equal-prominence Accept / Reject / Manage buttons (no dark patterns) */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={rejectNonEssential}
                  className="px-2.5 py-2 rounded-xl text-[0.6875rem] font-semibold border border-slate-300/60 dark:border-white/15 bg-white/55 dark:bg-white/10 text-slate-800 dark:text-zinc-100 hover:bg-white/80 dark:hover:bg-white/15 cursor-pointer"
                >
                  Reject All
                </button>
                <button
                  type="button"
                  onClick={openPreferences}
                  className="px-2.5 py-2 rounded-xl text-[0.6875rem] font-semibold border border-slate-300/60 dark:border-white/15 bg-white/55 dark:bg-white/10 text-slate-800 dark:text-zinc-100 hover:bg-white/80 dark:hover:bg-white/15 cursor-pointer"
                >
                  Manage
                </button>
                <button
                  type="button"
                  onClick={acceptAll}
                  className="px-2.5 py-2 rounded-xl text-[0.6875rem] font-semibold bg-sky-500 text-white hover:bg-sky-400 cursor-pointer"
                >
                  Accept All
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Cookie Preferences Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-prefs-title"
          className="fixed inset-0 z-[95] flex items-end md:items-center justify-center p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] md:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div aria-hidden="true" className="absolute inset-0 bg-black/35 dark:bg-black/50 animate-apple-fade" />
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg rounded-[28px] bg-transparent shadow-[0_24px_60px_-12px_rgba(0,0,0,0.6)] overflow-hidden animate-apple-modal"
          >
            <LiquidGlassLayer
              variant="dock"
              optics={{ bezelWidth: 24, thickness: 30, blurPx: 2.5, saturate: 1.8, specular: 1.15 }}
              className="rounded-[28px]"
            />
            <div className="relative z-10 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200/50 dark:border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-sky-500" aria-hidden="true" />
                  <h2 id="cookie-prefs-title" className="text-sm font-bold text-slate-900 dark:text-white">
                    Manage Privacy &amp; Cookie Consent
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close cookie preferences"
                  className="h-9 w-9 rounded-full bg-slate-900/10 dark:bg-white/10 text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-2xl bg-white/50 dark:bg-white/[0.06] border border-slate-200/60 dark:border-white/10 flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">Strictly Necessary Storage</div>
                    <p className="text-[0.6875rem] text-slate-600 dark:text-zinc-400 mt-0.5">
                      Required for core functionality: theme, privacy mask, sidebar layout, and saving your consent choice.
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-md text-[0.6875rem] font-mono font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 shrink-0">
                    Always On
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-white/50 dark:bg-white/[0.06] border border-slate-200/60 dark:border-white/10 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">Optional Usage Analytics</div>
                    <p className="text-[0.6875rem] text-slate-600 dark:text-zinc-400 mt-0.5">
                      Disabled by default. Currently no third-party ad or behavioral tracking scripts are installed.
                    </p>
                  </div>
                  <GlassSwitch
                    checked={draftAnalytics}
                    onChange={setDraftAnalytics}
                    ariaLabel="Optional Usage Analytics"
                    size="sm"
                    tone="sky"
                  />
                </div>

                <div className="p-3 rounded-2xl bg-white/50 dark:bg-white/[0.06] border border-slate-200/60 dark:border-white/10 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Third-Party Embeds &amp; External Assets
                    </div>
                    <p className="text-[0.6875rem] text-slate-600 dark:text-zinc-400 mt-0.5">
                      Allows loading interactive OpenStreetMap map tiles, external stock logos, and country flag icons.
                      Enabling this transmits your IP address to those third-party providers.
                    </p>
                  </div>
                  <GlassSwitch
                    checked={draftEmbeds}
                    onChange={setDraftEmbeds}
                    ariaLabel="Third-Party Embeds and External Assets"
                    size="sm"
                    tone="sky"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200/50 dark:border-white/10">
                <button
                  type="button"
                  onClick={rejectNonEssential}
                  className="px-3 py-2 rounded-xl text-xs font-semibold border border-slate-300/60 dark:border-white/15 bg-white/55 dark:bg-white/10 text-slate-800 dark:text-zinc-100 hover:bg-white/80 dark:hover:bg-white/15 cursor-pointer"
                >
                  Reject Non-Essential
                </button>
                <button
                  type="button"
                  onClick={() => updatePreferences({ analytics: draftAnalytics, thirdPartyEmbeds: draftEmbeds })}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-sky-500 text-white hover:bg-sky-400 cursor-pointer"
                >
                  Save Preferences
                </button>
                <button
                  type="button"
                  onClick={acceptAll}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
                >
                  Accept All
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </ConsentContext.Provider>
  );
};

export function useConsent() {
  const ctx = useContext(ConsentContext);
  if (!ctx) {
    return {
      consent: DEFAULT_CONSENT,
      acceptAll: () => {},
      rejectNonEssential: () => {},
      updatePreferences: () => {},
      openPreferences: () => {},
    };
  }
  return ctx;
}
