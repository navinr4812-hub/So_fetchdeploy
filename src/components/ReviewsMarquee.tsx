import { useEffect, useRef } from "react";
import type { ReviewRow } from "@/lib/reviews.functions";
import { CONFIRMED_CUSTOMER_PHOTOS } from "@/lib/confirmed-photos";

const confirmed = (id: string) => CONFIRMED_CUSTOMER_PHOTOS.includes(id);

// Same speed as the original CSS marquee.
const DURATION_SECONDS = 60;

export function ReviewsMarquee({ reviews }: { reviews: ReviewRow[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const startXRef = useRef(0);
  const startOffsetRef = useRef(0);
  const singleWidthRef = useRef(0);

  // Duplicate the list once — the CSS animation below relies on exactly two
  // copies (it slides by -50% of the doubled track, i.e. one copy-width).
  const loop = reviews.length ? [...reviews, ...reviews] : [];

  // Reads the track's current translateX in px, whether it's currently
  // being driven by the CSS animation or by a manual drag.
  function currentTranslateX(track: HTMLDivElement): number {
    const transform = getComputedStyle(track).transform;
    if (!transform || transform === "none") return 0;
    const match2d = transform.match(/^matrix\(([^)]+)\)$/);
    const match3d = transform.match(/^matrix3d\(([^)]+)\)$/);
    if (match2d) {
      const parts = match2d[1].split(",").map((s) => parseFloat(s.trim()));
      return parts[4] ?? 0;
    }
    if (match3d) {
      const parts = match3d[1].split(",").map((s) => parseFloat(s.trim()));
      return parts[12] ?? 0;
    }
    return 0;
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const track = trackRef.current;
    if (!track) return;
    draggingRef.current = true;
    pointerIdRef.current = e.pointerId;
    track.setPointerCapture(e.pointerId);
    startXRef.current = e.clientX;
    startOffsetRef.current = currentTranslateX(track);
    singleWidthRef.current = track.scrollWidth / 2;
    // Hand control from the CSS animation to a manual transform so the
    // drag tracks the pointer 1:1.
    track.style.animation = "none";
    track.style.transform = `translateX(${startOffsetRef.current}px)`;
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const track = trackRef.current;
    if (!track || !draggingRef.current || e.pointerId !== pointerIdRef.current) return;
    const delta = e.clientX - startXRef.current;
    let next = startOffsetRef.current + delta;
    const w = singleWidthRef.current;
    if (w > 0) {
      // Wrap so a long drag in either direction feels endless.
      while (next <= -w) next += w;
      while (next > 0) next -= w;
    }
    track.style.transform = `translateX(${next}px)`;
  }

  function endDrag() {
    const track = trackRef.current;
    if (!track || !draggingRef.current) return;
    draggingRef.current = false;
    pointerIdRef.current = null;

    const current = currentTranslateX(track);
    const w = singleWidthRef.current || 1;
    // How far through one copy-width are we? (0..1)
    const progress = ((-current % w) + w) % w / w;
    // Resume the CSS animation exactly from here using a negative delay,
    // so it continues seamlessly instead of snapping back to the start.
    track.style.transform = "";
    track.style.animation = `reviews-marquee ${DURATION_SECONDS}s linear infinite`;
    track.style.animationDelay = `${-(progress * DURATION_SECONDS)}s`;
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerId !== pointerIdRef.current) return;
    endDrag();
  }

  // Safety net: if a pointer capture is somehow lost without an up/cancel
  // event reaching the element (rare, but happens on some mobile browsers),
  // this window-level listener guarantees the drag still ends cleanly.
  useEffect(() => {
    const onWindowPointerUp = () => endDrag();
    window.addEventListener("pointerup", onWindowPointerUp);
    window.addEventListener("pointercancel", onWindowPointerUp);
    return () => {
      window.removeEventListener("pointerup", onWindowPointerUp);
      window.removeEventListener("pointercancel", onWindowPointerUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!reviews.length) return null;

  return (
    <section id="reviews" className="container-page py-8 scroll-mt-24 md:py-12">
      <div className="relative overflow-hidden">
        <h2 className="mb-4 font-display text-2xl font-bold text-charcoal md:text-3xl">gifting moments</h2>

        {/* Marquee track — auto-slides via CSS (reliable, runs on its own),
            and can be grabbed and dragged left/right at any time (mouse or
            touch); on release it picks the CSS slide back up seamlessly
            from wherever it was left. */}
        <div
          className="relative"
          style={{
            maskImage:
              "linear-gradient(to right, transparent 0, black 6%, black 94%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to right, transparent 0, black 6%, black 94%, transparent 100%)",
          }}
        >
          <div
            ref={trackRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="flex gap-4 md:gap-6 animate-reviews-marquee w-max cursor-grab active:cursor-grabbing select-none [touch-action:pan-y]"
          >
            {loop.map((r, i) => (
              <div
                key={`${r.id}-${i}`}
                className="group relative w-[160px] sm:w-[200px] md:w-[240px] shrink-0 overflow-hidden rounded-2xl bg-white"
              >
                <img
                  src={r.image_url}
                  alt={confirmed(r.id) ? "real customer photo" : "gifting photo"}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="w-full h-[210px] sm:h-[260px] md:h-[300px] object-cover pointer-events-none"
                />

                {confirmed(r.id) && (
                  <span className="absolute left-2 top-2 rounded-md bg-white/95 px-2 py-0.5 text-[11px] font-semibold text-charcoal">
                    real customer
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
