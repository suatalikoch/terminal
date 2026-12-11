import { useLayoutEffect, useRef } from 'react';

/**
 * Global Apple-grade desktop pointer physics controller:
 *  - Magnetic Buttons: elements with `[data-magnetic]` lean gently toward the mouse
 *    and spring back on leave (strictly desktop fine-pointer devices).
 *  - Mouse Spotlight: cards with `[data-spotlight]` (and standard surface cards)
 *    illuminate the exact spot under the cursor with a soft radial highlight.
 *
 * Uses a single passive delegated listener with zero React re-renders and respects
 * `prefers-reduced-motion: reduce`.
 */
export function initAppleMotion(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {};

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let activeMagnetic: HTMLElement | null = null;
  let activeSpotlight: HTMLElement | null = null;

  const resetMagnetic = (el: HTMLElement | null) => {
    if (!el) return;
    el.style.removeProperty('--mag-x');
    el.style.removeProperty('--mag-y');
    el.removeAttribute('data-magnetic-active');
  };

  const resetSpotlight = (el: HTMLElement | null) => {
    if (!el) return;
    el.style.setProperty('--spot-opacity', '0');
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!finePointer.matches || reducedMotion.matches || e.pointerType !== 'mouse') return;
    const target = e.target as HTMLElement | null;
    if (!target) return;

    // 1. Magnetic buttons (opt-in via [data-magnetic] or primary action buttons)
    const magEl = target.closest<HTMLElement>('[data-magnetic]');
    if (activeMagnetic && activeMagnetic !== magEl) {
      resetMagnetic(activeMagnetic);
    }
    activeMagnetic = magEl;

    if (magEl && !magEl.hasAttribute('disabled')) {
      const rect = magEl.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width * 0.5)) * 0.22;
      const dy = (e.clientY - (rect.top + rect.height * 0.5)) * 0.22;
      const clampedX = Math.max(-5, Math.min(5, dx));
      const clampedY = Math.max(-4, Math.min(4, dy));
      magEl.style.setProperty('--mag-x', `${clampedX.toFixed(2)}px`);
      magEl.style.setProperty('--mag-y', `${clampedY.toFixed(2)}px`);
      magEl.setAttribute('data-magnetic-active', 'true');
    }

    // 2. Mouse spotlight on cards
    const spotEl = target.closest<HTMLElement>('[data-spotlight], .apple-spotlight');
    if (activeSpotlight && activeSpotlight !== spotEl) {
      resetSpotlight(activeSpotlight);
    }
    activeSpotlight = spotEl;

    if (spotEl) {
      const rect = spotEl.getBoundingClientRect();
      spotEl.style.setProperty('--spot-x', `${(e.clientX - rect.left).toFixed(1)}px`);
      spotEl.style.setProperty('--spot-y', `${(e.clientY - rect.top).toFixed(1)}px`);
      spotEl.style.setProperty('--spot-opacity', '1');
    }
  };

  const onPointerLeave = () => {
    resetMagnetic(activeMagnetic);
    activeMagnetic = null;
    resetSpotlight(activeSpotlight);
    activeSpotlight = null;
  };

  const pendingClearTimers = new WeakMap<Element, number>();

  const cancelClearTimer = (wrapper: Element) => {
    const t = pendingClearTimers.get(wrapper);
    if (t !== undefined) {
      window.clearTimeout(t);
      pendingClearTimers.delete(wrapper);
    }
  };

  const clearChartWrapper = (wrapper: Element) => {
    cancelClearTimer(wrapper);
    wrapper.setAttribute('data-touch-dismissed', 'true');
    const fire = () => {
      wrapper.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, pointerType: 'touch' }));
      wrapper.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
      const surface = wrapper.querySelector('.recharts-surface');
      if (surface) {
        surface.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, pointerType: 'touch' }));
        surface.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
      }
    };
    fire();
    // Mobile browsers can fire a delayed compatibility mousemove ~30-50ms after touchend
    const timer = window.setTimeout(() => {
      pendingClearTimers.delete(wrapper);
      if (wrapper.getAttribute('data-touch-dismissed') === 'true') {
        fire();
      }
    }, 60);
    pendingClearTimers.set(wrapper, timer);
  };

  const dismissChartTooltips = (exceptWrapper: Element | null = null) => {
    document.querySelectorAll('.recharts-wrapper').forEach((wrapper) => {
      if (wrapper === exceptWrapper) return;
      clearChartWrapper(wrapper);
    });
  };

  const findChartWrapperFromTouch = (e: TouchEvent): Element | null => {
    const target = e.target as Element | null;
    const direct = target?.closest('.recharts-wrapper');
    if (direct) return direct;
    const touch = e.touches[0];
    if (!touch) return null;
    const wrappers = document.querySelectorAll('.recharts-wrapper');
    for (const w of wrappers) {
      const r = w.getBoundingClientRect();
      if (touch.clientX >= r.left && touch.clientX <= r.right && touch.clientY >= r.top && touch.clientY <= r.bottom) {
        return w;
      }
    }
    return null;
  };

  const forwardTouchMoveToChart = (wrapper: Element, e: TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    const surface = wrapper.querySelector('.recharts-surface') ?? wrapper;
    surface.dispatchEvent(
      new MouseEvent('mousemove', {
        bubbles: true,
        cancelable: true,
        clientX: touch.clientX,
        clientY: touch.clientY,
      })
    );
  };

  const onTouchStart = (e: TouchEvent) => {
    const wrapper = findChartWrapperFromTouch(e);
    if (wrapper) {
      cancelClearTimer(wrapper);
      wrapper.removeAttribute('data-touch-dismissed');
      forwardTouchMoveToChart(wrapper, e);
    }
    dismissChartTooltips(wrapper);
  };

  const onTouchMove = (e: TouchEvent) => {
    const wrapper = findChartWrapperFromTouch(e);
    if (wrapper) {
      cancelClearTimer(wrapper);
      wrapper.removeAttribute('data-touch-dismissed');
      forwardTouchMoveToChart(wrapper, e);
    }
  };

  const onTouchEnd = () => {
    // Immediately hide chart tooltips the moment the user lifts their finger
    dismissChartTooltips(null);
  };

  const onMouseEnterChart = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const target = e.target as Element | null;
    const wrapper = target?.closest('.recharts-wrapper');
    if (wrapper) {
      cancelClearTimer(wrapper);
      if (wrapper.hasAttribute('data-touch-dismissed')) {
        wrapper.removeAttribute('data-touch-dismissed');
      }
    }
  };

  const onScrollDismiss = () => {
    dismissChartTooltips(null);
  };

  const isFinePointer = finePointer.matches;
  if (isFinePointer) {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointermove', onMouseEnterChart, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('blur', onPointerLeave, { passive: true });
  }
  window.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
  window.addEventListener('touchmove', onTouchMove, { passive: true, capture: true });
  window.addEventListener('touchend', onTouchEnd, { passive: true, capture: true });
  window.addEventListener('touchcancel', onTouchEnd, { passive: true, capture: true });
  window.addEventListener('scroll', onScrollDismiss, { passive: true, capture: true });

  return () => {
    if (isFinePointer) {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointermove', onMouseEnterChart);
      document.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
    }
    window.removeEventListener('touchstart', onTouchStart, true);
    window.removeEventListener('touchmove', onTouchMove, true);
    window.removeEventListener('touchend', onTouchEnd, true);
    window.removeEventListener('touchcancel', onTouchEnd, true);
    window.removeEventListener('scroll', onScrollDismiss, true);
    resetMagnetic(activeMagnetic);
    resetSpotlight(activeSpotlight);
  };
}

