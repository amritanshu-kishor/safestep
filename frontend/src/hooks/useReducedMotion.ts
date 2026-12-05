import { useEffect, useState } from "react";

function getReducedMotionPreference(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return Boolean(window.matchMedia("(prefers-reduced-motion: reduce)")?.matches);
}

/**
 * Tracks the user's `prefers-reduced-motion: reduce` media preference reactively.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(getReducedMotionPreference);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    setReduced(Boolean(mq.matches));
    const handler = (event: MediaQueryListEvent) => setReduced(event.matches);
    mq.addEventListener?.("change", handler);
    return () => mq.removeEventListener?.("change", handler);
  }, []);

  return reduced;
}
