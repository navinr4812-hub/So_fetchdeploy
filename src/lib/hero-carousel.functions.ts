import { createServerFn } from "@tanstack/react-start";
import type { DbProduct } from "@/lib/app-types";
import { isVideoUrl } from "@/lib/media";

export interface HeroImage {
  id: string;
  url: string;
  alt: string;
  /** "video" when `url` is a clip rather than a photo. */
  kind: "image" | "video";
  /** Still frame to show behind a video tile before/while it loads. */
  poster?: string;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Resolves the single best piece of tile media for a product, correctly
 * tagged as an image or a video — mirrors `resolveTileMedia` in
 * `category-tiles.functions.ts`. `images` holds both photos and clips
 * mixed together, and `hero_image` can go unset for products whose only
 * media so far is a video, so naively taking `hero_image || images[0]`
 * (the old behavior) could hand a video URL to an `<img>` tag and
 * silently fail to render.
 */
function resolveMedia(p: DbProduct, id: string): HeroImage | null {
  const images = Array.isArray(p.images) ? p.images : [];
  const firstNonVideoImage =
    (p.hero_image && !isVideoUrl(p.hero_image) ? p.hero_image : undefined) ??
    images.find((u) => !isVideoUrl(u));

  const heroVideo = p.hero_video_url || images.find(isVideoUrl);

  if (heroVideo) {
    return { id, url: heroVideo, alt: p.name, kind: "video", poster: firstNonVideoImage };
  }
  if (firstNonVideoImage) {
    return { id, url: firstNonVideoImage, alt: p.name, kind: "image" };
  }
  return null;
}

function productImages(rows: DbProduct[], take: number): HeroImage[] {
  const resolved = rows
    .map((p) => resolveMedia(p, p.slug))
    .filter((m): m is HeroImage => m !== null);
  return shuffle(resolved).slice(0, take);
}

/**
 * Powers the homepage hero carousel's per-slide photo/video clusters.
 *
 * Themed slides use only products tagged for the theme (`best_seller`, or the
 * "birthday" occasion). Each call picks a fresh random combination.
 */
export const getHeroCarouselContent = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const [bestSellerRes, birthdayRes, reviewsRes, fallbackRes] = await Promise.allSettled([
    supabaseAdmin.from("products").select("*").eq("status", "active").eq("best_seller", true),
    supabaseAdmin.from("products").select("*").eq("status", "active").contains("occasions", ["birthday"]),
    supabaseAdmin.from("reviews").select("*").eq("status", "active"),
    // Fallback pool used to top a themed slide up to 3 tiles when its own
    // tagged pool is too thin (or empty) — see fillPool below.
    supabaseAdmin
      .from("products")
      .select("*")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(24),
  ]);

  if (bestSellerRes.status === "rejected" || bestSellerRes.value.error) {
    console.error(
      "getHeroCarouselContent: best_seller query failed",
      bestSellerRes.status === "rejected" ? bestSellerRes.reason : bestSellerRes.value.error,
    );
  }
  if (birthdayRes.status === "rejected" || birthdayRes.value.error) {
    console.error(
      "getHeroCarouselContent: birthday occasion query failed",
      birthdayRes.status === "rejected" ? birthdayRes.reason : birthdayRes.value.error,
    );
  }
  if (reviewsRes.status === "rejected" || reviewsRes.value.error) {
    console.error(
      "getHeroCarouselContent: reviews query failed",
      reviewsRes.status === "rejected" ? reviewsRes.reason : reviewsRes.value.error,
    );
  }
  if (fallbackRes.status === "rejected" || fallbackRes.value.error) {
    console.error(
      "getHeroCarouselContent: fallback pool query failed",
      fallbackRes.status === "rejected" ? fallbackRes.reason : fallbackRes.value.error,
    );
  }

  const bestSellerRows =
    bestSellerRes.status === "fulfilled" && !bestSellerRes.value.error
      ? ((bestSellerRes.value.data ?? []) as DbProduct[])
      : [];
  const birthdayRows =
    birthdayRes.status === "fulfilled" && !birthdayRes.value.error
      ? ((birthdayRes.value.data ?? []) as DbProduct[])
      : [];
  const reviewRows =
    reviewsRes.status === "fulfilled" && !reviewsRes.value.error
      ? ((reviewsRes.value.data ?? []) as { id: string; image_url: string }[])
      : [];
  const fallbackRows =
    fallbackRes.status === "fulfilled" && !fallbackRes.value.error
      ? ((fallbackRes.value.data ?? []) as DbProduct[])
      : [];

  return {
    // Themed slides show only products tagged for that theme in the admin.
    bestSellerImages: productImages(bestSellerRows, 3),
    birthdayImages: productImages(birthdayRows, 3),
    // Brand slide: any active product.
    introImages: productImages(fallbackRows, 1),
    // Review "reactions" only ever come from a plain image_url column —
    // no video variant for these, so they're always image tiles.
    reviewImages: shuffle(reviewRows)
      .slice(0, 3)
      .map((r) => ({ id: r.id, url: r.image_url, alt: "gifting photo", kind: "image" as const })),
  };
});
