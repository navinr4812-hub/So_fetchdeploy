import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { DbProduct } from "@/lib/app-types";

/** All active products, newest first — the single source of truth for the storefront. */
export const listStorefrontProducts = createServerFn({ method: "GET" }).handler(
  async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("products")
      .select("*")
      .eq("status", "active")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { products: (data ?? []) as unknown as DbProduct[] };
  },
);

/**
 * Homepage feed: only products the admin has explicitly tagged featured,
 * best seller, or grand gesture. Deterministic order (newest tagged first) —
 * never randomized, and never falls back to untagged products.
 */
export const getFeaturedHomepageProducts = createServerFn({ method: "GET" }).handler(
  async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Two independent queries, run with allSettled: if one of them fails
    // (a transient Supabase blip, a timeout, etc.) the other can still
    // populate the homepage. Previously these ran with Promise.all and threw
    // as soon as either one errored, which wiped out the ENTIRE feed even
    // when the "tagged" query (featured/best_seller/grand_gesture) was
    // working fine. That's the bug that made the homepage go empty.
    const [taggedSettled, occasionSettled] = await Promise.allSettled([
      supabaseAdmin
        .from("products")
        .select("*")
        .eq("status", "active")
        .or("featured.eq.true,best_seller.eq.true,grand_gesture.eq.true"),
      // Some products are marked "grand gesture" only via the occasions list
      // (not the grand_gesture flag) — catch those too so the two signals
      // can't silently drift apart on the homepage feed.
      supabaseAdmin
        .from("products")
        .select("*")
        .eq("status", "active")
        .contains("occasions", ["grand-gestures"]),
    ]);

    const rows: DbProduct[] = [];

    if (taggedSettled.status === "fulfilled" && !taggedSettled.value.error) {
      rows.push(...((taggedSettled.value.data ?? []) as DbProduct[]));
    } else {
      const reason =
        taggedSettled.status === "rejected" ? taggedSettled.reason : taggedSettled.value.error;
      console.error("getFeaturedHomepageProducts: tagged query failed", reason);
    }

    if (occasionSettled.status === "fulfilled" && !occasionSettled.value.error) {
      rows.push(...((occasionSettled.value.data ?? []) as DbProduct[]));
    } else {
      const reason =
        occasionSettled.status === "rejected" ? occasionSettled.reason : occasionSettled.value.error;
      console.error("getFeaturedHomepageProducts: occasion query failed", reason);
    }

    const bySlug = new Map<string, DbProduct>();
    for (const row of rows) bySlug.set(row.slug, row);
    const merged = [...bySlug.values()]
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
      .slice(0, 24);

    return { products: merged };
  },
);
export const getStorefrontProductBySlug = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ slug: z.string().min(1) }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prod } = await supabaseAdmin
      .from("products")
      .select("*")
      .eq("slug", data.slug)
      .eq("status", "active")
      .maybeSingle();

    if (!prod) return { product: null, related: [] as DbProduct[] };

    const product = prod as unknown as DbProduct;
    let related: DbProduct[] = [];
    if (product.category) {
      const { data: rel } = await supabaseAdmin
        .from("products")
        .select("*")
        .eq("status", "active")
        .eq("category", product.category)
        .neq("slug", data.slug)
        .limit(4);
      related = (rel ?? []) as unknown as DbProduct[];
    }
    return { product, related };
  });
