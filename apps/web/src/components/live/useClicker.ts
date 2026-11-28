import { useEffect, useRef } from "react";

/**
 * Calls `onNext` when a presentation clicker's "next" button is pressed (PageDown; most clickers
 * send PageDown/PageUp). Ignored while typing in a field, and held keys don't repeat.
 */
export function useClickerNext(enabled: boolean, onNext: () => void): void {
  const cb = useRef(onNext);
  cb.current = onNext;
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "PageDown" || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      e.preventDefault();
      cb.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}
