import type { DbProduct } from "@/lib/app-types";
import type { Product, Category, Occasion } from "@/lib/products";

/**
 * Converts a Supabase product row into the storefront `Product` shape.
 * IMPORTANT: prices are stored in the database in paise (1/100 of a rupee),
 * so we divide by 100 to get the rupee value the UI expects.
 */
export function adaptDbProduct(p: DbProduct): Product {
  const images = Array.isArray(p.images) ? p.images.filter(Boolean) : [];
  const hero = p.hero_image || images[0] || "";
  return {
    slug: p.slug,
    name: p.name,
    tagline: p.description ?? "",
    price: Math.round((p.price ?? 0) / 100),
    compareAt: p.compare_at != null ? Math.round(p.compare_at / 100) : undefined,
    image: hero,
    images: images.length > 0 ? images : hero ? [hero] : [],
    heroVideoUrl: p.hero_video_url || null,
    category: (p.category ?? "bouquets") as Category,
    occasions: (Array.isArray(p.occasions) ? p.occasions : []) as unknown as Occasion[],
    bestSeller: p.best_seller,
    featured: p.featured,
    grandGesture: p.grand_gesture,
    rating: 4.9,
    reviews: 0,
    whyTheyLoveIt: Array.isArray(p.why_they_love_it) ? p.why_they_love_it : [],
    perfectFor: Array.isArray(p.perfect_for) ? p.perfect_for : [],
    handmadeDetails: [],
    description: p.description ?? "",
  };
}
