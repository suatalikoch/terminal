import React, { useEffect, useRef, useState } from 'react';
import { Shield, Trash2, Activity, User, Terminal, Pause, Play, Server, ChevronRight, Moon, Sun, Cookie, RefreshCw, Fingerprint } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { usePrivacy } from '../context/PrivacyContext';
import { useConsent } from '../context/ConsentContext';
import { ApiService, buildApiUrl, getApiBaseUrl, getDefaultApiBaseUrl, setApiBaseUrl } from '../services/api';
import { RateLimitStatusItem } from '../types';
import { loadUserProfile } from './Sidebar';
import { GlassPopover } from './GlassOverlay';
import { showStatusToast } from './AppleMotion';
import { hapticTap } from '../utils/haptics';
import { Capacitor } from '@capacitor/core';
import {
  isBiometricLockEnabled,
  setBiometricLockEnabled,
  isWebAuthnPlatformAvailable,
  registerWebAuthnBiometric
} from '../utils/biometric';
import {
  SUPPORTED_CURRENCIES,
  getDisplayCurrencyOverride,
  setDisplayCurrencyOverride
} from '../utils/fx';

interface SettingsViewProps {
  onCacheCleared: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onCacheCleared }) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { isPrivacyMode, togglePrivacyMode } = usePrivacy();
  const { consent, openPreferences, openLegalPage } = useConsent();
  const [profileConsent, setProfileConsent] = useState(true);
  const [rateLimits, setRateLimits] = useState<RateLimitStatusItem[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [profile, setProfile] = useState(() => loadUserProfile());
  const [logs, setLogs] = useState<Array<{ id: number; timestamp: string; level: string; source: string; message: string }>>([]);
  const [logsPaused, setLogsPaused] = useState(false);
  const logsPausedRef = useRef(false);
  logsPausedRef.current = logsPaused;
  const [apiUrlInput, setApiUrlInput] = useState(() => getApiBaseUrl());
  const [activeApiUrl, setActiveApiUrl] = useState(() => getApiBaseUrl());
  const [apiTestStatus, setApiTestStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [testingApi, setTestingApi] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<'profile' | 'server' | 'rates' | 'logs' | null>(null);
  const [confirmEraseOpen, setConfirmEraseOpen] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(() => isBiometricLockEnabled());
  const [displayCurr, setDisplayCurr] = useState(() => getDisplayCurrencyOverride());

  const handleCurrencyChange = (nextCurr: string) => {
    hapticTap();
    setDisplayCurrencyOverride(nextCurr);
    setDisplayCurr(nextCurr);
    showStatusToast(nextCurr === 'AUTO' ? 'Currency set to Auto (Broker)' : `Base currency set to ${nextCurr}`);
  };

  const handleToggleBiometric = async () => {
    hapticTap();
    const next = !biometricEnabled;
    if (next && !Capacitor.isNativePlatform()) {
      const avail = await isWebAuthnPlatformAvailable();
      if (avail) {
        await registerWebAuthnBiometric();
      }
    }
    setBiometricLockEnabled(next);
    setBiometricEnabled(next);
    showStatusToast(next ? 'Biometric app lock enabled' : 'Biometric app lock disabled');
  };

  useEffect(() => {
    ApiService.getRateLimits().then(setRateLimits).catch(() => {});
  }, [activeApiUrl]);

  useEffect(() => {
    const es = new EventSource(buildApiUrl('/api/logs/stream'));
    es.onmessage = (evt) => {
      if (logsPausedRef.current) return;
      try {
        const entry = JSON.parse(evt.data);
        setLogs((prev) => [...prev.slice(-149), entry]);
      } catch {
        // ignore malformed chunk
      }
    };
    return () => es.close();
  }, [activeApiUrl]);

  const handleTestApiUrl = async () => {
    const candidate = apiUrlInput.trim().replace(/\/+$/, '');
    const healthUrl = candidate ? `${candidate}/api/health` : '/api/health';
    setTestingApi(true);
    setApiTestStatus(null);
    try {
      const res = await fetch(healthUrl);
      if (res.ok) {
        setApiTestStatus({ ok: true, text: `Connected (${res.status} OK)` });
      } else {
        setApiTestStatus({ ok: false, text: `Server returned HTTP ${res.status}` });
      }
    } catch (err) {
      setApiTestStatus({
        ok: false,
        text: err instanceof Error ? err.message : 'Connection failed'
      });
    } finally {
      setTestingApi(false);
    }
  };

  const handleSaveApiUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setApiBaseUrl(apiUrlInput);
    const next = getApiBaseUrl();
    setApiUrlInput(next);
    setActiveApiUrl(next);
    setApiTestStatus({ ok: true, text: 'Saved. Reloading data from server...' });
    showStatusToast('Backend URL saved');
    onCacheCleared();
    setTimeout(() => setApiTestStatus(null), 4000);
  };

  const handleResetApiUrl = () => {
    const def = getDefaultApiBaseUrl();
    setApiBaseUrl(def);
    setApiUrlInput(def);
    setActiveApiUrl(def);
    setApiTestStatus({ ok: true, text: def ? `Reset to build default (${def})` : 'Cleared override (same-origin)' });
    onCacheCleared();
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileConsent) {
      setStatusMsg('Please confirm local storage consent before saving profile details.');
      return;
    }
    localStorage.setItem('p212_profile', JSON.stringify(profile));
    window.dispatchEvent(new Event('p212_profile_updated'));
    setStatusMsg('Profile saved locally.');
    showStatusToast('Profile saved');
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const handleEraseLocalData = () => {
    setConfirmEraseOpen(true);
  };

  const confirmEraseLocalData = () => {
    localStorage.clear();
    window.location.reload();
  };

  const handleClearCache = async () => {
    await ApiService.clearCache();
    setStatusMsg('Server cache cleared.');
    showStatusToast('Server cache cleared');
    onCacheCleared();
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const profileInitials = (profile.name || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p: string) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="w-full">
      {/* =====================================================================
          MOBILE-ONLY: Apple iOS Inset-Grouped Settings
         ===================================================================== */}
      <div className="md:hidden space-y-5 w-full">
        <div className="px-1 pt-1">
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
            Settings
          </h1>
        </div>

        {statusMsg && (
          <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {statusMsg}
          </div>
        )}

        {/* iOS Profile Card */}
        <button
          type="button"
          onClick={() => {
            hapticTap();
            setMobileSheet('profile');
          }}
          className="w-full p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] flex items-center justify-between gap-3 text-left active:scale-[0.99] transition cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.name}
                className="w-12 h-12 rounded-full object-cover border border-slate-200 dark:border-white/10 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-sky-500 to-indigo-500 text-white font-bold text-base flex items-center justify-center shrink-0">
                {profileInitials || 'U'}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-[0.9375rem] font-semibold text-slate-900 dark:text-white truncate">
                {profile.name || 'Portfolio Owner'}
              </div>
              <div className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                {profile.email || 'Local Profile & Display Info'}
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500 shrink-0" />
        </button>

        {/* Group 1: Preferences */}
        <div className="space-y-1.5">
          <div className="px-3 text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
            Preferences
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] divide-y divide-slate-100 dark:divide-[#1a1d26] overflow-hidden">
            {/* Dark Mode */}
            <div className="px-3.5 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-indigo-500 text-white flex items-center justify-center shrink-0">
                  {resolvedTheme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                </span>
                <div className="min-w-0">
                  <div className="text-[0.875rem] font-medium text-slate-900 dark:text-white">Dark Appearance</div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={resolvedTheme === 'dark'}
                aria-label="Toggle Dark Appearance"
                onClick={() => {
                  hapticTap();
                  toggleTheme();
                }}
                className={`h-7 w-12 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                  resolvedTheme === 'dark' ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-[#242838]'
                }`}
              >
                <div
                  className={`h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                    resolvedTheme === 'dark' ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Privacy Mask */}
            <div className="px-3.5 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-sky-500 text-white flex items-center justify-center shrink-0">
                  <Shield className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[0.875rem] font-medium text-slate-900 dark:text-white">Privacy Mask</div>
                  <div className="text-[0.6875rem] text-slate-500 dark:text-zinc-400 truncate">Blur balances &amp; quantities</div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isPrivacyMode}
                aria-label="Toggle Privacy Mask"
                onClick={() => {
                  hapticTap();
                  togglePrivacyMode();
                }}
                className={`h-7 w-12 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                  isPrivacyMode ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-[#242838]'
                }`}
              >
                <div
                  className={`h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                    isPrivacyMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Biometric App Lock */}
            <div className="px-3.5 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-emerald-500 text-white flex items-center justify-center shrink-0">
                  <Fingerprint className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[0.875rem] font-medium text-slate-900 dark:text-white">Biometric App Lock</div>
                  <div className="text-[0.6875rem] text-slate-500 dark:text-zinc-400 truncate">Require Face ID / Touch ID on launch</div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={biometricEnabled}
                aria-label="Toggle Biometric App Lock"
                onClick={() => void handleToggleBiometric()}
                className={`h-7 w-12 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                  biometricEnabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-[#242838]'
                }`}
              >
                <div
                  className={`h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                    biometricEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Base Currency (Crypto, Finances, Real Estate) */}
            <div className="px-3.5 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[0.875rem] font-medium text-slate-900 dark:text-white">Workspace Currency</div>
                <div className="text-[0.6875rem] text-slate-500 dark:text-zinc-400 truncate">FX across Crypto, Finances &amp; Real Estate</div>
              </div>
              <select
                aria-label="Workspace Base Currency"
                value={displayCurr}
                onChange={(e) => handleCurrencyChange(e.target.value)}
                className="rounded-lg px-2.5 py-1.5 text-xs font-mono font-semibold border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              >
                <option value="AUTO">Auto</option>
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Cookie & Embed Consent */}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                openPreferences();
              }}
              className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-[#141720] transition cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                  <Cookie className="w-4 h-4" />
                </span>
                <span className="text-[0.875rem] font-medium text-slate-900 dark:text-white truncate">
                  Cookies &amp; Embeds
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-xs text-slate-400 dark:text-zinc-500">
                  {consent.thirdPartyEmbeds ? 'Allowed' : 'Blocked'}
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
              </div>
            </button>
          </div>
        </div>

        {/* Group 2: Server & Diagnostics */}
        <div className="space-y-1.5">
          <div className="px-3 text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
            Server &amp; Diagnostics
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] divide-y divide-slate-100 dark:divide-[#1a1d26] overflow-hidden">
            {/* Backend Server URL */}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setMobileSheet('server');
              }}
              className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-[#141720] transition cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-blue-500 text-white flex items-center justify-center shrink-0">
                  <Server className="w-4 h-4" />
                </span>
                <span className="text-[0.875rem] font-medium text-slate-900 dark:text-white truncate">
                  Backend Server
                </span>
              </div>
              <div className="flex items-center gap-1.5 min-w-0 max-w-[44%]">
                <span className="text-xs font-mono text-slate-400 dark:text-zinc-500 truncate">
                  {activeApiUrl ? activeApiUrl.replace(/^https?:\/\//, '') : 'Same Origin'}
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500 shrink-0" />
              </div>
            </button>

            {/* Rate Limiter Status */}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setMobileSheet('rates');
              }}
              className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-[#141720] transition cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-emerald-500 text-white flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4" />
                </span>
                <span className="text-[0.875rem] font-medium text-slate-900 dark:text-white truncate">
                  API Rate Limits
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-xs font-mono text-slate-400 dark:text-zinc-500">
                  {rateLimits.length} endpoints
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
              </div>
            </button>

            {/* Live Server Logs */}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setMobileSheet('logs');
              }}
              className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-[#141720] transition cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-zinc-800 dark:bg-zinc-700 text-emerald-400 flex items-center justify-center shrink-0">
                  <Terminal className="w-4 h-4" />
                </span>
                <span className="text-[0.875rem] font-medium text-slate-900 dark:text-white truncate">
                  Live Server Logs
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className={`w-2 h-2 rounded-full ${logsPaused ? 'bg-amber-500' : 'bg-emerald-500 animate-pulse'}`} />
                <span className="text-xs font-mono text-slate-400 dark:text-zinc-500">
                  {logs.length}
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
              </div>
            </button>
          </div>
        </div>

        {/* Group 3: Data & Reset */}
        <div className="space-y-1.5">
          <div className="px-3 text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
            Data &amp; Reset
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] divide-y divide-slate-100 dark:divide-[#1a1d26] overflow-hidden">
            <button
              type="button"
              onClick={() => {
                hapticTap();
                void handleClearCache();
              }}
              className="w-full px-3.5 py-3 flex items-center gap-3 text-left text-[0.875rem] font-medium text-sky-600 dark:text-sky-400 active:bg-slate-50 dark:active:bg-[#141720] transition cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 shrink-0" />
              <span>Clear Backend Cache</span>
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                handleEraseLocalData();
              }}
              className="w-full px-3.5 py-3 flex items-center gap-3 text-left text-[0.875rem] font-medium text-rose-600 dark:text-rose-400 active:bg-slate-50 dark:active:bg-[#141720] transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Erase All Local Browser Data</span>
            </button>
          </div>
        </div>

        {/* Mobile Liquid Glass Sheets for Sub-views */}
        <GlassPopover
          open={mobileSheet === 'profile'}
          onClose={() => setMobileSheet(null)}
          title="Edit Profile"
          contentClassName="space-y-3"
        >
          <form
            onSubmit={(e) => {
              handleSaveProfile(e);
              if (profileConsent) setMobileSheet(null);
            }}
            className="space-y-3"
          >
            <div className="space-y-1">
              <label htmlFor="m-profile-name" className="text-[0.6875rem] font-semibold text-slate-500 dark:text-zinc-400">Name</label>
              <input
                id="m-profile-name"
                type="text"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className="w-full rounded-xl px-3 py-2.5 text-sm border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="m-profile-email" className="text-[0.6875rem] font-semibold text-slate-500 dark:text-zinc-400">Email</label>
              <input
                id="m-profile-email"
                type="email"
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                className="w-full rounded-xl px-3 py-2.5 text-sm border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="m-profile-avatar" className="text-[0.6875rem] font-semibold text-slate-500 dark:text-zinc-400">Avatar Image URL (Optional)</label>
              <input
                id="m-profile-avatar"
                type="url"
                placeholder="https://..."
                value={profile.avatarUrl || ''}
                onChange={(e) => setProfile({ ...profile, avatarUrl: e.target.value })}
                className="w-full rounded-xl px-3 py-2.5 text-sm border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-zinc-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={profileConsent}
                onChange={(e) => setProfileConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-sky-500 shrink-0"
              />
              <span>
                Stored only in this browser under the{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMobileSheet(null);
                    openLegalPage?.('privacy');
                  }}
                  className="underline text-sky-600 dark:text-sky-400"
                >
                  Privacy Policy
                </button>
                .
              </span>
            </label>
            <button
              type="submit"
              disabled={!profileConsent}
              className="w-full py-2.5 rounded-xl bg-sky-500 text-white font-semibold text-sm active:scale-[0.98] transition disabled:opacity-40 cursor-pointer"
            >
              Save Profile
            </button>
          </form>
        </GlassPopover>

        <GlassPopover
          open={mobileSheet === 'server'}
          onClose={() => setMobileSheet(null)}
          title="Backend Server URL"
          contentClassName="space-y-3"
        >
          <form onSubmit={handleSaveApiUrl} className="space-y-3">
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Update Cloudflared tunnel or remote API without rebuilding the app.
            </p>
            <input
              type="url"
              aria-label="Backend Server URL"
              placeholder="https://your-tunnel.trycloudflare.com"
              value={apiUrlInput}
              onChange={(e) => setApiUrlInput(e.target.value)}
              className="w-full rounded-xl px-3 py-2.5 text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            />
            {apiTestStatus && (
              <div className={`text-xs font-mono ${apiTestStatus.ok ? 'text-emerald-500' : 'text-rose-500'}`}>
                {apiTestStatus.text}
              </div>
            )}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleTestApiUrl}
                disabled={testingApi}
                className="py-2.5 rounded-xl text-xs font-semibold bg-slate-100/90 dark:bg-white/10 text-slate-800 dark:text-zinc-100 cursor-pointer disabled:opacity-50"
              >
                {testingApi ? 'Testing...' : 'Test'}
              </button>
              <button
                type="submit"
                className="py-2.5 rounded-xl text-xs font-semibold bg-sky-500 text-white cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={handleResetApiUrl}
                className="py-2.5 rounded-xl text-xs font-semibold bg-slate-100/90 dark:bg-white/10 text-slate-600 dark:text-zinc-300 cursor-pointer"
              >
                Reset
              </button>
            </div>
          </form>
        </GlassPopover>

        <GlassPopover
          open={mobileSheet === 'rates'}
          onClose={() => setMobileSheet(null)}
          title="API Rate Limits"
          contentClassName="space-y-2 max-h-[55dvh] overflow-y-auto"
        >
          {rateLimits.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 dark:text-zinc-400">
              No rate limit telemetry reported yet.
            </div>
          ) : (
            rateLimits.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-white/60 dark:bg-white/[0.05] border border-slate-200/60 dark:border-white/10 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 dark:text-white truncate">{item.description}</div>
                  <div className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400">{item.officialLimit}</div>
                </div>
                <span className="px-2 py-0.5 rounded-md text-[0.625rem] font-mono font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 shrink-0">
                  {item.status}
                </span>
              </div>
            ))
          )}
        </GlassPopover>

        <GlassPopover
          open={mobileSheet === 'logs'}
          onClose={() => setMobileSheet(null)}
          title="Live Server Logs"
          contentClassName="space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[0.6875rem] font-mono text-emerald-600 dark:text-emerald-400">
              <span className={`w-2 h-2 rounded-full ${logsPaused ? 'bg-amber-500' : 'bg-emerald-500 animate-pulse'}`} />
              <span>{logsPaused ? 'PAUSED' : 'STREAMING'}</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLogsPaused((p) => !p)}
                className="px-2.5 py-1 rounded-lg text-[0.6875rem] font-mono bg-slate-100/90 dark:bg-white/10 text-slate-800 dark:text-zinc-100 inline-flex items-center gap-1 cursor-pointer"
              >
                {logsPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                <span>{logsPaused ? 'Resume' : 'Pause'}</span>
              </button>
              <button
                type="button"
                onClick={() => setLogs([])}
                className="px-2.5 py-1 rounded-lg text-[0.6875rem] font-mono bg-slate-100/90 dark:bg-white/10 text-slate-800 dark:text-zinc-100 cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
          <div className="h-[46dvh] overflow-y-auto rounded-xl bg-[#090b10] text-zinc-200 p-2.5 font-mono text-[0.625rem] space-y-1.5 border border-white/10">
            {logs.length === 0 ? (
              <div className="text-zinc-500">Waiting for server log events...</div>
            ) : (
              logs.map((l) => (
                <div key={l.id} className="leading-relaxed break-words">
                  <span className="text-zinc-500 mr-1.5 tabular-nums">
                    {new Date(l.timestamp).toLocaleTimeString([], { hour12: false })}
                  </span>
                  <span className="text-sky-400 font-bold mr-1.5">[{l.level}]</span>
                  <span className="text-zinc-200">{l.message}</span>
                </div>
              ))
            )}
          </div>
        </GlassPopover>
      </div>

      {/* =====================================================================
          DESKTOP: Unchanged Multi-Card Settings Layout
         ===================================================================== */}
      <div className="hidden md:block space-y-4 w-full">
      {/* Backend Server URL (Cloudflared / Remote API) */}
      <form
        onSubmit={handleSaveApiUrl}
        className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <Server className="w-4 h-4 text-sky-500" />
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Backend Server URL
            </h2>
          </div>
          <span className="text-[0.625rem] text-slate-500 dark:text-zinc-400">
            Update Cloudflared tunnel without rebuilding APK/IPA
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            aria-label="Backend Server URL"
            placeholder="https://your-tunnel.trycloudflare.com"
            value={apiUrlInput}
            onChange={(e) => setApiUrlInput(e.target.value)}
            className="flex-1 rounded-lg px-3 py-2 text-xs font-mono border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTestApiUrl}
              disabled={testingApi}
              className="px-3 py-2 rounded-lg text-xs font-medium bg-slate-100 dark:bg-[#141824] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-200 hover:bg-slate-200 dark:hover:bg-[#1a1f2b] transition cursor-pointer disabled:opacity-50"
            >
              {testingApi ? 'Testing...' : 'Test'}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-sky-500 text-white font-semibold text-xs hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
            >
              Save
            </button>
            <button
              type="button"
              onClick={handleResetApiUrl}
              className="px-3 py-2 rounded-lg text-xs font-medium text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 transition cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>

        {apiTestStatus && (
          <div className={`text-xs font-mono ${apiTestStatus.ok ? 'text-emerald-500' : 'text-rose-500'}`}>
            {apiTestStatus.text}
          </div>
        )}
      </form>

      {/* Profile Settings */}
      <form
        onSubmit={handleSaveProfile}
        className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4"
      >
        <div className="flex items-center space-x-2">
          <User className="w-4 h-4 text-sky-500" />
          <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
            Profile
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label htmlFor="settings-profile-name" className="text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">Name</label>
            <input
              id="settings-profile-name"
              type="text"
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              className="w-full rounded-lg px-3 py-2 text-xs border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="settings-profile-email" className="text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">Email</label>
            <input
              id="settings-profile-email"
              type="email"
              value={profile.email}
              onChange={(e) => setProfile({ ...profile, email: e.target.value })}
              className="w-full rounded-lg px-3 py-2 text-xs border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="settings-profile-avatar" className="text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">Avatar Image URL (Optional)</label>
            <input
              id="settings-profile-avatar"
              type="url"
              placeholder="https://..."
              value={profile.avatarUrl || ''}
              onChange={(e) => setProfile({ ...profile, avatarUrl: e.target.value })}
              className="w-full rounded-lg px-3 py-2 text-xs border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <label htmlFor="settings-profile-consent" className="flex items-start gap-2 text-[0.6875rem] text-slate-600 dark:text-zinc-400 cursor-pointer">
            <input
              id="settings-profile-consent"
              type="checkbox"
              checked={profileConsent}
              onChange={(e) => setProfileConsent(e.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 rounded accent-sky-500 cursor-pointer shrink-0"
            />
            <span>
              I understand these optional display details are stored only in my browser&rsquo;s local storage under the{' '}
              <button
                type="button"
                onClick={() => openLegalPage?.('privacy')}
                className="underline text-sky-600 dark:text-sky-400 cursor-pointer"
              >
                Privacy Policy
              </button>
              .
            </span>
          </label>
          <button
            type="submit"
            disabled={!profileConsent}
            className="px-4 py-1.5 rounded-lg bg-sky-500 text-white font-semibold text-xs hover:opacity-95 cursor-pointer disabled:opacity-40 shrink-0"
          >
            Save Profile
          </button>
        </div>
      </form>

      <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4">
        <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
          Terminal Preferences
        </h2>

        <div className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
          <div className="py-3.5 flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">Appearance Theme</div>
              <div className="text-[0.6875rem] text-slate-500 dark:text-zinc-400">Obsidian dark terminal or crisp daylight mode</div>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-50 dark:bg-[#141824] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 cursor-pointer"
            >
              {resolvedTheme === 'dark' ? 'Dark Mode' : 'Light Mode'}
            </button>
          </div>

          <div className="py-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">Workspace Base Currency (FX Sync)</div>
              <div className="text-[0.6875rem] text-slate-500 dark:text-zinc-400">Convert Crypto, Personal Finances &amp; Real Estate to your chosen currency</div>
            </div>
            <select
              aria-label="Desktop Workspace Base Currency"
              value={displayCurr}
              onChange={(e) => handleCurrencyChange(e.target.value)}
              className="rounded-lg px-3 py-1.5 text-xs font-mono font-semibold border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141824] text-slate-900 dark:text-white cursor-pointer focus:outline-none focus:border-sky-500"
            >
              <option value="AUTO">Auto (Broker)</option>
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="py-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">Biometric App Lock</div>
              <div className="text-[0.6875rem] text-slate-500 dark:text-zinc-400">Require biometric verification when opening Terminal</div>
            </div>
            <button
              type="button"
              onClick={() => void handleToggleBiometric()}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer shrink-0 ${
                biometricEnabled
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-400'
                  : 'bg-slate-50 dark:bg-[#141824] border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300'
              }`}
            >
              {biometricEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <div className="py-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">Cookie &amp; Third-Party Embed Consent</div>
              <div className="text-[0.6875rem] text-slate-500 dark:text-zinc-400">
                Third-party embeds (maps, logos): {consent.thirdPartyEmbeds ? 'Enabled' : 'Disabled'} • Analytics: {consent.analytics ? 'Enabled' : 'Disabled'}
              </div>
            </div>
            <button
              type="button"
              onClick={openPreferences}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-50 dark:bg-[#141824] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 cursor-pointer shrink-0"
            >
              Manage Consent
            </button>
          </div>

          <div className="py-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">Erase Local Browser Data (GDPR Right to Erasure)</div>
              <div className="text-[0.6875rem] text-slate-500 dark:text-zinc-400">
                Permanently delete all locally stored profile, watchlist, and workspace data from this browser.
              </div>
            </div>
            <button
              type="button"
              onClick={handleEraseLocalData}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:hover:bg-rose-900/40 dark:border-rose-900/60 cursor-pointer shrink-0"
            >
              Erase Local Data
            </button>
          </div>

          <div className="py-3.5 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <Shield className="w-4 h-4 text-sky-500" />
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">Privacy Mask Mode</div>
                <div className="text-[0.6875rem] text-slate-500 dark:text-zinc-400">Blur all balances and monetary quantities across the terminal</div>
              </div>
            </div>
            <button
              type="button"
              onClick={togglePrivacyMode}
              className={`h-6 w-11 rounded-full transition-colors p-0.5 cursor-pointer ${isPrivacyMode ? 'bg-sky-500' : 'bg-slate-300 dark:bg-[#242838]'}`}
            >
              <div className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${isPrivacyMode ? 'translate-x-5' : 'translate-x-0'}`} />
            </button>
          </div>

          <div className="py-3.5 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <Trash2 className="w-4 h-4 text-rose-500" />
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">Clear Backend Cache</div>
                <div className="text-[0.6875rem] text-slate-500 dark:text-zinc-400">Force fresh pull from Trading 212 endpoints</div>
              </div>
            </div>
            <button
              onClick={handleClearCache}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:hover:bg-rose-900/40 dark:border-rose-900/60 transition active:scale-[0.98] cursor-pointer"
            >
              Clear Cache
            </button>
          </div>
        </div>

        {statusMsg && <div className="text-xs font-mono text-emerald-500">{statusMsg}</div>}
      </div>

      {/* Rate Limit Health */}
      <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
        <div className="flex items-center space-x-2">
          <Activity className="w-4 h-4 text-sky-500" />
          <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
            Trading 212 API Rate Limiter Status
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {rateLimits.map((item) => (
            <div key={item.id} className="p-3 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] flex items-center justify-between text-xs">
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">{item.description}</div>
                <div className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400">{item.officialLimit}</div>
              </div>
              <span className="px-2 py-0.5 rounded-md text-[0.625rem] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/80 dark:text-emerald-400 dark:border-emerald-800/80">
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Live Server Logs Stream */}
      <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <Terminal className="w-4 h-4 text-emerald-500" />
            <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Live Server Logs
            </h3>
            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[0.625rem] font-mono bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
              <span className={`w-1.5 h-1.5 rounded-full ${logsPaused ? 'bg-amber-500' : 'bg-emerald-500 animate-pulse'}`} />
              <span>{logsPaused ? 'PAUSED' : 'STREAMING'}</span>
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setLogsPaused((p) => !p)}
              className="px-2.5 py-1 rounded-lg text-[0.6875rem] font-mono bg-slate-100 dark:bg-[#141824] hover:bg-slate-200 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-200 inline-flex items-center space-x-1 cursor-pointer"
            >
              {logsPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              <span>{logsPaused ? 'Resume' : 'Pause'}</span>
            </button>
            <button
              type="button"
              onClick={() => setLogs([])}
              className="px-2.5 py-1 rounded-lg text-[0.6875rem] font-mono bg-slate-100 dark:bg-[#141824] hover:bg-slate-200 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-200 cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="h-64 overflow-y-auto rounded-lg bg-[#090b10] text-zinc-200 p-3 font-mono text-[0.6875rem] space-y-1.5 border border-slate-800">
          {logs.length === 0 ? (
            <div className="text-zinc-500">Waiting for server log events...</div>
          ) : (
            logs.map((l) => {
              const badgeStyle =
                l.level === 'ERROR'
                  ? 'bg-rose-500/20 text-rose-400 border-rose-500/30'
                  : l.level === 'WARN'
                  ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                  : l.level === 'HEARTBEAT'
                  ? 'bg-fuchsia-500/20 text-fuchsia-400 border-fuchsia-500/30'
                  : l.level === 'HTTP'
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                  : 'bg-sky-500/20 text-sky-400 border-sky-500/30';
              return (
                <div key={l.id} className="flex items-start gap-2 leading-relaxed">
                  <span className="text-zinc-500 shrink-0 tabular-nums">
                    {new Date(l.timestamp).toLocaleTimeString([], { hour12: false })}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded border text-[0.625rem] font-bold uppercase tracking-wider shrink-0 w-18 text-center ${badgeStyle}`}>
                    {l.level}
                  </span>
                  <span className="text-zinc-400 font-semibold shrink-0 w-16 truncate">
                    {l.source}
                  </span>
                  <span className="text-zinc-200 break-all">{l.message}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
      </div>

      {/* Unified Erase Local Data Confirmation Sheet / Dialog */}
      <GlassPopover
        open={confirmEraseOpen}
        onClose={() => setConfirmEraseOpen(false)}
        title="Erase All Local Data?"
        widthClass="w-80"
        contentClassName="space-y-3"
      >
        <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
          This will permanently delete your locally stored profile, watchlist, budgets, debts, crypto, and real estate data from this browser.
        </p>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => setConfirmEraseOpen(false)}
            className="py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-zinc-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirmEraseLocalData}
            className="py-2 rounded-xl text-xs font-semibold bg-rose-500 text-white cursor-pointer"
          >
            Erase Data
          </button>
        </div>
      </GlassPopover>
    </div>
  );
};
