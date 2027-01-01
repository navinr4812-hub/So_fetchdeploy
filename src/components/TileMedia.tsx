import { useEffect, useRef, useState } from "react";

export type TileMediaKind = "image" | "video";

/**
 * Renders a single piece of tile media — a photo or a short clip — behind
 * a shared `object-cover` treatment so callers (category tiles, hero
 * carousel photo stacks) don't have to branch on `<img>` vs `<video>`
 * themselves.
 *
 * Videos only start playing once actually scrolled into view (same
 * IntersectionObserver pattern as ProductCard's hero video) so a page with
 * several clips doesn't try to decode all of them at once, and pause again
 * once they scroll away.
 */
export function TileMedia({
  src,
  kind = "image",
  poster,
  alt = "",
  className,
  loading = "lazy",
}: {
  src: string;
  kind?: TileMediaKind;
  poster?: string;
  alt?: string;
  className?: string;
  loading?: "lazy" | "eager";
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || kind !== "video") return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.25,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [kind]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (inView) el.play().catch(() => {});
    else el.pause();
  }, [inView]);

  if (kind === "video") {
    return (
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        muted
        loop
        playsInline
        preload="metadata"
        className={className}
      />
    );
  }

  return <img src={src} alt={alt} loading={loading} className={className} />;
}
