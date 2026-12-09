import React, { useEffect, useState } from 'react';
import { Shield, Trash2, Activity, User, Terminal, Pause, Play, Server } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { usePrivacy } from '../context/PrivacyContext';
import { ApiService, buildApiUrl, getApiBaseUrl, getDefaultApiBaseUrl, setApiBaseUrl } from '../services/api';
import { RateLimitStatusItem } from '../types';
import { loadUserProfile } from './Sidebar';

interface SettingsViewProps {
  onCacheCleared: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onCacheCleared }) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { isPrivacyMode, togglePrivacyMode } = usePrivacy();
  const [rateLimits, setRateLimits] = useState<RateLimitStatusItem[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [profile, setProfile] = useState(() => loadUserProfile());
  const [logs, setLogs] = useState<Array<{ id: number; timestamp: string; level: string; source: string; message: string }>>([]);
  const [logsPaused, setLogsPaused] = useState(false);
  const [apiUrlInput, setApiUrlInput] = useState(() => getApiBaseUrl());
  const [activeApiUrl, setActiveApiUrl] = useState(() => getApiBaseUrl());
  const [apiTestStatus, setApiTestStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [testingApi, setTestingApi] = useState(false);

  useEffect(() => {
    ApiService.getRateLimits().then(setRateLimits).catch(() => {});
  }, [activeApiUrl]);

  useEffect(() => {
    const es = new EventSource(buildApiUrl('/api/logs/stream'));
    es.onmessage = (evt) => {
      if (logsPaused) return;
      try {
        const entry = JSON.parse(evt.data);
        setLogs((prev) => [...prev.slice(-149), entry]);
      } catch {
        // ignore malformed chunk
      }
    };
    return () => es.close();
  }, [logsPaused, activeApiUrl]);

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
    localStorage.setItem('p212_profile', JSON.stringify(profile));
    window.dispatchEvent(new Event('p212_profile_updated'));
    setStatusMsg('Profile saved.');
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const handleClearCache = async () => {
    await ApiService.clearCache();
    setStatusMsg('Server cache cleared.');
    onCacheCleared();
    setTimeout(() => setStatusMsg(''), 3000);
  };

  return (
    <div className="space-y-4 w-full">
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
          <span className="text-[10px] text-slate-500 dark:text-zinc-400">
            Update Cloudflared tunnel without rebuilding APK/IPA
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="url"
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
            <label className="text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">Name</label>
            <input
              type="text"
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              className="w-full rounded-lg px-3 py-2 text-xs border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">Email</label>
            <input
              type="email"
              value={profile.email}
              onChange={(e) => setProfile({ ...profile, email: e.target.value })}
              className="w-full rounded-lg px-3 py-2 text-xs border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">Avatar Image URL (Optional)</label>
            <input
              type="url"
              placeholder="https://..."
              value={profile.avatarUrl || ''}
              onChange={(e) => setProfile({ ...profile, avatarUrl: e.target.value })}
              className="w-full rounded-lg px-3 py-2 text-xs border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-4 py-1.5 rounded-lg bg-sky-500 text-white font-semibold text-xs hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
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
              <div className="text-[11px] text-slate-500 dark:text-zinc-400">Obsidian dark terminal or crisp daylight mode</div>
            </div>
            <button
              onClick={toggleTheme}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-50 dark:bg-[#141824] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 cursor-pointer active:scale-[0.98]"
            >
              {resolvedTheme === 'dark' ? 'Dark Mode' : 'Light Mode'}
            </button>
          </div>

          <div className="py-3.5 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <Shield className="w-4 h-4 text-sky-500" />
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">Privacy Mask Mode</div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400">Blur all balances and monetary quantities across the terminal</div>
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
                <div className="text-[11px] text-slate-500 dark:text-zinc-400">Force fresh pull from Trading 212 endpoints</div>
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {rateLimits.map((item) => (
            <div key={item.id} className="p-3 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] flex items-center justify-between text-xs">
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">{item.description}</div>
                <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">{item.officialLimit}</div>
              </div>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/80 dark:text-emerald-400 dark:border-emerald-800/80">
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
            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-mono bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
              <span className={`w-1.5 h-1.5 rounded-full ${logsPaused ? 'bg-amber-500' : 'bg-emerald-500 animate-pulse'}`} />
              <span>{logsPaused ? 'PAUSED' : 'STREAMING'}</span>
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setLogsPaused((p) => !p)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-[#141824] hover:bg-slate-200 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-200 inline-flex items-center space-x-1 cursor-pointer"
            >
              {logsPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              <span>{logsPaused ? 'Resume' : 'Pause'}</span>
            </button>
            <button
              type="button"
              onClick={() => setLogs([])}
              className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-[#141824] hover:bg-slate-200 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-200 cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="h-64 overflow-y-auto rounded-lg bg-[#090b10] text-zinc-200 p-3 font-mono text-[11px] space-y-1.5 border border-slate-800">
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
                  <span className={`px-1.5 py-0.2 rounded border text-[9px] font-bold uppercase tracking-wider shrink-0 w-[72px] text-center ${badgeStyle}`}>
                    {l.level}
                  </span>
                  <span className="text-zinc-400 font-semibold shrink-0 w-[64px] truncate">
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
  );
};
