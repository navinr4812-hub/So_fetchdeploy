import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatINR, type Product } from "@/lib/products";
import { useCartActions } from "@/lib/cart";

export function ProductCard({
  product,
  priority,
  minimal = false,
  aspectClass,
  calm = false,
}: {
  product: Product;
  priority?: boolean;
  minimal?: boolean;
  aspectClass?: string;
  /** Home page: no overlay pills, animation or decoration. */
  calm?: boolean;
}) {
  const { add } = useCartActions();
  const isGrandGesture =
    !!product.grandGesture || (product.occasions ?? []).includes("grand-gestures");

  // Hero video autoplay — only while the card is actually in view, so a
  // full grid of cards doesn't try to decode a dozen videos at once.
  const videoRef = useRef<HTMLVideoElement>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !product.heroVideoUrl) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.5,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [product.heroVideoUrl]);
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (inView) el.play().catch(() => {});
    else el.pause();
  }, [inView]);

  return (
    <div
      className={`group flex h-full flex-col bg-white overflow-hidden ${calm ? "rounded-2xl border border-charcoal/10" : "rounded-[1.5rem] shadow-sm"} ${isGrandGesture && !calm ? "grand-gesture-card" : ""}`}
    >
      {/* ── Image / hero video ── */}
      <Link
        to="/product/$slug"
        params={{ slug: product.slug }}
        aria-label={product.name}
        className={`relative block overflow-hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-charcoal ${calm ? "" : "rounded-[1.5rem]"} ${aspectClass ?? "aspect-[3/4]"}`}
      >
        {product.heroVideoUrl ? (
          <video
            ref={videoRef}
            src={product.heroVideoUrl}
            poster={product.image || undefined}
            muted
            loop
            playsInline
            preload="metadata"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        ) : product.image && !imageFailed ? (
          <img
            // An image can fail before React attaches onError (server-rendered pages).
            ref={(el) => {
              if (el?.complete && el.naturalWidth === 0) setImageFailed(true);
            }}
            onError={() => setImageFailed(true)}
            src={product.image}
            alt={product.name}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            fetchPriority={priority ? "high" : "low"}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center bg-blush p-3 text-center text-xs text-charcoal/70">
            photo unavailable
          </span>
        )}

        {/* Best-seller badge */}
        {product.bestSeller && !calm && (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-white/90 backdrop-blur-sm px-2.5 py-0.5 text-[10px] font-semibold text-hotpink shadow-sm">
            ♡ best seller
          </span>
        )}

        {/* Grand Gesture badge — golden-white, same pattern as best seller */}
        {isGrandGesture && !calm && (
          <span className="absolute right-2.5 top-2.5 rounded-full bg-gradient-to-r from-[#fff8e6] to-[#fbe6ad] px-2.5 py-0.5 text-[10px] font-semibold text-[#9a7215] shadow-sm">
            ✧ grand gesture
          </span>
        )}
      </Link>

      {/* ── Info row below image ── */}
      {!minimal && (
        <div
          className={`flex flex-1 flex-col gap-1 ${calm ? "p-2.5 md:p-3" : "px-3 pt-3 pb-3 sm:px-4"}`}
        >
          <p className="break-words font-sans text-[13px] leading-snug text-charcoal">
            {product.name}
          </p>
          {calm && (product.bestSeller || isGrandGesture) && (
            <span className="text-[11px] font-medium text-hotpink">
              {product.bestSeller ? "best seller" : "grand gesture"}
            </span>
          )}
          <div className="mt-auto flex items-center justify-between gap-2 pt-1">
            {/* Price — Fraunces serif */}
            <span className="font-display text-[17px] md:text-[20px] font-semibold text-charcoal leading-tight">
              {formatINR(product.price)}
            </span>

            {/* + button — blush circle, always visible */}
            <button
              type="button"
              aria-label={`Add ${product.name} to bag`}
              onClick={(e) => {
                e.preventDefault();
                add({
                  slug: product.slug,
                  name: product.name,
                  price: product.price,
                  image: product.image,
                });
              }}
              className="shrink-0 grid h-11 w-11 place-items-center rounded-full bg-blush text-hotpink transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-charcoal hover:bg-hotpink hover:text-white active:scale-95"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
