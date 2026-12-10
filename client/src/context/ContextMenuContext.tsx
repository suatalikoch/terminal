import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { Check } from 'lucide-react';
import { LiquidGlassLayer } from '../components/LiquidGlass';

export type ContextMenuItem =
  | {
      type?: 'item';
      id: string;
      label: string;
      icon?: React.ReactNode;
      shortcut?: string;
      danger?: boolean;
      disabled?: boolean;
      checked?: boolean;
      onClick: () => void;
    }
  | {
      type: 'separator';
      id?: string;
    };

interface ContextMenuState {
  x: number;
  y: number;
  title: string;
  items: ContextMenuItem[];
}

interface ContextMenuContextValue {
  openContextMenu: (e: React.MouseEvent, title: string, items: ContextMenuItem[]) => void;
  closeContextMenu: () => void;
}

const ContextMenuContext = createContext<ContextMenuContextValue | null>(null);

export const ContextMenuProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [menu, setMenu] = useState<ContextMenuState | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });

  const closeContextMenu = useCallback(() => setMenu(null), []);

  const openContextMenu = useCallback((e: React.MouseEvent, title: string, items: ContextMenuItem[]) => {
    const isPhoneOrTouch =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(max-width: 767px)').matches ||
        window.matchMedia?.('(pointer: coarse)').matches);
    e.preventDefault();
    if (isPhoneOrTouch) return;
    e.stopPropagation();
    setPos({ left: e.clientX, top: e.clientY });
    setMenu({ x: e.clientX, y: e.clientY, title, items });
  }, []);

  useEffect(() => {
    if (!menu || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const pad = 8;
    const maxLeft = Math.max(pad, window.innerWidth - rect.width - pad);
    const maxTop = Math.max(pad, window.innerHeight - rect.height - pad);
    setPos({
      left: Math.min(menu.x, maxLeft),
      top: Math.min(menu.y, maxTop)
    });
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const onMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(null);
    };
    const onScroll = () => setMenu(null);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [menu]);

  return (
    <ContextMenuContext.Provider value={{ openContextMenu, closeContextMenu }}>
      {children}
      {menu && (
        <div
          ref={menuRef}
          style={{ left: pos.left, top: pos.top }}
          onContextMenu={(e) => e.preventDefault()}
          className="fixed z-[100] min-w-[215px] max-w-[270px] rounded-2xl bg-transparent shadow-[0_20px_50px_-12px_rgba(0,0,0,0.5)] py-1.5 text-xs select-none animate-apple-pop origin-top-left overflow-hidden"
        >
          <LiquidGlassLayer variant="popover" className="rounded-2xl" />
          <div className="relative z-10 px-3 py-1.5 text-[0.625rem] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 border-b border-slate-200/60 dark:border-white/[0.08] mb-1 truncate">
            {menu.title}
          </div>
          <div className="relative z-10">
          {menu.items.map((item, idx) => {
            if (item.type === 'separator') {
              return <div key={item.id || `sep-${idx}`} className="my-1 border-t border-slate-200/70 dark:border-white/[0.08]" />;
            }
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => {
                  if (item.disabled) return;
                  item.onClick();
                  setMenu(null);
                }}
                className={`w-full px-3 py-1.5 flex items-center justify-between gap-3 text-left transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  item.danger
                    ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                    : 'text-slate-700 dark:text-zinc-200 hover:bg-slate-900/5 dark:hover:bg-white/[0.06]'
                }`}
              >
                <span className="flex items-center space-x-2 min-w-0">
                  {item.icon && <span className="w-3.5 h-3.5 shrink-0 flex items-center justify-center opacity-80">{item.icon}</span>}
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="flex items-center space-x-1.5 shrink-0">
                  {item.checked !== undefined && item.checked && <Check className="w-3.5 h-3.5 text-sky-500" />}
                  {item.shortcut && (
                    <kbd className="text-[0.625rem] font-mono text-slate-400 dark:text-zinc-500">{item.shortcut}</kbd>
                  )}
                </span>
              </button>
            );
          })}
          </div>
        </div>
      )}
    </ContextMenuContext.Provider>
  );
};

export function useContextMenu() {
  const ctx = useContext(ContextMenuContext);
  if (!ctx) throw new Error('useContextMenu must be used within ContextMenuProvider');
  return ctx;
}
