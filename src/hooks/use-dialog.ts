import { useEffect, useRef } from "react";

// Moves focus into an open panel, keeps Tab inside, closes on Escape, then restores focus.
export function useDialog<T extends HTMLElement>(open: boolean, close: () => void) {
  const ref = useRef<T>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    const el = ref.current;
    if (!open || !el) return;
    const before = document.activeElement as HTMLElement | null;
    const items = () =>
      [...el.querySelectorAll<HTMLElement>("a[href],button,input,textarea,select,summary")].filter(
        (n) => n.offsetParent !== null && !n.hasAttribute("disabled"),
      );
    items()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return closeRef.current();
      if (e.key !== "Tab") return;
      const list = items();
      const first = list[0];
      const last = list[list.length - 1];
      const out = !el.contains(document.activeElement);
      if (e.shiftKey && (out || document.activeElement === first)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && (out || document.activeElement === last)) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus();
    };
  }, [open]);
  return ref;
}

export function usePauseVideosForReducedMotion() {
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const stop = (v: EventTarget | null) => {
      if (query.matches && v instanceof HTMLVideoElement) v.pause();
    };
    const onPlay = (e: Event) => stop(e.target);
    document.addEventListener("play", onPlay, true);
    document.querySelectorAll("video").forEach(stop);
    return () => document.removeEventListener("play", onPlay, true);
  }, []);
}