/**
 * Interruptible FLIP row-sorting animation hook.
 * Attach `containerRef` to a `<tbody>` or list container whose direct/descendant items
 * have `data-flip-id={uniqueId}`. Whenever `orderKey` changes (e.g. sorting or filtering),
 * each item smoothly glides from its previous visual position to its new slot.
 * If triggered again mid-flight, it reads the current mid-animation rect and retargets immediately.
 */
export function useFlipList<T extends HTMLElement = HTMLTableSectionElement>(orderKey: string) {
  const containerRef = useRef<T | null>(null);
  const prevPosRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const prevOrderKeyRef = useRef<string>(orderKey);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const nodes = Array.from(container.querySelectorAll<HTMLElement>('[data-flip-id]'));
    const nextPos = new Map<string, { x: number; y: number }>();
    const orderChanged = prevOrderKeyRef.current !== orderKey;

    if (!reduced && orderChanged && prevPosRef.current.size > 0) {
      // Cancel any in-flight WAAPI animations so we measure clean final layout coordinates
      for (const node of nodes) {
        if (typeof node.getAnimations === 'function') {
          node.getAnimations().forEach((anim) => anim.cancel());
        }
      }

      const cRect = container.getBoundingClientRect();
      for (const node of nodes) {
        const id = node.dataset.flipId;
        if (!id) continue;

        const r = node.getBoundingClientRect();
        const pos = { x: r.left - cRect.left, y: r.top - cRect.top };
        nextPos.set(id, pos);

        const old = prevPosRef.current.get(id);
        if (!old) continue;

        const deltaX = old.x - pos.x;
        const deltaY = old.y - pos.y;
        if (Math.abs(deltaX) < 0.5 && Math.abs(deltaY) < 0.5) continue;

        if (typeof node.animate === 'function') {
          node.animate(
            [
              { transform: `translate3d(${deltaX}px, ${deltaY}px, 0)` },
              { transform: 'translate3d(0, 0, 0)' },
            ],
            {
              duration: 380,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'none',
            }
          );
        }
      }
    } else {
      const cRect = container.getBoundingClientRect();
      for (const node of nodes) {
        const id = node.dataset.flipId;
        if (id) {
          const r = node.getBoundingClientRect();
          nextPos.set(id, { x: r.left - cRect.left, y: r.top - cRect.top });
        }
      }
    }

    prevPosRef.current = nextPos;
    prevOrderKeyRef.current = orderKey;
  }, [orderKey]);

  return containerRef;
}
