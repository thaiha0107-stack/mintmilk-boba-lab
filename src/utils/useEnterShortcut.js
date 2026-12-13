import { useEffect, useRef } from 'react';

/**
 * Triggers `onEnter` when the user presses Enter outside modals and utility controls.
 */
export function useEnterShortcut(onEnter, enabled = true) {
  const handlerRef = useRef(onEnter);
  handlerRef.current = onEnter;

  useEffect(() => {
    if (!enabled) return undefined;
    const handleKeyDown = (e) => {
      if (e.key !== 'Enter' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target;
      const tag = target?.tagName;
      if (tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (target?.closest?.('[data-enter-self="true"]')) return;
      if (document.querySelector('.fixed.inset-0.z-50')) return;
      e.preventDefault();
      handlerRef.current?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled]);
}
