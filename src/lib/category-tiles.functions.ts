import { createServerFn } from "@tanstack/react-start";
import type { DbProduct } from "@/lib/app-types";
import { isVideoUrl } from "@/lib/media";

export interface CategoryTileImage {
  url: string;
  alt: string;
  /** "video" when `url` is a clip (mp4/webm/mov/...) rather than a photo —
   *  tells the UI to render a `<video>` instead of an `<img>`. */
  kind: "image" | "video";
  /** Still frame to show behind a video tile before/while it loads. */
  poster?: string;
}

const CATEGORY_SLUGS = [
  "bouquets",
  "plushies",
  "keychains",
  "plushie-bouquets",
  "single-flowers",
] as const;

function pickRandom<T>(arr: T[]): T | undefined {
  if (arr.length === 0) return undefined;
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Resolves the single best piece of tile media for a product, correctly
 * tagged as an image or a video. `images` holds both photos and clips
 * mixed together (see `@/lib/media`), and `hero_image` can go unset for
 * products whose only media so far is a video, so naively taking
 * `hero_image || images[0]` (the old behavior) could hand a video URL to
 * an `<img>` tag and silently fail to render.
 */
function resolveTileMedia(p: DbProduct): CategoryTileImage | null {
  const images = Array.isArray(p.images) ? p.images : [];
  const firstNonVideoImage =
    (p.hero_image && !isVideoUrl(p.hero_image) ? p.hero_image : undefined) ??
    images.find((u) => !isVideoUrl(u));

  const heroVideo = p.hero_video_url || images.find(isVideoUrl);

  if (heroVideo) {
    return { url: heroVideo, alt: p.name, kind: "video", poster: firstNonVideoImage };
  }
  if (firstNonVideoImage) {
    return { url: firstNonVideoImage, alt: p.name, kind: "image" };
  }
  return null;
}

/**
 * Powers the homepage "shop by category" tiles' photos. Pulls one random
 * *active* product's media per category (the same `category` column that
 * drives /bouquets, /plushies, /keychains, /plushie-bouquets and
 * /single-flowers) so the tiles show real, admin-tagged merchandise
 * instead of a fixed stock photo.
 *
 * Fresh random pick on every request/loader run — simply loading or
 * refreshing the homepage swaps the media, no client-side timer needed.
 * A category with no active/imaged products yet resolves to `null` so
 * the UI can fall back to its static placeholder image rather than
 * showing a broken tile.
 */
export const getCategoryTileImages = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data, error } = await supabaseAdmin
    .from("products")
    .select("*")
    .eq("status", "active")
    .in("category", CATEGORY_SLUGS as unknown as string[]);

  if (error) {
    console.error("getCategoryTileImages: query failed", error);
    return {} as Record<string, CategoryTileImage | null>;
  }

  const rows = (data ?? []) as DbProduct[];

  const result = {} as Record<string, CategoryTileImage | null>;
  for (const slug of CATEGORY_SLUGS) {
    const candidates = rows
      .filter((p) => p.category === slug)
      .map(resolveTileMedia)
      .filter((m): m is CategoryTileImage => m !== null);
    result[slug] = pickRandom(candidates) ?? null;
  }

  return result;
});
